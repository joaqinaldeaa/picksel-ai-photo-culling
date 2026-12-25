# Picksel — AI Algorithm Flow & Technical Specification

---

## 1. Overview

Picksel uses two parallel inference engines that share the same feature extraction logic:

| Engine | Runtime | Models | Storage |
|---|---|---|---|
| **Browser Engine** | WebAssembly / JS (in-browser) | Logistic Regression (JSON weights) | IndexedDB |
| **FastAPI Engine** | Python 3.11, localhost:8000 | EnsembleMultiLabel (4 models, .joblib) | SQLite WAL |

The browser engine runs on `picksel-tau.vercel.app` with no server involvement. The FastAPI engine requires running `start-backend.ps1` (or `uvicorn backend.app.main:app`) locally.

---

## 2. End-to-End Pipeline

```mermaid
flowchart TD
    A["User: Drop folder / Select files"] --> B["File Validation\n(format, size, MIME type)"]
    B --> C{"Zero-Copy?\n(showDirectoryPicker)"}
    C -- Yes --> D["FileSystemFileHandle\nno copy to memory"]
    C -- No --> E["File objects\nin memory"]
    D & E --> F["EXIF Extraction\n(DateTimeOriginal, GPS, Make)"]
    F --> G["Burst Grouping\n(dHash 64-bit + EXIF time proximity)"]
    G --> H["Per-Photo: Decode to\n≤480px thumbnail"]
    H --> I["24 CV Feature Extraction\n(sharpness, exposure, composition, quality)"]
    I --> J["Subject Detection\n(Haar cascade face → saliency fallback)"]
    J --> K{"Engine mode?"}
    K -- Browser --> L["Logistic Regression\n(JSON weights, in-browser JS)"]
    K -- FastAPI --> M["EnsembleMultiLabel\nLR + RF + HistGB + SVM soft-voting"]
    L & M --> N["Per-label thresholds\napplied (blur=0.52, overexp=0.52, etc.)"]
    N --> O["5 binary flags:\nblur / off_center / poor_quality\noverexposed / underexposed"]
    O --> P["Primary group assigned\n(worst flag or Bagus)"]
    P --> Q["Explanation string\n(measured values in Indonesian)"]
    Q --> R["Store to IndexedDB (browser)\nor SQLite WAL (FastAPI)"]
    R --> S["Contact Sheet UI\n(live thumbnail + verdict badge)"]
    S --> T{"Photographer override?"}
    T -- Keep/Reject/Star/Label --> U["User decision stored\n(always wins over AI verdict)"]
    T -- No change --> V["Use AI verdict"]
    U & V --> W["Final Selection Export\nZIP / CSV / Adobe XMP sidecar"]
```

---

## 3. Stage-by-Stage Walkthrough

### 3.1 File Ingestion

**Zero-Copy folder access (Browser ML, Chrome/Edge):**
Using the `showDirectoryPicker()` API, Picksel reads RAW/JPG files directly from the filesystem without copying them to browser memory. A `FileSystemFileHandle` is stored in IndexedDB; the actual pixel data is only decoded when a thumbnail is needed.

**Standard file ingest (all engines):**
Files are validated for format (JPEG, PNG, WebP, HEIC, CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2) and size. The embedded JPEG preview is extracted from RAW files via fast offset scanning — the full RAW demosaic is never performed in the browser engine.

### 3.2 EXIF Extraction

Extracted fields per photo:
- `DateTimeOriginal` — primary field for burst grouping time proximity
- `Make` / `Model` — camera identification
- `ISO`, `ShutterSpeed`, `Aperture` — stored in session metadata
- `GPS` — stored when available, never transmitted externally

### 3.3 Burst Grouping

Burst groups are formed using two signals:
1. **dHash similarity:** 64-bit perceptual hash — photos with Hamming distance ≤ `duplicateThreshold` bits (preset-dependent, default 8) are candidates for the same burst.
2. **EXIF time proximity:** Photos taken within a configurable time window (typically ≤2 seconds apart) reinforce the dHash grouping.

Within each burst group, the **best-pick candidate** is selected automatically: the frame with the highest sharpness score and open eyes (MediaPipe blink detection). The photographer can swap the best-pick via the Survey Mode (`N`) interface.

### 3.4 Thumbnail Decode

Each photo is decoded to a maximum of 480×480 pixels for feature extraction. This scale provides sufficient resolution for all 24 CV features while keeping memory usage bounded for large sessions.

### 3.5 24 Computer Vision Features

**Sharpness (5 features):**

| Feature | Method | Range |
|---|---|---|
| `lap_var` | Laplacian variance of whole image | 0–∞ (higher = sharper) |
| `lap_var_subj` | Laplacian variance of subject region | 0–∞ |
| `gradient_energy` | Mean Sobel magnitude | 0–∞ |
| `fft_hf_energy` | Fraction of FFT power above Nyquist/4 | 0–1 |
| `tenengrad` | Mean squared gradient | 0–∞ |

