# Picksel — AI-Assisted Photo Culling for Photographers

## Project Resources

**Live Web App (Vercel):**
[Open Picksel Live Web App](https://picksel-tau.vercel.app/)

**Google Colab — AI Training Notebook:**
[Open Original Training Notebook](https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing)

**Verified Dataset, Training & Algorithm Report:**
[Read Dataset, Training & Algorithm Report](docs/reports/DATASET_TRAINING_ALGORITHM_REPORT.md)

**UI/UX Design Process (Lo-Fi → Hi-Fi):**
[View UI/UX Design Process](docs/design/UI_UX_DESIGN_PROCESS.md)

**AI Algorithm Flow & Technical Spec:**
[Read AI Algorithm Flow](docs/technical/AI_ALGORITHM_FLOW.md)

**System Architecture:**
[View System Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)

Picksel is a 100% local, professional-grade AI-assisted photo culling web application built for professional photographers to complete first-pass selection faster while reducing decision fatigue and preserving full creative control.

### Key Pro Culling Capabilities

- **Camera RAW & Zero-Copy Local Folder Ingest:** Supports **CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2** (via fast embedded JPEG preview extraction), JPG, PNG, WebP, and HEIC (FastAPI). Chrome/Edge desktop supports **Zero-Copy Local Folder access** (`showDirectoryPicker`) without duplicating gigabytes into browser storage.
- **On-Device Face, Eyes-Closed (Blink) & Key-Face Zoom:** Runs Google AI Edge **MediaPipe Face Landmarker** (478 3D landmarks + 52 ARKit blendshapes) locally in WASM/WebGL to detect closed eyes, smile expressions, Key-Face crops, and 1:1 native-resolution eye sharpness.
- **Duplicate / Burst Grouping + Survey Mode (`N`):** Clusters burst frames via 64-bit perceptual `dHash` + EXIF `DateTimeOriginal`, auto-picks the sharpest open-eyed winner per cluster, and lets you inspect 2–16 duplicates side-by-side in **Survey Mode (`N`)** with Key-Face zoom (`F`) and single-key AI Pick swap (`S`).
- **Pro Keyboard Velocity & Metadata:** Shoot-type presets (*Wedding, Portrait, Event Low-Light, Sports, Architecture*), Star Ratings (`1–5`), Color Labels (`6–9`), Auto-Advance, `Ctrl+Z` Undo, true synced 1:1 Pan/Zoom Loupe & A/B Compare, and **Adobe Lightroom / Capture One `.xmp` sidecar export** (direct to local folder or lightweight `.xmp` ZIP).
- **Verified Machine Learning — Trained on the ENTIRE KonIQ-10k Population (10.073 photos):** All models are trained and benchmarked on **all 10.073 real 1024×768 photographs** of **KonIQ-10k** (University of Konstanz,s *IEEE TIP 2020*, DOI [`10.1109/TIP.2020.2967829`](https://doi.org/10.1109/TIP.2020.2967829), >1,2 juta human quality ratings from 1.459 penilai, arsip resmi DaRUS [`10.18419/DARUS-2435`](https://doi.org/10.18419/DARUS-2435), CC-BY 4.0). Best model — a **soft-voting ensemble of 4 algorithms** — reaches **96,98% Overall Accuracy / 89,60% Macro-F1 / 85,65% Exact-Match** on the held-out test set of **1.986 photos**, with **Logistic Regression (92,35% val acc)** exported as JSON weights that run natively in the Vercel browser engine. See **[docs/ML_TRAINING_AND_DATASET.md](docs/ML_TRAINING_AND_DATASET.md)**.

Every uploaded photo is analyzed locally using computer-vision feature extraction and multi-label machine learning models, grouping potential issues into 5 categories:
1. **Blur**
2. **Tidak Center** (`off_center`)
3. **Kualitas Buruk** (`poor_quality`)
4. **Overexposed**
5. **Underexposed**

Photos without detected issues go into **Bagus**. The photographer always has the final say: every AI prediction includes measured explanations, can be tuned via sensitivity sliders or composition mode without re-uploading, and can be overridden individually or in bulk. Original photo files are never deleted or sent to any third-party service.

---

## Pages & Routing

Picksel ships as a multi-page application:

| Route | Purpose |
|---|---|
| `/` | Marketing homepage — hero, animated product showcase, features, how-it-works, editorial workflow story, CTA |
| `/workspace` | The culling studio: ingest → analysis progress → contact-sheet review → final selection & export |
| `/about` | Product overview: mission, how the AI works, technology stack |
| `/ethics` | Dataset provenance & AI ethics documentation |

The studio at `/workspace` preserves the full original workflow: dual-engine analysis (Browser Local ML / FastAPI), session management, thresholds, burst clustering, keyboard culling, A/B compare, and ZIP/CSV/XMP export.

## How the AI Algorithm Works (Quick Flow)

For the full mathematical specification, feature table (all 24 CV features), model comparison details, and anti-leakage split rules, see **[docs/ai_algorithm_flow.md](docs/ai_algorithm_flow.md)**.

```mermaid
flowchart LR
    A["Photo Batch\n(JPG / PNG / WebP / HEIC)"] --> B["Safe Decode + EXIF\n+ <=480px Thumbnail"]
    B --> C["Subject Detection\n(Haar Face -> Saliency)"]
    C --> D["24 CV Features\n+ 64-Bin Histogram"]
    D --> E["Multi-Label Scoring\n(Ensemble / RF / SVM / Rule Baseline)"]
    E --> F["Thresholds + Mode\n(Center / 1/3 / Bebas)"]
    F --> G["Flags + Primary Group\n+ Indonesian Explanation"]
    G --> H["Photographer Override\n(Keep / Reject / Move)\nAlways Wins"]
```

### How the 5 Labels Are Decided (Measured, Not Guessed)

Label `1` / `0` per foto ditentukan dari **indikator terukur resmi KonIQ-10k + aturan computer vision eksplisit** (kuantil populasi penuh, seed 42, deterministic):

| Label | Aturan Label (MOS = penilaian manusia KonIQ-10k) |
|---|---|
| `blur` | `sharpness ≤ kuantil-12%` **dan** `MOS ≤ 3,35`, **atau** varian Laplacian subjek `< 65` **dan** `MOS ≤ 3,10` |
| `off_center` | jarak subjek dari pusat bingkai `subject_offset_center ≥ 0,27` (murni CV, tanpa MOS)  |
| `poor_quality` | `MOS ≤ kuantil-12%`, **atau** `quality_factor ≤ 68` **dan** `MOS ≤ 2,9`, **atau** noise `> 10,5` **dan** `MOS ≤ 3,0` |
| `overexposed` | `brightness ≥ kuantil-92%`, **atau** highlight terpotong `≥ 14%`, **atau** luminansi rata-rata `≥ 195` **dan** highlight terpotong `≥ 4%` |
| `underexposed` | `brightness ≤ kuantil-10%`, **atau** luminansi rata-rata `≤ 62` **dan** piksel gelap `≥ 45%` |

---

## 2k vs 10k: Why We Trained on the Entire Dataset

We ran the identical pipeline (same seed 42, same 24 features, same 5-algorithm comparison + ensemble) twice — first on a stratified **2.000-foto sample**, then on the **entire 10.073-foto population**:

| | **2k Run (Sample)** | **10k Run (Full Population)** |
|---|---:|---:|
| Total photos used | 2.000 | **10.073 (100% KonIQ-10k)** |
| Train / Val / Test | 1.266 / 368 / 366 | **6.344 / 1.743 / 1.986** |
| Test-set `off_center` samples | hanya **7 foto** (F1 100% = artefak sampel kecil) | **86 foto** (estimasi stabil) |
| Test-set `poor_quality` samples | 86 foto | **295 foto** |
| Ensemble Test Overall Accuracy | 96,67% | **96,98% (+0,31 pp)** |
| Ensemble Test Exact-Match | 84,97% | **85,65% (+0,68 pp)** |
| Ensemble Test Macro-F1 | 92,77% | 89,60% |
| Per-class F1 range (test) | 73,7–100% (rentang lebar, test kecil) | 60,9–99,3% (**5,4× lebih banyak sampel** → estimasi jauh lebih dapat dipercaya) |

**Interpretasi jujur:** akurasi & exact-match naik, tetapi Macro-F1 turun ~3 poin — **bukan karena model memburuk**, melainkan karena test set 2k terlalu kecil dan bias (kelas minoritas seperti `off_center` hanya 7 sampel menghasilkan F1 100% yang menyesatkan; kuantil label juga dihitung dari sampel, bukan populasi). Dengan 10.073 foto, setiap angka evaluasi dihitung dari distribusi yang 5× lebih besar dan kuantil label diambil dari populasi penuh — inilah angka yang kami laporkan dan audit-able di [`docs/ML_TRAINING_AND_DATASET.md`](docs/ML_TRAINING_AND_DATASET.md).

---

## Folder Structure

```text
picksel/
├── frontend/                     # Next.js 15 (App Router) + TypeScript + Tailwind CSS (Vercel-ready)
│   ├── public/demo/              # 12 real editorial studio sample photos for 1-click Demo Shoot
│   └── src/
│       ├── app/
│       │   ├── page.tsx          # Dual-theme Studio
│       │   ├── ethics/page.tsx   # Tentang & Etika AI page
│       │   ├── icon.svg          # Optical Aperture-Pixel SVG
│       │   └── api/              # Next.js API routes
│       ├── components/           # PickselLogo, UploadView, ReviewWorkspace, etc
│       └── lib/engine/           # Browser CV Engine + trainedModelWeights.json (LR weights, full 10k)
├── backend/                      # FastAPI + SQLite (WAL) + multiprocessing
├── ml/                          # Reproducible ML pipeline
│   ├── models/best_model.joblib  # Ensemble (loaded by FastAPI)
│   ├── notebooks/
│   │   └── picksel_ai_training_collab.ipynb  # Colab training notebook (10.073 photos)
│   ├── reports/                  # evaluation_summary.json, model_comparison.png,
│   │                             # per_class_f1_ensemble.png, dataset_split_and_labels.png,
│   │                             # confusion_matrices.png, overfitting_check.png
└── README.md
```

---

## Prerequisites

- **Python 3.11+**
- **Node.js 20+** and **npm 10++**

---

## Installation

### 1. Python environment

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Frontend dependencies

```powershell
cd frontend && npm install
```

---

## Running Picksel Locally

### Terminal 1 — FastAPI Backend

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

### Terminal 2 — Next.js Frontend

```powershell
cd frontend && npm run dev
```

Open **`http://localhost:3000`**.

---

## Reproducing the Full Training Run (10.073 Photos)

1. Open the notebook in Google Colab: [https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing](https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing) — or open [`ml/notebooks/picksel_ai_training_collab.ipynb`](ml/notebooks/picksel_ai_training_collab.ipynb) directly from this repository.
2. **Runtime → Run all**. Expected runtime: ±4–5 hours. Interrupted runs resume cleanly.

All final numbers below come from exactly this run:

| Metric (Ensemble, test n=1.986) | Value |
|---|---:|
| Overall Accuracy | **96,98%** |
| Macro-F1 | **89,60%** |
| Exact-Match Accuracy | **85,65%** |
| F1 `blur` / `off_center` / `overexposed` / `underexposed` | 93,44% / 98,85% / 95,57% / 99,30% |
| F1 `poor_quality` (hardest class — honest weakness) | 60,85% |

---

## Running Tests & 500-Photo Benchmark

```powershell
pytest -v
python -m backend.tests.benchmark_500
cd frontend && npm run typecheck && npm run build
```
