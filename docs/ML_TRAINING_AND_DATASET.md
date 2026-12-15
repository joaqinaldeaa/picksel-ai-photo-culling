# Picksel — Verified Dataset Provenance, Training Pipeline & Algorithm Benchmark

> **Prinsip Integritas:** Seluruh sumber dataset, jumlah foto, checksum file, hasil cross-validation, metrik test set, confusion matrix, dan audit bias subgrup di dokumen ini **dihasilkan langsung dari eksekusi nyata** pipeline `ml/prepare_koniq10k.py → ml/split_dataset.py → ml/train.py → ml/evaluate.py → ml/ethics_eval.py`. Tidak ada angka buatan.

---

## 1. Sumber Dataset Terverifikasi (100% Dapat Diaudit)

Picksel menggunakan dua komponen AI yang seluruh sumber data dan lisensinya terbuka serta terverifikasi secara akademik:

### A. Dataset Pelatihan Multi-Label Kualitas & Teknis Foto — **KonIQ-10k**
- **Nama Resmi:** KonIQ-10k (*Konstanz Image Quality 10k Database*, 1024×768)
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

Dari populasi 10.073 foto KonIQ-10k (seed tetap `42`), skrip [`ml/prepare_koniq10k.py`](../ml/prepare_koniq10k.py) mengambil sampel terstratifikasi **800 foto nyata resolusi 1024×768** yang didukung oleh **85.806 penilaian kualitas manusia** (rata-rata **107,26 penilai manusia per foto**).

### Distribusi Kelas (Multi-Label, 1 Foto Bisa Memiliki >1 Flag)

| Kelas | Label UI (ID) | Jumlah Foto Nyata | Persentase |
|---|---|---:|---:|
| `bagus` | Bagus (0 cacat aktif) | **273** | 34,1% |
| `blur` | Blur | **261** | 32,6% |
| `poor_quality` | Kualitas Buruk | **237** | 29,6% |
| `underexposed` | Underexposed | **224** | 28,0% |
| `off_center` | Tidak Center | **137** | 17,1% |
| `overexposed` | Overexposed | **86** | 10,8% |

### Pembagian Dataset Anti-Kebocoran (`ml/split_dataset.py --seed 42`)

Seluruh 800 foto dikelompokkan berdasarkan **40 klaster adegan semantik VGG-16 (`koniq_scene_00` .. `koniq_scene_39`)** sebagai `session_id` agar adegan/subjek serupa **tidak pernah terbelah** antara `train`, `val`, dan `test`:

| Split | Total Foto | Foto Nyata (`real`) | Foto Sintetis | Aturan Integritas |
|---|---:|---:|---:|---|
| **Train** | **299** | 299 | 0 | Digunakan untuk fitting model |
| **Validation** | **207** | 207 | 0 | Digunakan untuk 5-Fold Group CV & memilih `best_model.joblib` |
| **Held-Out Test** | **294** | 294 | 0 | **100% tak pernah dilihat** saat training maupun pemilihan model |
| **Total** | **800** | **800** | **0** | `zero_session_overlap = true`, `test_real_only = true` |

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
4. **HistGradientBoosting (`max_iter=180`, `max_depth=6`, `lr=0.06`, `l2=1.0`, `class_weight="balanced"`):** Gradient boosted decision trees berbasis histogram — **terpilih otomatis sebagai model terbaik pada validation split**.
5. **RBF Support Vector Machine (`SVC`, `C=2.0`, `kernel="rbf"`, `StandardScaler`, `class_weight="balanced"`):** Klasifier non-linier berbasis kernel RBF.
6. **Grouping Burst / Duplikat (Unsupervised, Ala Aftershoot):** **64-bit Perceptual Difference Hash (`dHash`)** + selisih waktu EXIF `DateTimeOriginal` ($\le 20\text{ detik}$, Hamming distance $\le 10\text{ bit}$) + ranking *Composite Quality Score* (Mata Terbuka + Ketajaman Mata 1:1 + Skor Defect ML + Senyum) untuk memilih 1 pemenang (`AI PICK`) per burst.

---

## 4. Hasil Evaluasi Nyata (CV, Validation, & Held-Out Test Set)

### A. Ringkasan 5-Fold Session-Grouped CV, Validation & Held-Out Real Test (`n = 294`)

| Algoritma | 5-Fold CV Macro-F1 | Val Macro-F1 | Val Acc | **Test Acc (n=294)** | **Test Macro-F1** | **Test Exact-Match** | Status |
|---|---:|---:|---:|---:|---:|---:|---|
| **HistGradientBoosting** | 91,05% | **93,88%** | **94,98%** | **94,83%** | **89,60%** | 75,17% | **Model Utama FastAPI (`best_model.joblib`)** |
| **Random Forest** | **91,27%** | 90,70% | 94,30% | 94,56% | 89,12% | **75,51%** | Runner-up |
| **Logistic Regression** | 84,91% | 85,57% | 90,82% | **92,72%** | **86,54%** | 69,39% | **Model Aktif Browser Vercel (JSON Weights)** |
| **SVM (RBF Kernel)** | 81,40% | 82,28% | 90,24% | 92,59% | 84,72% | 71,43% | Pembanding Non-Linier |
| **Baseline Rule** | 69,49% | 69,95% | 85,41% | 89,52% | 70,61% | 60,54% | Pembanding Heuristik |

