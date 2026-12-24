# Picksel — Laporan Proyek PKM

**Mata Kuliah:** COMP6892051 — Artificial Intelligence
**Tanggal:** 24 Desember 2026
**Produk:** Picksel — AI-Assisted Photo Culling Web Application
**Live App:** https://picksel.vercel.app
**Repositori:** https://github.com/zee-312/Picksel

---

## 1. Latar Belakang

Fotografer profesional menghasilkan **1.500–2.000+ foto per acara** (wedding, event, sesi potret). Proses *culling* — menyaring foto bagus dari foto buruk sebelum editing — adalah pekerjaan paling melelahkan dan repetitif dalam alur kerja fotografi. Pengambilan keputusan berulang ribuan kali menyebabkan *decision fatigue*, memperlambat交付 ke klien, dan menggeser energi kreatif fotografer dari editing ke pekerjaan mekanis.

Software culling komersial yang ada (berlangganan bulanan) mengirim foto klien ke cloud untuk diproses — menimbulkan risiko privasi data klien dan ketergantungan internet. Fotografer membutuhkan solusi yang cepat, privat, dan tetap memberi kendali artistik penuh.

**Relevansi SDG:**
- **SDG-8 (Decent Work and Economic Growth):** Picksel memangkas waktu culling dari berjam-jam menjadi menit, meningkatkan produktivitas dan kesejahteraan kerja fotografer profesional — sektor ekonomi kreatif yang signifikan.
- **SDG-9 (Industry, Innovation and Infrastructure):** Picksel adalah inovasi teknologi AI yang berjalan sepenuhnya lokal di browser (tanpa infrastruktur cloud mahal), dibangun di atas komponen open-source (KonIQ-10k CC-BY 4.0, MediaPipe Apache-2.0, scikit-learn BSD) dan dipublikasikan sebagai repositori terbuka yang dapat diaudit.

---

## 2. Solusi: Picksel

Picksel adalah aplikasi web **100% lokal** untuk culling foto berbantuan AI (Next.js 15 + FastAPI + scikit-learn/OpenCV). Fitur inti:

1. **Analisis teknis multi-label per foto** — blur, tidak center, kualitas buruk, overexposed, underexposed — dari 24 fitur computer vision terukur.
2. **Deteksi wajah & mata tertutup (blink)** via MediaPipe Face Landmarker (478 landmark 3D) — berjalan lokal di browser.
3. **Pengelompokan burst/duplikat** via 64-bit perceptual dHash + EXIF DateTimeOriginal, dengan pemilihan otomatis frame terbaik per burst.
4. **Override penuh oleh fotografer** — setiap keputusan AI bersifat advisory dan dapat dibatalkan satu per satu atau massal.
5. **Privasi total** — foto klien tidak pernah diunggah ke server eksternal; analisis terjadi di perangkat.
6. **Ekspor non-destruktif** — sidecar `.xmp` untuk Adobe Lightroom / Capture One.

---

## 3. Dataset & Metodologi

### 3.1 Dataset — Seluruh Populasi KonIQ-10k (10.073 Foto)

