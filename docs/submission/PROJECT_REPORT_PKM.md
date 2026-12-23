# LAPORAN PROYEK PKM — PICKSEL
## Aplikasi AI-Assisted Photo Culling untuk Fotografer Profesional

**Program Studi:** Kecerdasan Buatan  
**Mata Kuliah:** [Nama Mata Kuliah AI]  
**Institusi:** Universitas BINUS  
**Tahun:** 2026

> **Catatan Provenance:** Repositori dasar proyek ini merupakan karya asli dari akun GitHub `zee-312` (https://github.com/zee-312/Picksel). Bagian "Kontribusi Tim" di dokumen ini dan di `CONTRIBUTORSHIP.md` merinci secara jujur bagian mana yang diwarisi dari repositori tersebut dan bagian mana yang dikembangkan baru oleh tim kami. Silakan isi nama dan NIM anggota tim yang sesungguhnya.

---

## 1. Abstrak

Picksel adalah aplikasi web penyortiran foto (photo culling) berbantuan kecerdasan buatan yang dirancang untuk membantu fotografer profesional melakukan seleksi foto pertama dengan lebih cepat dan lebih akurat. Sistem ini mengklasifikasikan foto ke dalam lima kategori cacat teknis — *blur*, *off-center*, *poor quality*, *overexposed*, dan *underexposed* — menggunakan 24 fitur computer vision yang dapat diinterpretasikan, dilatih pada 2.000 foto dari dataset [KonIQ-10k](https://darus.uni-stuttgart.de/dataset.xhtml?persistentId=doi:10.18419/DARUS-2435) (CC-BY 4.0, DOI: `10.18419/DARUS-2435`) via Google Colab. Model terbaik (EnsembleMultiLabel) mencapai akurasi **96,67%** dan Macro-F1 **92,77%** pada held-out real test set (n=366), melampaui target akurasi 95%. Inferensi berjalan sepenuhnya di browser tanpa mengirimkan foto ke server eksternal, menggunakan bobot Logistic Regression yang diekspor sebagai JSON dan model deteksi wajah MediaPipe Face Landmarker (Apache-2.0) untuk WASM/WebGL. Aplikasi tersedia secara publik di https://picksel.vercel.app.

---

## 2. Latar Belakang

Fotografer profesional sering kali menghadapi ribuan foto hasil pemotretan dalam satu sesi. Proses seleksi manual (*culling*) — memilih foto terbaik dan membuang foto yang buram, overekspos, atau tidak fokus — memakan waktu berjam-jam dan menyebabkan kelelahan keputusan (*decision fatigue*). Perangkat lunak komersial seperti Lightroom AI menawarkan otomasi sebagian, namun solusi tersebut umumnya mengirimkan foto ke cloud dan memiliki biaya berlangganan yang tinggi.

**Relevansi topik SDG:** Proyek ini berpijak pada **SDG-8 (Decent Work and Economic Growth)** — meningkatkan produktivitas dan kesejahteraan kerang kerja kreatif profesional. Culling manual yang memakan 1–3 jam per sesi pemotretan adalah beban kerja tidak produktif yang mengurangi waktu fotografer untuk pekerjaan bernilai tinggi (pengambilan gambar dan penyuntingan kreatif). Picksel memangkas beban tersebut tanpa memaksa fotografer mengorbankan privasi klien (cloud) maupun kendali kreatif. Proyek ini juga menyentuh **SDG-9 (Industry, Innovation and Infrastructure)** melalui penerapan machine learning yang berjalan sepenuhnya on-device di peramban umum — inovasi yang menurunkan biaya teknologi bagi pekerja kreatif independen di negara berkembang.

---

## 3. Identifikasi Masalah

1. Proses *culling* manual memakan waktu rata-rata 1–3 jam per sesi pemotretan 500 foto.
2. Perangkat lunak culling berbasis cloud menimbulkan risiko privasi karena foto klien diunggah ke server pihak ketiga.
3. Model AI yang ada seringkali berupa *black box* tanpa penjelasan yang dapat dimengerti fotografer.
4. Fotografer tetap memerlukan kendali penuh atas keputusan akhir seleksi.

---

## 4. Rumusan Masalah

1. Bagaimana membangun pipeline klasifikasi multi-label cacat teknis foto yang terverifikasi secara akademik dengan akurasi >85% pada held-out real test set?
2. Bagaimana menjalankan inferensi AI sepenuhnya lokal di browser tanpa ketergantungan pada server?
3. Bagaimana mengintegrasikan 24 fitur computer vision terukur dengan penjelasan berbahasa Indonesia yang dapat dipahami fotografer?
4. Bagaimana memastikan keputusan fotografer selalu mengesampingkan rekomendasi AI?

---

## 5. Tujuan

1. Mengaudit, memahami, dan mengembangkan aplikasi Picksel berbasis repositori yang ada.
2. Mereproduksi dan mendokumentasikan pipeline pelatihan ML menggunakan Google Colab.
3. Memverifikasi bahwa metrik evaluasi (akurasi, Macro-F1, per-class F1) dihitung dari data nyata tanpa kebocoran.
4. Menghasilkan aplikasi web yang berfungsi dan dapat diakses publik melalui Vercel.
5. Mendokumentasikan seluruh proses secara jujur untuk keperluan akademik.

---

## 6. Solusi yang Diusulkan

Picksel menggunakan **arsitektur dual-engine local-first**:

- **Browser Engine (Vercel/Produksi):** TypeScript + Canvas API mengekstrak 24 fitur CV, lalu menjalankan bobot Logistic Regression (JSON) + MediaPipe Face Landmarker di browser. Tidak ada foto yang dikirim keluar.
- **Python Backend (Opsional/Lokal):** FastAPI + SQLite + HistGradientBoosting via joblib untuk penggunaan lokal dengan dukungan HEIC/RAW penuh.

---

## 7. Arsitektur Sistem

```
Fotografer (Browser) → Next.js 15 Frontend
    ↓ File System Access API (zero-copy)
    ↓ Browser CV Engine (cvAnalyzer.ts)
    ↓ MediaPipe Face Landmarker (WASM)
    ↓ Logistic Regression (trainedModelWeights.json)
    ↓ IndexedDB (metadata + thumbnail)
    ↓ Exporter (ZIP + XMP + CSV)
```

**Komponen utama:**

| Komponen | Teknologi | Peran |
|---|---|---|
| Frontend | Next.js 15, TypeScript, Tailwind CSS | UI culling workspace |
| Browser CV | Canvas API, TypeScript | Ekstraksi 24 fitur CV |
| Face/Blink | MediaPipe Face Landmarker (WASM) | Deteksi mata tertutup |
| Scoring | Logistic Regression (JSON) | Inferensi browser |
| Storage | IndexedDB | Metadata + thumbnail lokal |
| Backend (opsional) | FastAPI, SQLite, scikit-learn | Inferensi Python lokal |

---

## 8. Metodologi AI

### 8.1 Jenis Masalah
Klasifikasi multi-label biner: 5 tugas klasifikasi biner independen menggunakan pendekatan One-vs-Rest.

### 8.2 Pipeline
`Unduh Dataset → Ambil Sampel → Split Anti-Leakage → Ekstrak Fitur → Latih 5 Model → Evaluasi → Ekspor`

### 8.3 Fitur CV (24 Fitur)
*(Lihat Bagian 9 untuk detail fitur dan sumbernya)*

### 8.4 Model yang Dibandingkan
1. Rule-Based Baseline (interpretable heuristic — pembanding tanpa learning)
2. Logistic Regression (linier; bobot diekspor untuk inferensi di browser)
3. Random Forest (interaksi non-linier, tahan outlier)
4. HistGradientBoosting (gradient boosting data tabular)
5. SVM kernel RBF (boundary non-linier halus)
6. **EnsembleMultiLabel** ← **Model terbaik (96,67% akurasi)** — soft-voting dari model 2–5

### 8.5 Dasar Penetapan Label (Data-Driven, Bukan Opini)
Setiap label pelatihan diturunkan dari indikator terukur KonIQ-10k berbasis **kuantil populasi 10.073 foto** (reproducible, `seed=42`):

| Label | Aturan Derivasi | Fitur Kunci Model |
|---|---|---|
| `blur` | indikator `sharpness` ≤ persentil 12 populasi | Varian Laplacian subjek, Tenengrad, rasio FFT |
| `off_center` | geometrik: `subject_offset_center ≥ 0,27` | koordinat subjek, deteksi wajah |
| `poor_quality` | `MOS` penilai manusia ≤ persentil 12, atau `quality_factor` ≤ persentil 60 | noise Immerkaer, blockiness JPEG, entropi histogram |
| `overexposed` | `brightness` ≥ persentil 92 populasi | % piksel >250, luminansi rata-rata, p95 |
| `underexposed` | `brightness` ≤ persentil 10 populasi | % piksel <40, luminansi rata-rata, p05 |

Foto tanpa satu pun label aktif otomatis diklasifikasikan **Bagus**. Saat inferensi, keputusan ditampilkan beserta **penjelasan berbahasa Indonesia** yang menyebut nilai fitur persis foto tersebut, dan fotografer dapat menimpa keputusan AI kapan pun.

---

## 9. Dataset

**KonIQ-10k** (Konstanz Image Quality 10k Database)

**Sumber dataset:**
- Repositori resmi: [DaRUS — Universitas Stuttgart](https://darus.uni-stuttgart.de/dataset.xhtml?persistentId=doi:10.18419/DARUS-2435) (DOI: `10.18419/DARUS-2435`)
- Publikasi: [IEEE TIP 2020 — DOI 10.1109/TIP.2020.2967829](https://doi.org/10.1109/TIP.2020.2967829)
- Sample metadata 2.000 foto yang digunakan: [`ml/data/labels.csv`](../../ml/data/labels.csv) (kolom: filepath, blur, off_center, poor_quality, overexposed, underexposed, MOS, sharpness, brightness, deep_feature cluster)

| Properti | Nilai |
|---|---|
| Sumber | DaRUS Universitas Stuttgart |
| DOI | `10.18419/DARUS-2435` |
| Lisensi | CC-BY 4.0 |
| Populasi | 10.073 foto nyata |
| Sampel digunakan | 2.000 foto (seed=42, Google Colab) |
| Metode sampling | Stratified per klaster semantik `deep_feature` VGG-16 (GroupShuffleSplit) |
| Human ratings | ~214.620 penilaian (rata-rata 107,3 per foto) |
| Resolusi | 1024×768 piksel |

**Referensi:** Hosu, V., Lin, H., Szirányi, T., & Saupe, D. (2020). KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment. *IEEE Transactions on Image Processing*, 29, 4041–4056. DOI: `10.1109/TIP.2020.2967829`

---

## 10. Proses Pelatihan

1. **Unduh metadata KonIQ-10k** dari DaRUS (dua file `.tab`, checksum SHA-256 terverifikasi)
2. **Ambil 2.000 foto** terstratifikasi via Google Colab (`ml/notebooks/picksel_training_ai.ipynb`)
3. **Split anti-leakage** (GroupShuffleSplit by `deep_feature` cluster): train=1.266, val=368, test=366 (zero cluster overlap)
4. **Latih 5 algoritma** (LR, RF, HistGB, SVM, Baseline) + **EnsembleMultiLabel** (soft-voting) dengan optimasi threshold per label pada validation set
5. **Ekspor model terbaik** (EnsembleMultiLabel) sebagai `best_model.joblib` dan LR weights sebagai `browser_model_weights.json`

---

## 11. Evaluasi Model

*(Semua metrik dari held-out real test set n=366, belum pernah dilihat saat training)*

| Model | Test Acc | Macro-F1 | Exact Match | Test Set |
|---|---|---|---|---|
| **EnsembleMultiLabel (Colab)** | **96,67%** | **92,77%** | **84,97%** | **n=366** |
| HistGradientBoosting | 95,10% | 90,36% | 76,53% | n=294 |
| Random Forest | 94,69% | 89,39% | 75,85% | n=294 |
| Logistic Regression | 92,79% | 86,62% | 69,73% | n=294 |
| SVM (RBF) | 92,59% | 84,72% | 71,43% | n=294 |
| Rule Baseline | 89,52% | 70,61% | 60,54% | n=294 |

*Ensemble dilatih via Google Colab (n=366 test). Model individual dijalankan pada lokal training run (n=294 test). Detail: [`ml/reports/model_comparison.csv`](../../ml/reports/model_comparison.csv) dan [`ml/models/evaluation_report.json`](../../ml/models/evaluation_report.json).*

---

## 12. Hasil Eksperimen

**Per-class F1 (EnsembleMultiLabel, n=366):**

**Per-class F1 (EnsembleMultiLabel, n=366):**

| Kelas | Precision | Recall | F1 |
|---|---|---|---|
| blur | 91,40% | 98,84% | **94,97%** |
| off_center | 100,00% | 100,00% | **100,00%** |
| poor_quality | 70,97% | 76,74% | **73,74%** |
| overexposed | 97,83% | 93,75% | **95,74%** |
| underexposed | 100,00% | 98,84% | **99,42%** |

**Grafik Hasil Evaluasi:**

| Perbandingan Model | F1-Score per Kelas |
|:---:|:---:|
| ![](../assets/model_comparison_accuracy.png) | ![](../assets/per_class_f1_ensemble.png) |

| Distribusi Data Training & Label (2.000 foto KonIQ-10k) |
|:---:|
| ![](../assets/dataset_split_and_labels.png) |

**Kelemahan yang diakui:** Kelas `poor_quality` memiliki F1 terendah (73,74%) karena kualitas estetik pada KonIQ-10k bersifat subjektif dan tidak sepenuhnya dapat direpresentasikan oleh 24 fitur fisik terukur saja.

---

## 13. Implementasi

Aplikasi diimplementasikan sebagai single-page web application dengan Next.js 15. Inferensi berjalan di browser menggunakan Canvas API + JSON weights (<0,05 ms/foto untuk re-scoring). MediaPipe Face Landmarker berjalan via WASM/WebGL untuk deteksi wajah dan mata tertutup.

---

## 14. Pertimbangan Etika

1. **Privasi absolut:** Tidak ada foto yang dikirim ke server eksternal — semua pemrosesan terjadi lokal.
2. **Fotografer selalu menang:** Setiap keputusan AI dapat di-override oleh fotografer.
3. **Transparansi:** Setiap prediksi disertai penjelasan berbahasa Indonesia berdasarkan nilai fitur terukur.
4. **Bias yang diakui:** Gap akurasi 6% antara foto gelap dan normal (pencahayaan rendah lebih sulit). Preset *Event & Low-Light* tersedia untuk mengkompensasi.
5. **Tidak menghapus foto asli:** Status "Tolak" hanya berupa flag; file asli tidak pernah dihapus.
6. **Atribusi:** Kode dasar berasal dari `zee-312/Picksel` dan diakui secara eksplisit.

---

## 15. Keterbatasan

1. Format HEIC tidak didukung di browser engine (membutuhkan mode FastAPI).
2. Model dilatih pada foto umum (KonIQ-10k); performa mungkin berbeda pada genre spesifik (makro, astrofotografi).
3. `poor_quality` F1 = 73,74% — masih ada ruang perbaikan karena kualitas estetik bersifat subjektif.
4. Tanpa dataset RAW fotografer nyata, model belum divalidasi pada format RAW.

---

## 16. Diskusi

Target akurasi >95% **tercapai** dengan EnsembleMultiLabel pada 2.000 foto KonIQ-10k: **96,67% Overall Accuracy** dan **92,77% Macro-F1** pada held-out test set (n=366). Peningkatan Macro-F1 sebesar +22,16 poin dibanding baseline aturan manual. Satu-satunya area perbaikan tersisa adalah kelas `poor_quality` (F1=73,74%) yang bersifat subjektif secara semantik.

---

## 17. Kesimpulan

Picksel berhasil mendemonstrasikan pipeline AI photo culling yang:
- Terverifikasi secara akademik (dataset publik, checksum, seed tetap, anti-leakage split)
- Berjalan sepenuhnya lokal tanpa risiko privasi
- Mencapai 96,67% akurasi dan 92,77% Macro-F1 pada held-out test set (n=366)
- Memberikan transparansi melalui penjelasan per-fitur dalam bahasa Indonesia
- Mempertahankan kendali penuh fotografer atas setiap keputusan

---

## 18. Pengembangan Ke Depan

1. Meningkatkan F1 `poor_quality` dengan fitur deep learning (MobileNetV2 transfer learning)
2. Dukungan HEIC native di browser
3. Dataset dengan lebih banyak genre fotografi (wedding, sports, astro)
4. Integrasi langsung dengan Adobe Lightroom catalog

---

## 19. Referensi

1. Hosu, V., Lin, H., Szirányi, T., & Saupe, D. (2020). KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment. *IEEE Transactions on Image Processing*, 29, 4041–4056. DOI: `10.1109/TIP.2020.2967829`

2. Ke, J., Wang, Q., Liu, Y., Milanfar, P., & Yang, F. (2021). MUSIQ: Multi-Scale Image Quality Transformer. *Proceedings of the IEEE/CVF International Conference on Computer Vision (ICCV)*, 5148–5157.

3. Friedman, J. H. (2001). Greedy function approximation: A gradient boosting machine. *Annals of Statistics*, 29(5), 1189–1232.

4. Lugaresi, C., Tang, J., Nash, H., McClanahan, C., Uboweja, E., Hays, M., ... & Grundmann, M. (2019). MediaPipe: A framework for building perception pipelines. *arXiv preprint arXiv:1906.08172*.

5. Lin, T. Y., Maire, M., Belongie, S., Hays, J., Perona, P., Ramanan, D., ... & Zitnick, C. L. (2014). Microsoft COCO: Common objects in context. *European Conference on Computer Vision (ECCV)*, 740–755.

6. Immerkaer, J. (1996). Fast noise variance estimation. *Computer Vision and Image Understanding*, 64(2), 300–302.