> **Catatan Kejujuran:** Seluruh 4 model terlatih (HistGB, RF, Logistic Regression, SVM) melampaui target akurasi 85% pada *held-out real test set* yang benar-benar belum pernah dilihat saat training, dan meningkatkan Macro-F1 hingga **+18,99 poin** dibanding baseline aturan manual (`70,61% → 89,60%`).

![Perbandingan 5 Model pada Held-Out Real Test Set](../ml/reports/model_comparison.png)

### B. Metrik Per Kelas — Model Terbaik (`HistGradientBoosting`, `n = 294`)

| Kelas | Label UI | Precision | Recall | F1-Score | Accuracy | Support |
|---|---|---:|---:|---:|---:|---:|
| `blur` | Blur | 95,24% | 93,02% | **94,12%** | 96,60% | 86 |
| `off_center` | Tidak Center | 100,00% | 100,00% | **100,00%** | 100,00% | 54 |
| `poor_quality` | Kualitas Buruk | 61,64% | 58,44% | **60,00%** | 79,59% | 77 |
| `overexposed` | Overexposed | 90,70% | 100,00% | **95,12%** | 98,64% | 39 |
| `underexposed` | Underexposed | 100,00% | 97,56% | **98,77%** | 99,32% | 82 |

> **Analisis Jujur Kelemahan:** Kelas `poor_quality` memiliki F1 paling menantang (`60,00%` di HistGB, `68,89%` di Logistic Regression) karena kualitas estetis rendah pada penilaian manusia KonIQ-10k (`MOS`) tidak hanya dipengaruhi noise/kompresi JPEG, tetapi juga faktor semantik yang bersifat subjektif. Oleh karena itu Picksel selalu memberikan kontrol akhir penuh kepada fotografer (Override, Survey Mode, & slider sensitivitas).

![Confusion Matrix Per Kelas — HistGradientBoosting](../ml/reports/confusion_matrices_hist_gradient_boosting.png)

### C. Audit Bias & Keadilan Subgrup (`ml/ethics_eval.py`, `n = 294`)

| Dimensi | Subgrup | N | Accuracy | Macro-F1 | Exact Match |
|---|---|---:|---:|---:|---:|
| `lighting` | `bright` | 59 | 94,24% | 66,79% | 71,19% |
| `lighting` | `dark` | 69 | 90,72% | 70,49% | 53,62% |
| `lighting` | `normal` | 166 | 96,75% | 89,21% | 85,54% |
| `face_presence` | `no_face` | 219 | 94,98% | 89,50% | 76,26% |
| `face_presence` | `with_face` | 75 | 94,40% | 90,17% | 72,00% |

- **Selisih Akurasi Pencahayaan (Bright/Normal vs Dark):** `6,03%` (foto gelap alami lebih sulit dinilai konsisten — itulah mengapa Picksel menyediakan preset khusus **Event & Low-Light**).
- **Selisih Akurasi Wajah vs Non-Wajah:** `0,58%` (hampir nol).

![Perbandingan Performa Subgrup — Etika & Bias](../ml/reports/subgroup_comparison.png)

---

## 5. Cara Mereproduksi Seluruh Training & Evaluasi dari Nol

Siapa pun dapat memverifikasi ulang seluruh angka di atas secara deterministik (`seed=42`):

```powershell
# 1. Unduh tabel resmi KonIQ-10k dari DaRUS (DOI: 10.18419/DARUS-2435)
New-Item -ItemType Directory -Force -Path ml/data/external | Out-Null
curl.exe -L -o ml/data/external/koniq10k_indicators.tab "https://darus.uni-stuttgart.de/api/access/datafile/72287"
curl.exe -L -o ml/data/external/koniq10k_scores_and_distributions.tab "https://darus.uni-stuttgart.de/api/access/datafile/72288"

# 2. Ambil 800 foto nyata terstratifikasi (1024x768) & buat labels.csv + dataset_provenance.json
python -m ml.prepare_koniq10k --target-total 800 --seed 42 --workers 12

# 3. Buat pembagian anti-leakage (session-grouped) & ringkasan dataset
python -m ml.split_dataset --seed 42
python -m ml.dataset_report

# 4. Latih 5 algoritma ML, jalankan 5-fold Group CV, dan ekspor bobot browser JSON
python -m ml.train --seed 42 --cv-folds 5
Copy-Item -Force ml/models/browser_model_weights.json frontend/src/lib/engine/trainedModelWeights.json

# 5. Evaluasi pada held-out real test set & audit bias subgrup
python -m ml.evaluate
python -m ml.ethics_eval
```