- **Sumber:** KonIQ-10k, University of Konstanz (Hosu et al., *IEEE TIP* 2020, DOI [`10.1109/TIP.2020.2967829`](https://doi.org/10.1109/TIP.2020.2967829); arsip DaRUS DOI [`10.18419/DARUS-2435`](https://doi.org/10.18419/DARUS-2435), lisensi CC-BY 4.0).
- **Skala:** **10.073 foto nyata** (seluruh populasi — tanpa sampling) dengan **>1,2 juta penilaian kualitas manusia** dari **1.459 penilai**, plus indikator terukur (`MOS`, `sharpness`, `brightness`, `quality_factor`) dan **200 klaster semantik VGG-16 (`deep_feature`)**.
- **Label derivation (transparan & reproducible):** 5 label diturunkan dari **kuantil populasi penuh** (bukan opini): `blur` = sharpness ≤ persentil-12 & MOS ≤ 3,35; `off_center` = offset subjek ≥ 0,27 dari pusat; `poor_quality` = MOS ≤ persentil-12; `overexposed` = brightness ≥ persentil-92; `underexposed` = brightness ≤ persentil-10.

### 3.2 Pembagian Anti-Leakage

`GroupShuffleSplit` berbasis klaster `deep_feature` (seed 42) memastikan adegan serupa tidak pernah terbelah antar split:

| Split | Foto | |
|---|---:|---|
| Train | 6.344 | 63,0% |
| Validation | 1.743 | 17,3% |
| Test (held-out) | 1.986 | 19,7% |
| **Total** | **10.073** | 100% |

### 3.3 Arsitektur Model

- **24 fitur CV** per foto: ketajaman (Laplacian, Tenengrad, FFT), eksposur (luminansi, persentil, clipping), komposisi (posisi subjek via Haar face → saliency), kualitas (noise Immerkaer 1996, blok JPEG 8×8), resolusi.
- **5 kandidat model** multi-label (OvR, `SafeMultiLabelClassifier`): Logistic Regression, Random Forest, HistGradientBoosting, SVM RBF, dan **EnsembleMultiLabel** (soft-voting rata-rata probabilitas ke-4 model).
- **Threshold tuning per label** pada validation set (maximize F1): `[0.52, 0.46, 0.50, 0.54, 0.52]`.
- **Training dijalankan di Google Colab** via notebook [`ml/notebooks/picksel_ai_training_collab.ipynb`](../../ml/notebooks/picksel_ai_training_collab.ipynb) — dapat direproduksi siapa pun ([buka di Colab](https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q)).

---

## 4. Hasil Evaluasi (Held-Out Test, n = 1.986)

### 4.1 Model Terbaik: EnsembleMultiLabel

| Metric | Nilai |
|---|---:|
| **Overall Accuracy** | **96,98%** |
| **Macro-F1** | **89,60%** |
| **Exact-Match Accuracy** | **85,65%** |

### 4.2 Performa Val per Model (n = 1.743)

| Model | Val Acc | Val Macro-F1 |
|---|---:|---:|
| Random Forest | 97,02% | 86,09% |
| **Ensemble** | **96,65%** | **86,49%** |
| HistGradientBoosting | 96,19% | 86,20% |
| SVM RBF | 95,46% | 75,32% |
| Logistic Regression | 92,35% | 76,78% |

### 4.3 F1 per Label (Ensemble, Test Set)

| Label | F1 | Support |
|---|---:|---:|
| `underexposed` | 99,30% | 432 |
| `off_center` | 98,85% | 86 |
| `overexposed` | 95,57% | 268 |
| `blur` | 93,44% | 364 |
| `poor_quality` | 60,85% | 295 |

---

## 5. Perbandingan Run: 2.000 Foto vs 10.073 Foto

Kami menjalankan pipeline identik dua kali — pertama pada sampel 2.000 foto, kemudian pada **seluruh populasi 10.073 foto**:

| | Run 2k | Run 10k (Dilaporkan) |
|---|---:|---:|
| Total foto | 2.000 | **10.073** |
| Train/Val/Test | 1.266/368/366 | **6.344/1.743/1.986** |
| Test `off_center` support | **7 foto** | **86 foto** |
| Test Accuracy | 96,67% | **96,98%** |
| Test Exact-Match | 84,97% | **85,65%** |
| Test Macro-F1 | 92,77% | 89,60% |
| Basis kuantil label | sampel 2k | **populasi penuh 10.073** |

**Interpretasi:** Akurasi dan exact-match naik pada run 10k. Macro-F1 tampak turun — bukan karena model memburuk, melainkan karena test set 2k terlalu kecil: kelas `off_center` hanya berisi **7 foto**, menghasilkan F1 100% artifisial yang tidak reliabel secara statistik. Dengan 1.986 foto test (5,4× lebih banyak), setiap estimasi metrik kini berdiri di atas dasar statistik yang kokoh, dan ambang label dihitung dari kuantil populasi penuh sehingga objektif dan reproducible.

---

## 6. Kelemahan Jujur

1. **`poor_quality` F1 60,85%** — kelas tersulit. Skor MOS KonIQ-10k menangkap persepsi estetika manusia yang sebagian bersifat semantik/subjektif dan tidak sepenuhnya terwakili oleh 24 fitur teknis CV.
2. **Ambang `off_center` (0,27) adalah aturan geometrik tetap** — komposisi ruang-negatif atau rule-of-thirds yang disengaja dapat terflag; fotografer dapat memilih mode komposisi `Bebas` atau menekan Override.
3. **Evaluasi pada satu dataset** — generalisasi lintas dataset fotografer nyata belum diuji.

Mitigasi untuk seluruh kelemahan: kontrol akhir selalu berada pada fotografer (override per foto, slider sensitivitas, preset jenis pemotretan).

---

## 7. Etika & Privasi

- **100% lokal** — foto klien tidak pernah dikirim ke server eksternal atau dipakai melatih model pihak ketiga.
- **Non-destruktif** — file asli tidak pernah dihapus atau dimodifikasi; ekspor berupa sidecar `.xmp`.
- **Transparansi** — halaman [/ethics](https://picksel.vercel.app/ethics) menjelaskan sumber dataset, alur algoritma, dan batasan artistik kepada pengguna akhir.
- **Kendali artistik** — keputusan AI bersifat advisory; fotografer selalu menang.

---

## 8. Pernyataan Penggunaan AI

Lihat [`AI_USE_DECLARATION.md`](AI_USE_DECLARATION.md) untuk rincian lengkap. Ringkas: AI (Claude) digunakan sebagai asisten scaffolding kode, penyusunan dokumentasi, dan debugging. Derivasi label, pelatihan model, dan seluruh angka evaluasi berasal dari eksekusi pipeline nyata oleh tim di Google Colab — dapat direproduksi publik.

---

## 9. Referensi

1. Hosu, V., Lin, H., Szirányi, T., & Saupe, D. (2020). KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment. *IEEE Transactions on Image Processing*, 29, 4041–4056. https://doi.org/10.1109/TIP.2020.2967829
2. KonIQ-10k Dataset Archive. DaRUS, University of Stuttgart. https://doi.org/10.18419/DARUS-2435
3. Immerkaer, J. (1996). Fast noise variance estimation. *Computer Vision and Image Understanding*, 64(2), 300–302. https://doi.org/10.1006/cviu.1996.0026
4. Google AI Edge. (2024). MediaPipe Face Landmarker. https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker
5. FilterPixel. (2026). Best AI Tools for Photographers — market context on AI culling adoption. https://filterpixel.com/best-ai-tools-photographers-2026
6. Pedregosa, F., et al. (2011). Scikit-learn: Machine Learning in Python. *Journal of Machine Learning Research*, 12, 2825–2830.