**Exposure / Histogram (9 features):**

| Feature | Method |
|---|---|
| `mean_lum` | Mean of Y channel (YCbCr) |
| `std_lum` | Std dev of Y channel |
| `highlight_clip` | Fraction of pixels with Y > 240 |
| `shadow_frac` | Fraction of pixels with Y < 15 |
| `p10_lum` / `p50_lum` / `p90_lum` | 10th/50th/90th percentile of Y |
| `hist_entropy` | Shannon entropy of 64-bin Y histogram |
| `perceived_brightness` | Gamma-corrected luminance estimate |

**Composition (6 features):**

| Feature | Method |
|---|---|
| `subj_cx` / `subj_cy` | Subject centroid X/Y (normalized 0–1) |
| `subject_offset_center` | Euclidean distance from (0.5, 0.5) |
| `subj_thirds_offset` | Min distance to any rule-of-thirds grid point |
| `subj_area_frac` | Subject bounding box area / total image area |
| `subj_aspect` | Width/height of subject bounding box |

**Quality / Resolution (4 features):**

| Feature | Method |
|---|---|
| `quality_factor` | JPEG quantization table quality estimate (0–100) |
| `noise_est` | MAD of Laplacian (noise level proxy) |
| `compression_artifact` | Blocking artifact indicator |
| `effective_resolution` | `lap_var × subj_area_frac` |

### 3.6 Subject Detection

Subject detection runs in two stages:
1. **Haar Cascade Face Detection** — fast, runs on the thumbnail. If a face is detected, the face bounding box defines the subject region.
2. **Saliency fallback** — if no face is detected, a simple saliency map (gradient magnitude + center bias) is used to estimate the main subject region.

For the browser engine, **MediaPipe Face Landmarker** (Google AI Edge, Apache-2.0) runs additionally for:
- **478 3D facial landmarks** — provides precise eye region for 1:1 sharpness measurement
- **52 ARKit blendshapes** — used for eyes-open/closed (blink) detection
- **Key-Face crop** — the face region is extracted for the Loupe view

### 3.7 Multi-Label Scoring

**Browser Engine (Logistic Regression, JSON weights):**

```
score_label = sigmoid(w · features + b)
flag_label  = score_label ≥ threshold_label
```

The LR weights (`browser_model_weights.json`) are loaded once on application start and cached. All inference runs synchronously in JavaScript — no network call, no server.

**FastAPI Engine (EnsembleMultiLabel soft-voting):**

```
p_lr    = LR.predict_proba(features)
p_rf    = RF.predict_proba(features)
p_hgb   = HistGB.predict_proba(features)
p_svm   = SVM.predict_proba(features)

p_ensemble = (p_lr + p_rf + p_hgb + p_svm) / 4

flag_label = p_ensemble[label] ≥ threshold_label
```

### 3.8 Threshold Logic

