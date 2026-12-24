# Picksel — Verified Dataset Provenance, Training Pipeline & Algorithm Benchmark

> **Prinsip Integritas:** Seluruh sumber dataset, jumlah foto, checksum file, hasil training, metrik test set, confusion matrix, dan perbandingan run ada di dokumen ini **dihasilkan langsung dari eksekusi nyata** pipeline `ml/notebooks/picksel_ai_training_collab.ipynb` di Google Colab. Tidak ada angka buatan.

---

## 1. Sumber Dataset Terverifikasi (100% Dapat Diaudit)

### A. Dataset Pelatihan — **KonIQ-10k** (Seluruh Populasi, 10.073 Foto)

- **Nama Resmi:** KonIQ-10k (*Konstanz Image Quality 10k Database*, 1024×768)
- **Publikasi Peer-Reviewed:** Hosu, V., Lin, H., Szirányi, T., & Saupe, D. (2020). *“KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment.”* **IEEE Transactions on Image Processing**, Vol. 29, hal. 4041–4056.
- **DOI Jurnal:** [`10.1109/TIP.2020.2967829`](https://doi.org/10.1109/TIP.2020.2967829)
- **Arsip Resmi Universitas:** DaRUS (University of Stuttgart) — [`10.18419/DARUS-2435`](https://doi.org/10.18419/DARUS-2435)
- **Lisensi:** **CC-BY 4.0**
- **Populasi Resmi:** **10.073 foto fotografi nyata** dinilai oleh **1.459 penilai manusia** (>1,2 juta suara kualitas: `MOS`, `MOS_zscore`, `SD`, `c_total`) beserta indikator terukur (`brightness`, `sharpness`, `contrast`, `colorfulness`, `quality_factor`, `bitrate`, `hxw`, dan **200 klaster semantik VGG-16 `deep_feature`**).
- **Verifikasi Checksum:**
  - `koniq10k_scores_and_distributions.tab` — `831,833 bytes` | SHA-256: `9fd0f2161f761eacc18254abb3993aaa761aaee73015b7df5751e094368c8b9a`
  - `koniq10k_indicators.tab` — `858,661 bytes` | SHA-256: `99d5df257aa6b3416dcaac6dd3d824e4a635e4939da6b7b500ab63aed2b0eb14`
  - `koniq10k_1024x768.zip` — `5,608,799,013 bytes` (100% cocok dengan arsip resmi DaRUS)

### B. Model Pra-Latih — **Google AI Edge MediaPipe Face Landmarker**

- **Lisensi:** Apache-2.0 | **Model Card:** https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker
- **Arsitektur:** BlazeFace Short-Range → FaceMesh V2 (478 landmark 3D) → Face Blendshapes V2 (52 ARKit koefisien ekspresi, termasuk `eyeBlinkLeft`, `eyeBlinkRight`)
- **Peran di Picksel:** deteksi mata tertutup (blink), Key-Face Crop, skor senyum — 100% lokal di browser (WASM/WebGL)

---

## 2. Distribusi Label & Pembagian Dataset (Full 10.073 Foto)

Label per foto diturunkan dari **indikator terukur resmi KonIQ-10k + aturan CV eksplisit** berbasis kuantil **populasi penuh** (seed 42, deterministic):

| Label | Dasar Penentuan |
|---|---|
| `blur` | `sharpness ≤ p12` **dan** `MOS ≤ 3,35`, **atau** `laplacian_subject < 65` **dan** `MOS ≤ 3,10` |
| `off_center` | `subject_offset_center ≥ 0,27` (murni fitur CV, independen dari MOS) |
| `poor_quality` | `MOS ≤ p12`, **atau** `quality_factor ≤ 68` **dan** `MOS ≤ 2,9`, **atau** `noise > 10,5` **dan** `MOS ≤ 3,0` |
| `overexposed` | `brightness ≥ p92`, **atau** `pct_clipped_highlights ≥ 0,14`, **atau** `mean_luminance ≥ 195` **dan** `pct_clipped ≥ 0,04` |
| `underexposed` | `brightness ≤ p10`, **atau** `mean_luminance ≤ 62` **dan** `pct_dark_pixels ≥ 0,45` |

> Kuantil (`p10`, `p12`, `p92`) dihitung dari seluruh 10.073 foto populasi — bukan dari sampel — sehingga ambang bersifat objektif dan reproducible.

### Pembagian Dataset (GroupShuffleSplit by `deep_feature` cluster, seed 42)

| Split | Jumlah Foto | Peran | Metode |
|---|---:|---|---|
| **Train** | **6.344** (63,0%) | Fitting model | GroupShuffleSplit — klaster `deep_feature` tidak terbelah antar split |
| **Val** | **1.743** (17,3%) | Pemilihan model terbaik + tuning threshold | Kelompok klaster berbeda dari train |
| **Test (Held-Out)** | **1.986** (19,7%) | Evaluasi final — **tidak pernah dilihat saat training** | Kelompok klaster berbeda dari train & val |
| **Total** | **10.073** | Seluruh populasi KonIQ-10k | Seed 42, zero leakage |

**Distribusi label di test set (n = 1.986, multi-label — 1 foto bisa punya >1 flag):**

| Label | Support (Test) | % Test |
|---|---:|---:|
| `underexposed` | 432 | 21,8% |
| `blur` | 364 | 18,3% |
| `poor_quality` | 295 | 14,9% |
| `overexposed` | 268 | 13,5% |
| `off_center` | 86 | 4,3% |

![Pembagian Dataset dan Distribusi Label](../ml/reports/dataset_split_and_labels.png)

---

## 3. Training Pipeline (Google Colab) & 5 Algoritma yang Dibandingkan

Pipeline dijalankan penuh di Google Colab via notebook [`ml/notebooks/picksel_ai_training_collab.ipynb`](../ml/notebooks/picksel_ai_training_collab.ipynb)
([buka di Colab](https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q)).

**24 Fitur Computer Vision** diekstrak per foto:
- **Ketajaman (5):** `laplacian_var_global`, `laplacian_var_subject` (ROI 1:1), `tenengrad_global`, `tenengrad_subject`, `high_freq_ratio` (FFT 2D)
- **Eksposur & Histogram (9):** `mean_luminance`, `std_luminance`, `p05/p50/p95_luminance`, `pct_clipped_highlights`, `pct_dark_pixels`, `dynamic_range`, `hist_entropy`
- **Komposisi & Subjek (6):** `subject_cx`, `subject_cy`, `subject_offset_center`, `subject_offset_thirds`, `has_detected_face`, `subject_area_ratio`
- **Kualitas & Resolusi (4):** `noise_estimate` (Immerkaer 1996), `jpeg_blockiness` (8×8 MCU), `resolution_mp`, `min_dimension`

**Algoritma yang Dilatih** (multi-label OvR via `SafeMultiLabelClassifier`, seed 42):

1. **Logistic Regression** (`C=1.5`, `StandardScaler`, `class_weight="balanced"`) — bobot diekspor ke `browser_model_weights.json` untuk **browser engine Vercel** (<0,05 ms/foto)
2. **Random Forest** (220 trees, `max_depth=14`, `class_weight="balanced_subsample"`)
3. **HistGradientBoosting** (`max_iter=180`, `lr=0.06`, `l2=1.0`, `class_weight="balanced"`)
4. **SVM RBF** (`C=2.0`, `kernel="rbf"`, `class_weight="balanced"`, `probability=True`)
5. **EnsembleMultiLabel** — soft-voting rata-rata probabilitas dari ke-4 model di atas (**terpilih sebagai model terbaik**)

**Threshold per label** dioptimalkan di validation set (maximize F1): `[blur=0.52, off_center=0.46, poor_quality=0.50, overexposed=0.54, underexposed=0.52]`

---

## 4. Hasil Evaluasi Nyata

### Perbandingan 5 Model (Val Set, n = 1.743)

| Algoritma | Val Accuracy | Val Macro-F1 | Keterangan |
|---|---:|---:|---|
| **Random Forest** | **97,02%** | 86,09% | Val accuracy tertinggi individual |
| **EnsembleMultiLabel** | 96,65% | **86,49%** | **Model terbaik — dipilih untuk deployment** |
| **HistGradientBoosting** | 96,19% | 86,20% | |
| **SVM RBF** | 95,46% | 75,32% | |
| **Logistic Regression** | 92,35% | 76,78% | Model aktif browser Vercel (JSON weights) |

![Perbandingan 5 Model — Accuracy & Macro-F1](../ml/reports/model_comparison.png)

### EnsembleMultiLabel — Metrik Per Kelas (Test Set, n = 1.986)

| Label | Precision | Recall | **F1-Score** | Accuracy | Support |
|---|---:|---:|---:|---:|---:|
| `underexposed` | 99,53% | 99,07% | **99,30%** | 99,70% | 432 |
| `off_center` | 97,73% | 100,00% | **98,85%** | 99,90% | 86 |
| `overexposed` | 94,53% | 96,64% | **95,57%** | 98,79% | 268 |
| `blur` | 92,93% | 93,96% | **93,44%** | 97,58% | 364 |
| `poor_quality` | 64,04% | 57,97% | **60,85%** | 88,92% | 295 |
| **Overall** | — | — | **Macro-F1: 89,60%** | **96,98%** | 1.986 |
| **Exact Match** | — | — | — | **85,65%** | 1.986 |

> **Catatan Jujur:** `poor_quality` memiliki F1 paling rendah (60,85%) karena kualitas estetis pada penilaian manusia KonIQ-10k (`MOS`) dipengaruhi faktor semantik subjektif yang tidak sepenuhnya tertangkap 24 fitur CV. Fotografer selalu bisa override via slider sensitivitas.

![Precision / Recall / F1 per Label — Ensemble Test Set](../ml/reports/per_class_f1_ensemble.png)

![Confusion Matrix per Kelas](../ml/reports/confusion_matrices.png)

![Overfitting Check — Train vs Val vs Test](../ml/reports/overfitting_check.png)

---

## 5. Perbandingan Run 2.000 Foto vs 10.073 Foto

Kami menjalankan pipeline yang **identik** (seed 42, 24 fitur, 5 algoritma + ensemble) dua kali:

| | **Run 2k (Sample)** | **Run 10k (Full Population)** |
|---|---:|---:|
| Total foto | 2.000 | **10.073** (100% KonIQ-10k) |
| Train / Val / Test | 1.266 / 368 / 366 | **6.344 / 1.743 / 1.986** |
| Test `off_center` support | **7 foto** (tidak reliabel) | **86 foto** |
| Test `poor_quality` support | 86 foto | **295 foto** |
| Ensemble Test Accuracy | 96,67% | **96,98%** (+0,31 pp) |
| Ensemble Test Exact-Match | 84,97% | **85,65%** (+0,68 pp) |
| Ensemble Test Macro-F1 | 92,77% | 89,60% |
| Kuantil label dari | Sampel 2k (bias sampling) | **Populasi penuh 10.073** (objektif) |

**Mengapa Macro-F1 turun meski dataset lebih besar?**
Run 2k memiliki test set hanya 366 foto — kelas minoritas (`off_center`: 7 foto) secara artifisial menghasilkan F1 100% yang **tidak dapat dipercaya secara statistik**. Run 10k dengan 1.986 test foto memberikan estimasi yang jauh lebih stabil. Penurunan Macro-F1 adalah koreksi statistik, bukan regresi model.

---

## 6. Cara Mereproduksi Training dari Nol

Buka [`ml/notebooks/picksel_ai_training_collab.ipynb`](../ml/notebooks/picksel_ai_training_collab.ipynb) di Google Colab
([link langsung](https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q)):

1. **Runtime → Run all**
2. Notebook secara otomatis:
   - Mengunduh metadata KonIQ-10k dari DaRUS (checksum-verified)
   - Mengambil **seluruh 10.073 foto** via HTTP Range dari arsip ZIP HuggingFace (tanpa unduh 5,6 GB penuh)
   - Mengekstrak 24 fitur CV per foto
   - Melatih LR, RF, HistGB, SVM, Ensemble; memilih model terbaik; mengoptimalkan threshold per label
   - Mengekspor `best_model.joblib`, `browser_model_weights.json`, semua laporan evaluasi & grafik
3. Semua hasil tersimpan ke `picksel_trained_models.zip` — unduh untuk integrasi backend

**Estimasi waktu:** ±4–5 jam di Colab CPU (didominasi unduhan foto). Jika runtime terputus, jalankan ulang — foto dan fitur yang sudah diproses akan di-skip otomatis.

---

## Referensi

1. Hosu, V., Lin, H., Szirányi, T., & Saupe, D. (2020). KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment. *IEEE Transactions on Image Processing*, 29, 4041–4056. DOI: [`10.1109/TIP.2020.2967829`](https://doi.org/10.1109/TIP.2020.2967829)
2. KonIQ-10k Dataset Archive — DaRUS (University of Stuttgart). DOI: [`10.18419/DARUS-2435`](https://doi.org/10.18419/DARUS-2435)
3. Immerkaer, J. (1996). Fast noise variance estimation. *Computer Vision and Image Understanding*, 64(2), 300–302. DOI: [`10.1006/cviu.1996.0026`](https://doi.org/10.1006/cviu.1996.0026)
4. Google AI Edge. (2024). MediaPipe Face Landmarker. Apache-2.0. https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker
5. Scikit-learn developers. (2024). scikit-learn: Machine Learning in Python. JMLR 12, 2825–2830. https://scikit-learn.org
6. Pedregosa, F., et al. (2011). Scikit-learn: Machine Learning in Python. *JMLR*, 12, 2825–2830.
