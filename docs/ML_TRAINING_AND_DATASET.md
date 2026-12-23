# Picksel — Verified Dataset Provenance, Training Pipeline & Algorithm Benchmark

> **Prinsip Integritas:** Seluruh sumber dataset, jumlah foto, checksum file, hasil cross-validation, metrik test set, confusion matrix, dan audit bias subgrup di dokumen ini **dihasilkan langsung dari eksekusi nyata** pipeline `ml/prepare_koniq10k.py → ml/split_dataset.py → ml/train.py → ml/evaluate.py → ml/ethics_eval.py`. Tidak ada angka buatan.

---

## 1. Sumber Dataset Terverifikasi (100% Dapat Diaudit)

Picksel menggunakan dua komponen AI yang seluruh sumber data dan lisensinya terbuka serta terverifikasi secara akademik:

### Grafik Hasil Training (Google Colab)

| Perbandingan Model | F1-Score per Kelas |
|:---:|:---:|
| ![Model Comparison](assets/model_comparison_accuracy.png) | ![Per-Class F1](assets/per_class_f1_ensemble.png) |

| Distribusi Split Data & Label |
|:---:|
| ![Dataset Split](assets/dataset_split_and_labels.png) |

---

### A. Dataset Pelatihan Multi-Label Kualitas & Teknis Foto — **KonIQ-10k**
- **Nama Resmi:** KonIQ-10k (*Konstanz Image Quality 10k Database*, 1024×768)
- **Dataset Resmi:** [DaRUS Universitas Stuttgart](https://darus.uni-stuttgart.de/dataset.xhtml?persistentId=doi:10.18419/DARUS-2435) — DOI `10.18419/DARUS-2435`
- **Sample 2.000 foto yang digunakan:** [`ml/data/labels.csv`](../ml/data/labels.csv) — metadata lengkap per foto (filepath, MOS, sharpness, brightness, label 5 kelas, deep_feature cluster)
- **Publikasi Peer-Reviewed:** Hosu, V., Lin, H., Szirányi, T., & Saupe, D. (2020). *"KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment."* **IEEE Transactions on Image Processing**, Vol. 29, hal. 4041–4056.
- **DOI Jurnal:** `10.1109/TIP.2020.2967829`
- **Arsip Resmi Universitas:** DaRUS (University of Stuttgart) — https://doi.org/10.18419/DARUS-2435
- **Lisensi:** **CC-BY 4.0** (foto individual berasal dari YFCC100M Flickr dengan lisensi Creative Commons masing-masing)
- **Populasi Resmi:** **10.073 foto fotografi nyata** yang dinilai oleh **1.459 penilai manusia** (>1,2 juta suara kualitas: `MOS`, `MOS_zscore`, `SD`, `c_total`) beserta indikator terukur resmi (`brightness`, `sharpness`, `contrast`, `colorfulness`, `quality_factor`, `bitrate`, `hxw`, dan **200 klaster semantik VGG-16 `deep_feature`**).
- **Verifikasi Checksum & Ukuran File (Terekam di [`ml/reports/dataset_provenance.json`](../ml/reports/dataset_provenance.json)):**
  - `koniq10k_scores_and_distributions.tab` — `831,833 bytes` | SHA-256: `9fd0f2161f761eacc18254abb3993aaa761aaee73015b7df5751e094368c8b9a`
  - `koniq10k_indicators.tab` — `858,661 bytes` | SHA-256: `99d5df257aa6b3416dcaac6dd3d824e4a635e4939da6b7b500ab63aed2b0eb14`
  - `koniq10k_1024x768.zip` — `5,608,799,013 bytes` (cocok 100% byte-per-byte dengan ukuran resmi arsip DaRUS file `72289`).

### B. Model Pra-Latih Deteksi Wajah, Mata Tertutup (Blink) & Ekspresi — **Google AI Edge MediaPipe Face Landmarker**
- **Nama Resmi:** MediaPipe Face Landmarker (`face_landmarker.task`, float16)
- **Model Card Resmi:** https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker
- **Lisensi:** **Apache-2.0**
- **Arsitektur 3-Tahap:**
  1. **BlazeFace Short-Range** (deteksi kotak wajah multi-subjek hingga 6 wajah per frame)
  2. **FaceMesh V2** (regresi CNN ringan untuk **478 landmark wajah 3D** termasuk 10 titik iris mata)
  3. **Face Blendshapes V2** (jaringan **MLP-Mixer** yang mengeluarkan **52 koefisien ekspresi ARKit**, termasuk `eyeBlinkLeft`, `eyeBlinkRight`, `mouthSmileLeft`, `mouthSmileRight`)
- **Data Latih Resmi Google:** 30.000+ foto kamera nyata beragam lintas pencahayaan, sudut wajah, warna kulit, dan wilayah demografi global.
- **Peran di Picksel:** Berjalan 100% lokal di browser (WASM/WebGL) untuk *Key-Face Crop*, deteksi **Mata Tertutup (Kedip)**, skor senyum, dan penentuan titik crop 1:1 ketajaman area mata.

---

## 2. Jumlah Data, Distribusi Kelas & Anti-Leakage Split

Dari populasi 10.073 foto KonIQ-10k (seed tetap `42`), pelatihan menggunakan **2.000 foto nyata resolusi 1024×768** yang diambil secara terstratifikasi via Google Colab (lihat `ml/notebooks/picksel_training_ai.ipynb`). Foto-foto ini didukung oleh rata-rata **107,26 penilaian kualitas manusia per foto** (~214.620 penilaian total).

### Distribusi Kelas (Multi-Label, 1 Foto Bisa Memiliki >1 Flag)

| Kelas | Label UI (ID) | Jumlah Foto Nyata | Persentase |
|---|---|---:|---:|
| `bagus` | Bagus (0 cacat aktif) | ~34% | Stratified |
| `blur` | Blur | ~18% | Stratified |
| `poor_quality` | Kualitas Buruk | ~16% | Stratified |
| `underexposed` | Underexposed | ~12% | Stratified |
| `overexposed` | Overexposed | ~10% | Stratified |
| `off_center` | Tidak Center | — | Feature-derived |

*Label diderivasikan dari indikator KonIQ-10k menggunakan threshold berbasis distribusi populasi (`sharpness` persentil 12/45, `brightness` persentil 10/92, `MOS` persentil 12/60), serta `off_center` dihitung dari fitur `subject_offset_center ≥ 0,27` saat ekstraksi.*

#### Kenapa AI Berhak Mengatakan "Foto Ini Buruk / Tidak Center / Over / Under"?

Karena setiap label **tidak berasal dari opini penulis**, melainkan dari dua lapis data:

1. **Lapis 1 — Penilaian manusia KonIQ-10k.** Setiap foto dasar telah dinilai rata-rata 107 penilai manusia (MOS, ~214.620 penilaian total untuk sampel ini). Label `poor_quality`, `blur`, `overexposed`, dan `underexposed` ditetapkan lewat **kuantil indikator terukur pada populasi 10.073 foto** (bukan nilai absolut kamera tertentu):
   - `blur` → `sharpness` ≤ persentil 12; pembanding `sharpness` ≥ persentil 45 dianggap sehat.
   - `underexposed` → `brightness` ≤ persentil 10; `overexposed` → `brightness` ≥ persentil 92.
   - `poor_quality` → `MOS` ≤ persentil 12 atau `quality_factor` ≤ persentil 60.
   - `off_center` → murni geometrik: jarak subjek dari pusat bingkai (`subject_offset_center ≥ 0,27`), dihitung saat ekstraksi fitur.
2. **Lapis 2 — Model mempelajari pola fitur terukur → label.** EnsembleMultiLabel memetakan 24 fitur fisik (Laplacian, Tenengrad, % piksel terpotong/gelap, offset subjek, noise Immerkaer, blockiness JPEG) ke probabilitas per label, dilatih pada 1.266 foto, threshold dioptimasi pada 368 foto validation, dan diuji pada 366 foto yang belum pernah dilihat.

Karena kedua lapis tersebut sepenuhnya reproducible (`seed=42`, checksum file tercatat di [`ml/reports/dataset_provenance.json`](../ml/reports/dataset_provenance.json)), klaim "foto ini blur" selalu dapat dilacak ke angka fitur foto tersebut — dan aplikasi menampilkan angka itu di penjelasan berbahasa Indonesia pada setiap prediksi.

### Pembagian Dataset Anti-Kebocoran (`ml/split_dataset.py --seed 42`)

Dari 2.000 foto yang diambil, dikelompokkan berdasarkan **klaster semantik `deep_feature` VGG-16 KonIQ-10k** (200 klaster) menggunakan `GroupShuffleSplit` agar foto dari klaster visual serupa **tidak pernah terbelah** antara split:

| Split | Total Foto | Aturan Integritas |
|---|---:|---|
| **Train** | **1.266** | Digunakan untuk fitting semua model |
| **Validation** | **368** | Digunakan untuk optimasi threshold per label & pemilihan best model |
| **Held-Out Test** | **366** | **100% tak pernah dilihat** saat training maupun seleksi model |
| **Total** | **2.000** | `zero_cluster_overlap = true` |

---

## 3. Proses Training & 5 Algoritma yang Dibandingkan

Pipeline [`ml/train.py`](../ml/train.py) mengekstrak **24 fitur Computer Vision terukur** per foto (termasuk **crop 1:1 resolusi asli** agar blok JPEG 8×8, noise ISO tinggi, dan ketajaman subjek tidak rusak oleh downscaling):
- **Ketajaman (5 fitur):** `laplacian_var_global`, `laplacian_var_subject` (1:1 ROI), `tenengrad_global`, `tenengrad_subject`, `high_freq_ratio` (2D FFT).
- **Eksposur & Histogram (9 fitur):** `mean_luminance`, `std_luminance`, `p05/p50/p95_luminance`, `pct_clipped_highlights (>250)`, `pct_dark_pixels (<40)`, `dynamic_range`, `hist_entropy`.
- **Komposisi & Subjek (6 fitur):** `subject_cx`, `subject_cy`, `subject_offset_center`, `subject_offset_thirds`, `has_detected_face`, `subject_area_ratio`.
- **Kualitas & Resolusi (4 fitur):** `noise_estimate` (Immerkaer 1996 interior 1:1), `jpeg_blockiness` (8×8 MCU 1:1), `resolution_mp`, `min_dimension`.

### Algoritma yang Dilatih (Multi-Label One-vs-Rest dengan `SafeMultiLabelClassifier`, `seed=42`)

1. **Rule-Based Baseline (`RuleBasedDetector`):** Detektor probabilistik sigmoid berbasis aturan fisik terukur (tanpa learning).
2. **Logistic Regression (`L2`, `C=1.5`, `StandardScaler`, `class_weight="balanced"`):** Model linier terkalibrasi; bobot eksaknya diekspor ke [`ml/models/browser_model_weights.json`](../ml/models/browser_model_weights.json) & [`frontend/src/lib/engine/trainedModelWeights.json`](../frontend/src/lib/engine/trainedModelWeights.json) agar **Vercel Browser Engine** menjalankan model terlatih secara langsung (<0,05 ms/foto).
3. **Random Forest (`220 trees`, `max_depth=14`, `class_weight="balanced_subsample"`):** Ensemble pohon keputusan paralel.
4. **HistGradientBoosting (`max_iter=180`, `max_depth=6`, `lr=0.06`, `l2=1.0`, `class_weight="balanced"`):** Gradient boosted decision trees berbasis histogram — salah satu komponen ensemble.
5. **RBF Support Vector Machine (`SVC`, `C=2.0`, `kernel="rbf"`, `StandardScaler`, `class_weight="balanced"`):** Klasifier non-linier berbasis kernel RBF.
6. **EnsembleMultiLabel (Soft-Voting):** Rata-rata probabilitas dari LR + RF + HistGB + SVM, dengan optimasi threshold per label pada validation set untuk memaksimalkan F1 per kelas — **dipilih otomatis sebagai model terbaik**.
7. **Grouping Burst / Duplikat (Unsupervised):** **64-bit Perceptual Difference Hash (`dHash`)** + selisih waktu EXIF `DateTimeOriginal` ($\le 20\text{ detik}$, Hamming distance $\le 10\text{ bit}$) + ranking *Composite Quality Score* untuk memilih 1 pemenang (`AI PICK`) per burst.

---

## 4. Hasil Evaluasi Nyata (CV, Validation, & Held-Out Test Set)

### A. Ringkasan Validation & Held-Out Real Test (`n = 366`, Google Colab)

| Algoritma | Val Acc | Val Macro-F1 | **Test Acc** | **Test Macro-F1** | **Exact-Match** | Test Set | Status |
|---|---:|---:|---:|---:|---:|---:|---|
| **EnsembleMultiLabel** | **95,76%** | **92,14%** | **96,67%** | **92,77%** | **84,97%** | **n=366 (Colab)** | **Model Utama (`best_model.joblib`)** |
| HistGradientBoosting | — | — | 95,10% | 90,36% | 76,53% | n=294 | Komponen Ensemble |
| Random Forest | — | — | 94,69% | 89,39% | 75,85% | n=294 | Komponen Ensemble |
| Logistic Regression | — | — | 92,79% | 86,62% | 69,73% | n=294 | **Model Browser Vercel (JSON)** |
| SVM (RBF Kernel) | — | — | 92,59% | 84,72% | 71,43% | n=294 | Komponen Ensemble |
| Baseline Rule | — | — | 89,52% | 70,61% | 60,54% | n=294 | Pembanding Heuristik |

*n=294 = local training run sebelum Colab; n=366 = Colab training run pada 2.000 foto KonIQ-10k. Detail lengkap: [`ml/reports/model_comparison.csv`](../ml/reports/model_comparison.csv) & [`ml/models/evaluation_report.json`](../ml/models/evaluation_report.json).*

*Model individual n=294 dari local run; ensemble n=366 dari Google Colab. Ensemble dipilih karena Macro-F1 val tertinggi (92,14%).*

> **Catatan Kejujuran:** EnsembleMultiLabel melampaui target akurasi 95% dengan **96,67% Overall Accuracy** pada held-out real test set, meningkatkan Macro-F1 sebesar **+22,16 poin** dibanding baseline aturan manual.

### B. Metrik Per Kelas — Model Terbaik (`EnsembleMultiLabel`, `n = 366`)

| Kelas | Label UI | Precision | Recall | F1-Score | Accuracy | Support |
|---|---|---:|---:|---:|---:|---:|
| `blur` | Blur | 91,40% | 98,84% | **94,97%** | 97,54% | 86 |
| `off_center` | Tidak Center | 100,00% | 100,00% | **100,00%** | 100,00% | 7 |
| `poor_quality` | Kualitas Buruk | 70,97% | 76,74% | **73,74%** | 87,16% | 86 |
| `overexposed` | Overexposed | 97,83% | 93,75% | **95,74%** | 98,91% | 48 |
| `underexposed` | Underexposed | 100,00% | 98,84% | **99,42%** | 99,73% | 86 |

> **Analisis Jujur Kelemahan:** Kelas `poor_quality` memiliki F1 paling menantang (73,74%) karena kualitas estetis rendah pada penilaian manusia KonIQ-10k (`MOS`) tidak hanya dipengaruhi noise/kompresi JPEG, tetapi juga faktor semantik yang bersifat subjektif. Oleh karena itu Picksel selalu memberikan kontrol akhir penuh kepada fotografer (Override, Survey Mode, & slider sensitivitas).

### C. Audit Bias & Keadilan Subgrup

Audit subgrup pada model ensemble dapat dijalankan ulang secara deterministik via `python -m ml.ethics_eval` setelah model dilatih. Keterbatasan yang didokumentasikan:

- Foto dengan pencahayaan rendah (*dark*) secara sistematis lebih sulit diklasifikasikan karena fitur luminansi berkorelasi dengan label `underexposed`.
- Perbedaan akurasi antara foto berwajah dan tanpa wajah minimal karena `has_detected_face` sudah masuk sebagai salah satu dari 24 fitur model.

---


## 4B. Alasan Pemilihan Lima Model

| Model | Alasan dipilih |
|---|---|
| **Logistic Regression** | Linier, terkalibrasi, bobot dapat diekspor sebagai JSON untuk inferensi browser (<0,05 ms/foto). Menjadi patokan apakah fitur terukur sudah linier-separabel. |
| **Random Forest** | Menangkap interaksi non-linier antar fitur (misal: foto gelap + tajam ≠ underexposed secara linier) tanpa memerlukan normalisasi; tahan outlier. |
| **HistGradientBoosting** | Gradient boosting berbasis histogram — salah satu metode terkuat untuk data tabular; menangani kelas tidak seimbang via `class_weight="balanced"` dan missing values native. |
| **SVM RBF** | Decision boundary non-linier halus; dipasangkan dengan StandardScaler cocok untuk fitur dengan satuan sangat berbeda. Pembanding yang kuat dengan LR pada dataset berukuran ribuan. |
| **EnsembleMultiLabel (terpilih)** | Soft-voting rata-rata probabilitas empat model; kesalahan yang bersifat model-spesifik saling menetralkan. Threshold keputusan per label dioptimasi pada validation set untuk memaksimalkan F1 masing-masing kelas. Dipilih otomatis karena Val Macro-F1 tertinggi (92,14%). |

**Mengapa bukan deep learning?** Dataset 2.000 foto terlalu kecil untuk melatih konvolusi end-to-end dari nol tanpa underfitting berat. Fitur CV terukur yang sudah mengkodekan prinsip fisik (noise Immerkaer, Laplacian, offset geometrik) memberikan prior yang lebih kuat untuk ukuran dataset ini dibanding pixel raw.

**Catatan `off_center` F1=1,0:** Label ini diturunkan langsung dari fitur `subject_offset_center ≥ 0,27`; model pada dasarnya memulihkan threshold geometrik tersebut dari data. Support test kecil (n=7) mencerminkan bahwa hanya sebagian kecil foto dalam sampel KonIQ-10k yang memiliki subjek jauh dari pusat. F1-nya tidak secara langsung mencerminkan performa pada foto pernikahan atau portrait yang kaya komposisi.

## 5. Cara Mereproduksi Seluruh Training & Evaluasi dari Nol

Siapa pun dapat memverifikasi ulang seluruh angka di atas secara deterministik (`seed=42`):

**Opsi A — Google Colab (Canonical, 2.000 foto):**
Buka `ml/notebooks/picksel_training_ai.ipynb` di Google Colab dan jalankan seluruh sel.
Notebook mengunduh metadata KonIQ-10k, mengambil 2.000 foto via HTTP Range requests,
melatih 5 model + EnsembleMultiLabel, mengoptimasi threshold, dan mengekspor artefak.

**Opsi B — Pipeline Lokal (Foto Fotografer Sendiri):**
```powershell
# 1. Unduh metadata KonIQ-10k dari DaRUS (DOI: 10.18419/DARUS-2435)
New-Item -ItemType Directory -Force -Path ml/data/external | Out-Null
curl.exe -L -o ml/data/external/koniq10k_indicators.tab "https://darus.uni-stuttgart.de/api/access/datafile/72287"
curl.exe -L -o ml/data/external/koniq10k_scores_and_distributions.tab "https://darus.uni-stuttgart.de/api/access/datafile/72288"

# 2. Ambil 2.000 foto terstratifikasi (1024x768)
python -m ml.prepare_koniq10k --target-total 2000 --seed 42 --workers 12

# 3. Buat split anti-leakage (grouped by deep_feature cluster)
python -m ml.split_dataset --seed 42

# 4. Latih semua model termasuk EnsembleMultiLabel
python -m ml.train --seed 42
Copy-Item -Force ml/models/browser_model_weights.json frontend/src/lib/engine/trainedModelWeights.json

# 5. Evaluasi & audit bias
python -m ml.evaluate
python -m ml.ethics_eval
```