Thresholds are optimized on the validation set (Youden's J statistic, maximizing sensitivity + specificity). The base thresholds are:

| Label | Base Threshold | Note |
|---|---|---|
| `blur` | 0.52 | Lower = more photos flagged as blurry |
| `off_center` | 0.50 | Symmetric about 0.5 |
| `poor_quality` | 0.50 | Symmetric about 0.5 |
| `overexposed` | 0.52 | Slightly conservative |
| `underexposed` | 0.57 | Intentionally conservative — photographers prefer to keep shadow detail |

**Shoot preset modifiers:** Each preset (Wedding, Portrait, Event Low-Light, Sports, Architecture) adjusts base thresholds. For example, Event Low-Light raises the blur threshold to 0.65 to tolerate motion blur in indoor conditions.

**Strictness modifiers:** Lenient adds +0.08 to all thresholds (fewer flags); Strict subtracts −0.08 (more flags).

### 3.9 Defect Classification

After thresholds are applied, each photo has 5 binary flags. The **primary group** is assigned as:
- If `blur` is flagged → primary = `blur`
- Else if `poor_quality` → `poor_quality`
- Else if `overexposed` or `underexposed` → the active exposure flag
- Else if `off_center` → `off_center`
- Else → **Bagus** (Good / Keep)

Multiple flags can be active simultaneously (multi-label classification). The primary group determines the Contact Sheet badge and default verdict, but all active flags are shown in the Loupe score breakdown.

### 3.10 Explanation String Generation

Each photo gets a human-readable explanation in Indonesian:
```
"Ketajaman: 42.3 (threshold 65.0) → blur terdeteksi. Eksposur normal. Komposisi: subjek 0.31 dari tengah."
```

This explanation is shown in the Contact Sheet Loupe panel and included in the CSV export.

---

## 4. Browser Inference Engine

**File:** `frontend/src/lib/engine/scoring.ts`
**Weights:** `ml/models/browser_model_weights.json`

The browser engine is a TypeScript implementation of:
- Feature extraction (24 CV features) using `OffscreenCanvas` for thumbnail decode
- Logistic Regression inference using the exported JSON weight vectors
- IndexedDB session persistence
- `showDirectoryPicker` Zero-Copy folder ingest

It runs entirely on the user's device. The Vercel deployment has no server-side processing — all computation happens in the browser.

---

## 5. FastAPI Backend Engine

**File:** `backend/app/main.py`
**Port:** localhost:8000 (local only — not deployed to Vercel production)

The FastAPI engine loads the full `best_model.joblib` (EnsembleMultiLabel) on startup and exposes REST endpoints:

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | Engine status and active model version |
| `/sessions` | GET | List all sessions (limit 30) |
| `/sessions` | POST | Create a new session (optional settings payload) |
| `/sessions/{id}` | GET | Get session detail |
| `/sessions/{id}` | DELETE | Delete session and its stored files |
| `/sessions/{id}/photos` | POST | Streamed multi-photo upload (RAW/HEIC/WebP/JPG/PNG) |
| `/sessions/{id}/analyze` | POST | Start background analysis job (`?force=true` to rerun) |
| `/sessions/{id}/progress` | GET | Poll analysis status, percent, recent thumbnails |
| `/sessions/{id}/groups` | GET | Group category counts (`bagus`, `blur`, …) |
| `/sessions/{id}/photos` | GET | Paginated photo list with filters (group, decision, stars, color, search, sort) |
| `/photos/{photo_id}` | GET | Full photo detail (features, scores, explanation) |
| `/photos/{photo_id}/thumb` | GET | Cached thumbnail JPEG |
| `/photos/{photo_id}/original` | GET | Stream original (RAW/HEIC converted to cached JPEG preview) |
| `/photos/{photo_id}/decision` | PATCH | Set keep/reject/undecided, star rating, color label, override |
| `/sessions/{id}/decisions/bulk` | POST | Bulk decision apply (by photoIds or group) |
| `/sessions/{id}/settings` | PUT | Update thresholds/preset/mode and trigger vectorized instant re-analysis from stored features |
| `/sessions/{id}/export` | GET | Streaming ZIP export (kept originals + XMP + CSV) |
| `/sessions/{id}/export-xmp` | GET | Ultra-light XMP-only ZIP for Lightroom/Capture One |

Session state is stored in SQLite using WAL (Write-Ahead Logging) mode for concurrent read performance.

---

## 6. Keep / Reject User Decisions

The photographer's decisions always override AI verdicts:
- **Keep (K):** Mark photo as definitely include in final export
- **Reject (R / Delete):** Mark photo as exclude — file is NOT deleted, only flagged
- **Star ratings (1–5):** Additional quality ranking on top of Keep/Reject
- **Color labels (6–9):** Adobe Lightroom-compatible color classification
- **Undo (Ctrl+Z):** Full undo stack for all decisions in the current session

Decisions are stored per photo in IndexedDB (browser) or SQLite (FastAPI). They persist across browser restarts and can be exported as:
- **ZIP:** All kept photos extracted to a zip archive
- **CSV:** Spreadsheet with per-photo scores, verdicts, and explanation strings
- **Adobe XMP sidecar:** `.xmp` files containing the star rating, color label, and pick flag in Adobe XMP format, readable directly by Lightroom and Capture One

---

## 7. Error Handling

| Error | Handling |
|---|---|
| Unsupported file format | File marked as `rejected` with reason in queue UI |
| RAW file with no embedded JPEG | Skipped with log entry |
| Face detection failure | Falls back to saliency subject detection |
| FastAPI backend not running | Error banner shown; app falls back to browser ML automatically |
| IndexedDB quota exceeded | Error message prompts user to clear old sessions |
| Feature extraction failure (corrupted image) | Photo skipped, error logged per-photo in export CSV |

---

## 8. Export Pipeline

```
User clicks Export
    │
    ├─ ZIP export
    │   └─ Iterate kept photos → decompress from IndexedDB/SQLite
    │       → stream to JSZip → download as filename.zip
    │
    ├─ CSV export
    │   └─ One row per photo: filename, verdict, all 24 scores,
    │       flags, star rating, color label, explanation string
    │
    └─ Adobe XMP sidecar export
        └─ One .xmp file per kept photo: XMP metadata with
            xmpDM:rating, xmpDM:colorLabel, xmpDM:picks,
            compatible with Lightroom and Capture One
```

---

*All algorithms described here are implemented in production. See `frontend/src/lib/engine/` for browser engine source and `backend/app/` for FastAPI engine source.*
