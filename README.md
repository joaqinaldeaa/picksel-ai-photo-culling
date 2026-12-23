# Picksel — AI-Assisted Photo Culling for Photographers

> **Live Web App (Vercel):** https://picksel.vercel.app  
> **Verified Dataset, Training & Algorithm Report:** [docs/ML_TRAINING_AND_DATASET.md](docs/ML_TRAINING_AND_DATASET.md)  
> **UI/UX Design Process (Lo-Fi → Hi-Fi):** [docs/design/DESIGN_PROCESS.md](docs/design/DESIGN_PROCESS.md)  
> **AI Algorithm Flow & Technical Spec:** [docs/ai_algorithm_flow.md](docs/ai_algorithm_flow.md)  
> **System Architecture:** [docs/architecture.md](docs/architecture.md)

> **Navigasi Cepat:** [Training & Model](#training--model-google-colab--koniq-10k) · [Bagaimana AI Memutuskan](#bagaimana-ai-memutuskan-definisi-label--dasar-data) · [Cara Kerja Algoritma](#how-the-ai-algorithm-works-quick-flow) · [Instalasi](#installation) · [Pakai Aplikasi](#using-the-app) · [Retrain](#how-to-retrain-and-evaluate-reproducible-ml-pipeline)

Picksel is a 100% local, **AI-assisted photo culling web application** built for professional photographers to complete first-pass selection faster while reducing decision fatigue and preserving full creative control.

### Key Pro Culling Capabilities
- **Camera RAW & Zero-Copy Local Folder Ingest:** Supports **CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2** (via fast embedded JPEG preview extraction), JPG, PNG, WebP, and HEIC (FastAPI). Chrome/Edge desktop supports **Zero-Copy Local Folder access** (`showDirectoryPicker`) without duplicating gigabytes into browser storage.
- **On-Device Face, Eyes-Closed (Blink) & Key-Face Zoom:** Runs Google AI Edge **MediaPipe Face Landmarker** (478 3D landmarks + 52 ARKit blendshapes) locally in WASM/WebGL to detect closed eyes, smile expressions, Key-Face crops, and 1:1 native-resolution eye sharpness.
- **Duplicate / Burst Grouping + Survey Mode (`N`):** Clusters burst frames via 64-bit perceptual `dHash` + EXIF `DateTimeOriginal`, auto-picks the sharpest open-eyed winner per cluster, and lets you inspect 2–16 duplicates side-by-side in **Survey Mode (`N`)** with Key-Face zoom (`F`) and single-key AI Pick swap (`S`).
- **Pro Keyboard Velocity & Metadata:** Shoot-type presets (*Wedding, Portrait, Event Low-Light, Sports, Architecture*), Star Ratings (`1–5`), Color Labels (`6–9`), Auto-Advance, `Ctrl+Z` Undo, true synced 1:1 Pan/Zoom Loupe & A/B Compare, and **Adobe Lightroom / Capture One `.xmp` sidecar export** (direct to local folder or lightweight `.xmp` ZIP).
- **Verified Machine Learning (KonIQ-10k):** Trained on **2,000 stratified photos** from **KonIQ-10k** (University of Konstanz, *IEEE TIP 2020*, DOI `10.1109/TIP.2020.2967829`, CC-BY 4.0) via Google Colab (see `ml/notebooks/picksel_training_ai.ipynb`): **EnsembleMultiLabel 96.67% Acc / 92.77% Macro-F1** (FastAPI) and **Logistic Regression** weights bundled for the in-browser engine. See **[docs/ML_TRAINING_AND_DATASET.md](docs/ML_TRAINING_AND_DATASET.md)**.

Every uploaded photo is analyzed locally using computer-vision feature extraction and multi-label machine learning models, grouping potential issues into 5 categories:
1. **Blur**
2. **Tidak Center** (`off_center`)
3. **Kualitas Buruk** (`poor_quality`)
4. **Overexposed**
5. **Underexposed**

Photos without detected issues go into **Bagus**. The photographer always has the final say: every AI prediction includes measured explanations, can be tuned via sensitivity sliders or composition mode without re-uploading, and can be overridden individually or in bulk. Original photo files are never deleted or sent to any third-party service.

---

## Bagaimana AI Memutuskan: Definisi Label & Dasar Data

Setiap foto diukur menjadi **24 fitur fisik terukur** (ketajaman, histogram luminansi, posisi subjek, noise, resolusi — lihat tabel lengkap di [docs/ai_algorithm_flow.md](docs/ai_algorithm_flow.md)). Dari 24 fitur itu, model memprediksi probabilitas untuk 5 label, lalu label diaktifkan bila probabilitas melewati **threshold per label** (dioptimasi pada validation set: `blur=0.52`, `poor_quality=0.50`, `overexposed=0.52`, `underexposed=0.57`, `off_center=0.50`). Foto tanpa label aktif otomatis masuk grup **Bagus**.

### Dari mana AI "belajar" mengatakan sebuah foto buruk?

Bukan dari opini. Model dilatih pada **2.000 foto KonIQ-10k** — foto nyata yang masing-masing sudah dinilai **rata-rata 107 penilai manusia** (total ±214.620 penilaian). Label dasar ("foto ini blur/terlalu gelap/terlalu terang") diturunkan secara **terukur dan reproducible**, bukan dikarang:

| Label | Dasar Penetapan (data, bukan opini) | Fitur Kunci yang Dipakai Model |
|---|---|---|
| **Blur** | Indikator `sharpness` KonIQ berada di **persentil ≤12 populasi 10.073 foto** (12% paling lembut secara statistik) | Varian Laplacian area subjek, gradien Tenengrad, rasio energi frekuensi tinggi FFT |
| **Off-center** (`Tidak Center`) | Jarak geometrik subjek dari pusat bingkai: `subject_offset_center ≥ 0.27` | `subject_cx/cy`, `subject_offset_center`, deteksi wajah MediaPipe |
| **Poor quality** (`Kualitas Buruk`) | Skor kualitas manusia (`MOS`) KonIQ di **persentil ≤12** ATAU indikator komposit `quality_factor` rendah (persentil ≤60) | Noise Immerkaer (1996), artefak blok JPEG 8×8, entropi histogram, resolusi |
| **Overexposed** | Indikator `brightness` KonIQ di **persentil ≥92 populasi** | % piksel highlight terpotong (>250), rata-rata luminansi, persentil ke-95 |
| **Underexposed** | Indikator `brightness` KonIQ di **persentil ≤10 populasi** | % piksel gelap (<40), rata-rata luminansi, persentil ke-5 |

**Kenapa threshold berbasis persentil populasi?** Karena KonIQ-10k memuat **1,2 juta+ penilaian manusia** pada populasi beraneka kondisi cahaya dan genre. Persentil memastikan label "blur" benar-benar berarti "lebih lembut dari ±88% foto populasi" — definisi objektif yang sama untuk setiap foto, dapat direproduksi siapa pun dengan `seed=42`.

**Bagaimana model menggeneralisasi ke foto baru?** EnsembleMultiLabel mempelajari pola gabungan fitur-fitur tersebut terhadap label di atas (1.266 foto train), threshold keputusannya dioptimasi pada 368 foto validation, dan akurasi akhirnya diukar pada 366 foto test yang tidak pernah dilihat sama sekali — hasil: **96,67% akurasi**. Setiap prediksi di aplikasi juga menyertakan **penjelasan berbahasa Indonesia** yang menyebut nilai fitur persis foto itu (contoh: *"Varian Laplacian subjek 42 — di bawah ambang ketajaman foto tajam"*), sehingga fotografer bisa menilai sendiri apakah alasannya masuk akal.

Sumber: [KonIQ-10k — IEEE TIP 2020](https://doi.org/10.1109/TIP.2020.2967829) · [Dataset DaRUS](https://darus.uni-stuttgart.de/dataset.xhtml?persistentId=doi:10.18419/DARUS-2435) · [Immerkaer, Fast noise variance estimation (1996)](https://doi.org/10.1006/cviu.1996.0026)

---

## Training & Model (Google Colab — KonIQ-10k)

Model klasifikasi kualitas foto dilatih sepenuhnya di **Google Colab** pada dataset akademik **KonIQ-10k** (10.073 foto, CC-BY 4.0, DOI `10.18419/DARUS-2435`, IEEE TIP 2020).

**Notebook pelatihan:**
- File di repo: [`ml/notebooks/picksel_training_ai.ipynb`](ml/notebooks/picksel_training_ai.ipynb)
- Jalankan langsung di Colab: https://colab.research.google.com/drive/1gU0M14BKCa32i4gb3gxrR1BZW8_O1IEV?usp=sharing

**Alur notebook (Bagian 1–7):**

1. **Instalasi dependensi** — versi scikit-learn, OpenCV, joblib, dan pandas dipasang konsisten di runtime Colab.
2. **Unduh metadata KonIQ-10k** dari [DaRUS (DOI 10.18419/DARUS-2435)](https://darus.uni-stuttgart.de/dataset.xhtml?persistentId=doi:10.18419/DARUS-2435) — dua file `.tab` (skor MOS distribusi penilaian manusia dan indikator terukur: brightness, sharpness, contrast, quality_factor, deep_feature) digabung berdasarkan `image_id`.
3. **Sampling terstratifikasi 2.000 foto** — foto diambil langsung dari arsip ZIP 5,6 GB KonIQ via *HTTP Range requests* dari [mirror HuggingFace (xyliu6/koniq10k-1024x768)](https://huggingface.co/datasets/xyliu6/koniq10k-1024x768) tanpa mengunduh seluruh arsip; stratifikasi label menjamin setiap kategori terwakili.
4. **Ekstraksi 24 fitur computer vision** per foto — ketajaman (Laplacian, Tenengrad, FFT), eksposur & histogram luminansi, posisi subjek, deteksi wajah, noise [Immerkaer (1996)](https://doi.org/10.1006/cviu.1996.0026), blockiness JPEG, dan resolusi. Label multi-kelas diturunkan dari indikator KonIQ (threshold kuantil populasi) dan dari fitur langsung untuk `off_center`.
5. **Pembagian data anti-leakage** — `GroupShuffleSplit` berdasarkan klaster semantik `deep_feature` VGG-16: **train 1.266 / val 368 / test 366**. Foto dengan adegan serupa tidak pernah terbelah antar split.
6. **Pelatihan & pemilihan model** — empat model dilatih, digabung menjadi ensemble soft-voting, dan threshold keputusan per label dioptimasi pada validation set.
7. **Evaluasi held-out test & ekspor artefak.**

**Artefak model hasil notebook:**

| Artefak | Lokasi di repo | Kegunaan |
|---|---|---|
| `picksel_model.pkl` (±12 MB) | disalin ke `ml/models/best_model.joblib` (di-gitignore karena biner) | Model utama untuk backend FastAPI |
| `browser_model_weights.json` | `ml/models/browser_model_weights.json` + `frontend/src/lib/engine/trainedModelWeights.json` | Bobot Logistic Regression untuk inferensi in-browser |
| `model_metadata.json` | `ml/models/model_metadata.json` | Versi model, threshold per label, metrik |
| `evaluation_report.json` | `ml/models/evaluation_report.json` | Metrik lengkap test set per kelas |
| `feature_schema.json` | `ml/models/feature_schema.json` | Definisi 24 fitur |
| `training_config.json` | `ml/models/training_config.json` | Konfigurasi pelatihan (seed, rasio split) |
| `labels.csv` (sample 2.000 foto) | `ml/data/labels.csv` | Metadata lengkap per foto: filepath, 5 label kelas, MOS, sharpness, brightness, deep_feature cluster (dari [KonIQ-10k DaRUS](https://darus.uni-stuttgart.de/dataset.xhtml?persistentId=doi:10.18419/DARUS-2435)) |

*File biner model (`.pkl`/`.joblib`) sengaja tidak di-commit agar repo tetap ringan; keduanya direproduksi dengan menjalankan notebook Colab di atas.*

**Hasil evaluasi (held-out test set, n=366, seed=42):**

| Metrik | Nilai |
|---|---|
| Overall Accuracy | **96,67%** |
| Macro-F1 | **92,77%** |
| Exact Match Accuracy | 84,97% |
| Gap train–test | 1,67 poin (tanpa indikasi overfitting) |

| Kelas | F1 | Catatan |
|---|---|---|
| `underexposed` | 0,9942 | — |
| `off_center` | 1,0000 | Support test kecil (7) karena label turunan fitur geometrik langsung |
| `overexposed` | 0,9574 | — |
| `blur` | 0,9497 | — |
| `poor_quality` | 0,7374 | Kelas tersulit: kualitas estetik KonIQ bersifat subjektif |

**Model yang dibandingkan dan alasannya:**

1. **Logistic Regression (L2, class_weight balanced)** — baseline linier yang terkalibrasi baik pada 24 fitur terukur; inferensinya cukup cepat untuk diekspor sebagai bobot JSON dan dijalankan di browser (<0,05 ms/foto).
2. **Random Forest (220 pohon)** — menangkap interaksi fitur non-linier dan tahan terhadap outlier serta skala fitur yang berbeda-beda tanpa perlu normalisasi ketat.
3. **HistGradientBoosting (max_iter=180)** — gradient boosting berbasis histogram, metode state-of-the-art untuk data tabular berukuran ribuan sampel, efisien menangani missing values dan kelas tidak seimbang.
4. **SVM kernel RBF** — pembanding non-linier dengan decision boundary halus; dengan StandardScaler, cocok untuk fitur dengan satuan berbeda (luminansi 0–255 vs offset 0–1).
5. **EnsembleMultiLabel (terpilih)** — rata-rata soft-voting probabilitas keempat model. Dipilih otomatis karena Macro-F1 validation tertinggi (92,14%) dan paling stabil: kesalahan yang bersifat model-spesifik saling menetralkan saat probabilitas dirata-rata, sementara threshold per label yang dioptimasi pada validation set menaikkan F1 kelas minoritas.

**Grafik hasil training:**

| Model Comparison | Per-Class F1 | Dataset Split & Label Distribution |
|:---:|:---:|:---:|
| ![Model Comparison](docs/assets/model_comparison_accuracy.png) | ![Per-Class F1](docs/assets/per_class_f1_ensemble.png) | ![Dataset Split](docs/assets/dataset_split_and_labels.png) |

Rincian lengkap (provenance dataset, distribusi kelas, metrik per model, audit bias): [docs/ML_TRAINING_AND_DATASET.md](docs/ML_TRAINING_AND_DATASET.md).

---

## How the AI Algorithm Works (Quick Flow)

For the full mathematical specification, feature table (all 24 CV features), model comparison details, and anti-leakage split rules, see **[docs/ai_algorithm_flow.md](docs/ai_algorithm_flow.md)**.

```mermaid
flowchart LR
    A["Photo Batch\n(JPG / PNG / WebP / HEIC)"] --> B["Safe Decode + EXIF\n+ <=480px Thumbnail"]
    B --> C["Subject Detection\n(Haar Face -> Saliency)"]
    C --> D["24 CV Features\n+ 64-Bin Histogram"]
    D --> E["Multi-Label Scoring\n(LR JSON weights + Ensemble joblib)"]
    E --> F["Thresholds + Mode\n(Center / 1/3 / Bebas)"]
    F --> G["Flags + Primary Group\n+ Indonesian Explanation"]
    G --> H["Photographer Override\n(Keep / Reject / Move)\nAlways Wins"]
```

---

## Folder Structure

```text
picksel/
├── frontend/                     # Next.js 15 (App Router) + TypeScript + Tailwind CSS (Vercel-ready)
│   ├── public/demo/              # 12 real editorial studio sample photos for 1-click Demo Shoot
│   └── src/
│       ├── app/
│       │   ├── page.tsx          # Dual-theme Studio (Warm Daylight Paper Ingest + Graphite Darkroom)
│       │   ├── ethics/page.tsx   # Tentang & Etika AI page
│       │   ├── icon.svg          # Bespoke Optical Aperture-Pixel SVG favicon
│       │   └── api/              # Vercel Next.js API routes (/api/health, /api/model-meta)
│       ├── components/           # PickselLogo, UploadView, AnalysisProgress, ReviewWorkspace,
│       │                         # PhotoDetailModal, CompareModal, SettingsDrawer,
│       │                         # FinalSelectionView, HistogramChart
│       └── lib/
│           ├── engine/           # Browser CV Engine (cvAnalyzer, scoring, idbStore, exporter, unifiedClient)
│           └── api.ts            # Optional Python FastAPI bridge client
├── backend/                      # FastAPI + SQLite (WAL) + multiprocessing analysis service
│   ├── app/
│   │   ├── main.py               # All REST endpoints + ZIP/CSV export
│   │   ├── analyzer.py           # ProcessPoolExecutor worker + instant settings re-analysis
│   │   ├── db.py                 # SQLite schema & queries
│   │   ├── schemas.py            # Pydantic v2 models
│   │   └── config.py             # Local storage & worker configuration
│   ├── storage/                  # Local originals, thumbnails, picksel.db (gitignored)
│   └── tests/
│       ├── test_api.py           # End-to-end FastAPI test suite
│       └── benchmark_500.py      # Web-app throughput benchmark (500-photo batch, 12MP latency)
├── ml/                           # End-to-end reproducible ML pipeline
│   ├── config.py                 # Fixed seed (42), labels, Indonesian UI map, paths
│   ├── image_io.py               # Safe JPG/PNG/HEIC loader, EXIF transpose, atomic CSV I/O
│   ├── generate_synthetic.py     # Deterministic synthetic degradation generator
│   ├── label_helper.py           # Local web UI for fast manual real-photo labeling
│   ├── split_dataset.py          # Leakage-free session-grouped splitter (real-only test)
│   ├── dataset_report.py         # Auto-generates ml/reports/dataset_summary.md
│   ├── features.py               # 24 interpretable CV features + histogram + Indonesian reasons
│   ├── baseline.py               # Explainable rule-based baseline detector
│   ├── modeling.py               # Shared serializable multi-label wrapper
│   ├── train.py                  # Trains & cross-validates LR, RF, HistGB, SVM, Ensemble (+ optional MobileNetV2)
│   ├── evaluate.py               # Held-out real test evaluation (CSV + PNG charts)
│   ├── ethics_eval.py            # Subgroup analysis + auto-builds docs/evaluation_for_report.md
│   ├── notebooks/reproduce_evaluation.ipynb
│   └── tests/                    # Pytest suites (setup, dataset pipeline, ML pipeline)
├── docs/
│   ├── ML_TRAINING_AND_DATASET.md # Verified KonIQ-10k + MediaPipe provenance, 5-model training & real metrics
│   ├── ai_algorithm_flow.md      # Detailed AI algorithm flow, 24 features, formulas & anti-leakage rules
│   ├── architecture.md           # Mermaid architecture & data-flow documentation
│   ├── evaluation_for_report.md  # Auto-generated report summary from ml/reports/
│   └── design/
│       ├── DESIGN_PROCESS.md     # Full UX/UI progression (Low-Fidelity Wireframes -> High-Fidelity Optical Editorial)
│       ├── lofi/                 # Low-fidelity wireframes (.figcraft + 3 PNG artboards)
│       └── hifi/                 # High-fidelity v2 UI & brand board (.figcraft + 4 PNG artboards)
├── AI_USAGE_LOG.md               # Honest AI usage declaration template
└── README.md                     # This instruction manual
```

---

## Prerequisites

- **Python 3.11+**
- **Node.js 20+** and **npm 10+**

---

## Installation

From `picksel/` (Windows PowerShell):

### 1. Python environment (shared by `ml/` and `backend/`)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r ml/requirements.txt
pip install -r backend/requirements.txt
```

*(Optional — only needed if you want to train the MobileNetV2 transfer-learning model in `ml/train.py --include-mobilenet`:)*
```powershell
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
```

### 2. Frontend dependencies

```powershell
cd frontend
npm install
cd ..
```

---

## Running Picksel Locally

Open two terminals in `picksel/`:

### Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`)

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

> Note: If `ml/models/best_model.joblib` exists, the backend loads it automatically. Before training on your team's real photos, the backend falls back cleanly to the explainable rule-based detector (`baseline_rule_v1_fallback`) so the app is immediately usable.

### Terminal 2 — Next.js Frontend (`http://localhost:3000`)

```powershell
cd frontend
npm run dev
```

Open **`http://localhost:3000`** in your browser.

---

## Using the App

1. **Unggah**: Drag & drop files or an entire folder (`.jpg`, `.jpeg`, `.png`, `.heic`). Supports 500+ photos per batch via chunked uploads; corrupt/unsupported files are rejected cleanly without stopping the batch.
2. **Progres**: Watch thumbnails stream in live as the local worker pool extracts features and classifies each photo.
3. **Tinjau**:
   - Switch between group tabs (*Semua, Bagus, Blur, Tidak Center, Kualitas Buruk, Overexposed, Underexposed*) with live counts.
   - Click any thumbnail (or press `Space`) to open the **zoomable detail view** with 64-bin luminance histogram, category probabilities, Indonesian feature explanations, and manual group override (*Pindah Grup*).
   - Select any 2 photos and click **Bandingkan (2)** for side-by-side comparison.
   - Use bulk actions: **Pilih Semua**, **Simpan**, **Tolak**, **Abaikan Flag**.
   - **Keyboard shortcuts**: `K` = Simpan, `R` = Tolak, `←` / `→` = Navigasi, `Space` = Detail / Zoom, `Esc` = Tutup modal.
4. **Pengaturan Sensitivitas**: Open the sliders panel to tune per-category probability thresholds or switch composition mode (*Center*, *Rule of Thirds*, *Bebas*) and click **Analisis ulang** (instant, no re-upload).
5. **Seleksi Akhir & Ekspor**: Review Keep vs Reject totals and click **Ekspor Foto Simpan (ZIP + CSV)** to download original kept files plus `kept_photos.csv`.
6. **Tentang & Etika**: Buka [picksel.vercel.app/ethics](https://picksel.vercel.app/ethics) atau klik tombol di top bar — penjelasan cara kerja AI, keterbatasan, dan privasi 100% lokal.

---

## How to Retrain and Evaluate (Reproducible ML Pipeline)

1. **Add real photographer photos** grouped by shoot session into subfolders:
   ```text
   ml/data/raw/<session_name_01>/
   ml/data/raw/<session_name_02>/
   ml/data/raw/<session_name_03>/
   ...
   ```
   *(Aim for at least 5+ distinct shoot sessions covering Bagus and all 5 defect categories so the real-only held-out test set is well populated.)*
2. **Manually label real photos** with the local web helper (`http://127.0.0.1:8765`):
   ```powershell
   python -m ml.label_helper
   ```
3. **Generate synthetic degradations** from your clean ("Bagus") real photos:
   ```powershell
   python -m ml.generate_synthetic --seed 42
   ```
4. **Create leakage-free train/val/test splits** (test & val contain ONLY real photos; zero session/parent leakage):
   ```powershell
   python -m ml.split_dataset --seed 42
   python -m ml.dataset_report
   ```
5. **Train and compare models** (Baseline, LR, RF, HistGB, SVM — digabung menjadi soft-voting EnsembleMultiLabel; tambahkan `--include-mobilenet` bila PyTorch terpasang):
   ```powershell
   python -m ml.train --seed 42
   ```
   *Alternatively, run the full KonIQ-10k Colab benchmark: `ml/notebooks/picksel_training_ai.ipynb`.*
6. **Evaluate on the held-out real test set** (exports CSVs & PNG charts to `ml/reports/` and updates `ml/models/best_model.joblib`):
   ```powershell
   python -m ml.evaluate
   ```
7. **Run subgroup & ethics analysis** (updates `ml/reports/ethics_report.md` and auto-generates `docs/evaluation_for_report.md`):
   ```powershell
   python -m ml.ethics_eval
   ```
8. **Or reproduce all figures & tables interactively in Jupyter**:
   ```powershell
   jupyter notebook ml/notebooks/reproduce_evaluation.ipynb
   ```

---

## Running Tests & Performance Benchmark

From `picksel/` with `.venv` active:

```powershell
# All ML + Backend automated tests
pytest -v

# Batch throughput benchmark: 500 synthetic photos via the multiprocessing pipeline
python -m backend.tests.benchmark_500

# Frontend TypeScript check & production build
cd frontend
npm run typecheck
npm run build
```

> **Catatan:** `benchmark_500.py` mengukur **performa aplikasi web** (throughput analisis, re-scoring instan, latensi query) menggunakan batch sintetis 500 foto. Angka 500 ini tidak ada kaitannya dengan jumlah foto training (2.000 foto KonIQ-10k). Hasil benchmark performa tersimpan di konsol saat dijalankan; metrik kualitas model ML tersimpan di [`ml/models/evaluation_report.json`](ml/models/evaluation_report.json).
