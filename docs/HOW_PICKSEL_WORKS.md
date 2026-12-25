# HOW PICKSEL AI PHOTO CULLING WORKS

Dokumen ini menjelaskan cara kerja aplikasi Picksel dari awal hingga akhir, dalam dua versi: penjelasan sederhana untuk audiens tanpa latar belakang AI, dan penjelasan teknis untuk menjawab pertanyaan mendalam. Diagram alur menyeluruh disertakan dalam Mermaid.

- Aplikasi live: https://picksel-tau.vercel.app/
- Repositori: https://github.com/joaqinaldeaa/picksel-ai-photo-culling
- Notebook pelatihan AI: https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing

---

## Flowchart Keseluruhan Proses

```mermaid
flowchart TD
    A[Pengguna membuka website] --> B[Mulai sesi culling baru]
    B --> C[Atur preset pemotretan, mode, keketatan]
    C --> D[Unggah foto: tombol / drag-drop / Zero-Copy folder]
    D --> E{Validasi file}
    E -- tidak valid --> E1[Tolak file, tampilkan alasan]
    E -- valid --> F[Baca metadata EXIF]
    F --> G[Ekstraksi thumbnail ringan]
    G --> H[Hitung dHash 64-bit + kelompokkan burst]
    H --> I[Ekstraksi 24 fitur visual per foto]
    I --> J[Deteksi subjek/wajah: MediaPipe Face Landmarker]
    J --> K{Engine analisis}
    K -- Mode Browser --> L1[Logistic Regression, bobot JSON, di dalam browser]
    K -- Mode Backend Lokal --> L2[Ensemble soft-voting, scikit-learn, FastAPI localhost]
    L1 --> M[Probabilitas 5 label vs ambang per-label]
    L2 --> M
    M --> N[Bendera: blur, off_center, poor_quality, overexposed, underexposed]
    N --> O[Skor kualitas + pilih frame terbaik per burst]
    O --> P[Tampilkan hasil: Simpan / Periksa / Eliminasi]
    P --> Q[Pengguna meninjau & override keputusan]
    Q --> R{Ekspor?}
    R -- ya --> S[Sidecar XMP / CSV / ZIP foto terpilih]
    R -- tidak --> T[Selesai; sesi tersimpan]
    S --> T
```

---

## VERSI 1 — Penjelasan Sederhana

Picksel membantu fotografer memilih foto terbaik dari ribuan hasil jepretan. Bayangkan seorang asisten yang sangat cepat dan konsisten: ia memeriksa setiap foto dan memberi catatan — foto ini blur, foto ini terlalu gelap, foto ini subjeknya tidak di tengah — lalu menyerahkan daftar rekomendasinya kepada fotografer untuk tetap menjadi penentu keputusan akhir.

1. **Pengguna membuka website.** Pengguna mengunjungi https://picksel-tau.vercel.app/ di browser. Tidak perlu memasang apa pun dan tidak perlu membuat akun.
2. **Pengguna mengunggah foto.** Dari halaman kerja, pengguna membuat sesi baru, memilih jenis pemotretan (misalnya wedding atau potret), lalu memasukkan koleksi foto: bisa lewat tombol pilih berkas, menyeret file ke area unggah, atau memilih seluruh folder foto secara langsung.
3. **Sistem menerima dan memvalidasi file.** Setiap file diperiksa format dan ukurannya. File yang bukan gambar yang didukung akan ditolak dengan pesan yang jelas, sisanya diproses.
4. **Sistem melakukan preprocessing gambar.** Foto disiapkan untuk dianalisis: dibuat versi kecil (thumbnail) agar penilaian cepat, dan dibaca tanggal serta pengaturan kamera yang tersimpan di dalam file foto (metadata).
5. **Sistem mengekstraksi fitur visual.** Untuk tiap foto, sistem mengukur hal-hal yang biasanya dinilai mata manusia: seberapa tajam fotonya, seberapa terang atau gelap pencahayaannya, di mana posisi subjek utamanya, dan seberapa bersih dari noise.
6. **Model AI melakukan prediksi.** "Otak" Picksel adalah model yang sebelumnya sudah dilatih memakai puluhan ribu penilaian kualitas foto dari manusia. Model membandingkan hasil pengukuran tiap foto dengan pola yang dipelajarinya.
7. **Sistem menghasilkan penilaian kualitas foto.** Tiap foto mendapat skor kualitas dan bendera masalah: blur, subjek tidak di tengah, kualitas buruk, terlalu terang, atau terlalu gelap.
8. **Hasil ditampilkan kepada pengguna.** Foto-foto muncul dalam tampilan lembar kontak yang dikelompokkan menjadi kategori Simpan, Periksa, dan Eliminasi. Foto-foto yang mirip (rangkaian burst) dikelompokkan bersama dan sistem sudah menandai satu frame terbaik dari tiap kelompok.
9. **Pengguna melakukan review.** Pengguna menelusuri hasil, membuka detail foto untuk melihat alasan penilaian, dan membandingkan foto berdampingan bila ragu.
10. **Pengguna menentukan foto yang dipertahankan atau dieliminasi.** Rekomendasi AI hanyalah usulan. Pengguna dapat mengubah status foto mana pun menjadi simpan atau eliminasi, satu per satu maupun sekaligus.
11. **Pengguna dapat mengekspor hasil.** Hasil seleksi dapat disimpan sebagai berkas pendamping XMP yang dapat dibaca Adobe Lightroom dan Capture One, sebagai tabel CSV, atau sebagai arsip ZIP berisi foto-foto terpilih.

Satu hal penting yang membedakan Picksel: foto pengguna tidak dikirim ke server mana pun saat dianalisis di mode browser. Pemeriksaan terjadi di komputer pengguna sendiri, sehingga privasi foto klien tetap terjaga.

---

## VERSI 2 — Penjelasan Teknis

### 2.1 Stack dan Topologi

Frontend Next.js 15 (App Router, TypeScript, Tailwind CSS) di-host di Vercel. Ruang kerja `/workspace` adalah SPA empat tab (upload → progres analisis → review → export) dengan dua mode engine analisis: **Browser** (default) dan **Backend lokal FastAPI** (`http://localhost:8000`, Python + scikit-learn + SQLite WAL). Backend FastAPI tidak di-deploy ke mana pun; mode ini hanya aktif bila pengguna menjalankan server lokal sendiri. Pada mode Browser, seluruh pipeline — ingest, ekstraksi fitur, inference, penyimpanan sesi — terjadi di peramban.

### 2.2 Ingest dan Validasi

Kanal unggah: `<input type="file" multiple>`, drag-and-drop, serta Zero-Copy Folder Import via `window.showDirectoryPicker()` (Chrome/Edge desktop) yang membaca `FileSystemFileHandle` secara streaming tanpa menduplikasi buffer. Validasi memeriksa MIME type dan ukuran; berkas gagal dikembalikan ke antrean error dengan alasan spesifik, bukan di-silent-fail.

### 2.3 Preprocessing dan Metadata

Setiap gambar didekode ke kanvas untuk ekstraksi fitur pada resolusi kerja tetap; thumbnail dirender untuk UI galeri. Metadata EXIF dibaca (khususnya `DateTimeOriginal`, model kamera, ISO) — stempel waktu dipakai untuk pengelompokan burst. `ml/image_io.py` mengimplementasikan pembungkus baca gambar pipeline pelatihan.

### 2.4 Pengelompokan Burst

Perceptual hash dHash 64-bit dihitung tiap foto; foto dengan hash Hamming-distance rendah DAN selisih waktu EXIF kecil digabung ke satu kelompok burst. Dari tiap kelompok, foto dengan skor kualitas tertinggi dipilih sebagai frame terbaik — meniru alur fotografer memilih satu foto per rangkaian.

### 2.5 Ekstraksi 24 Fitur Computer Vision

Fitur dihitung dari piksel gambar dan dikelompokkan:

| Kelompok | Fitur (ringkas) | Metode komputasi |
|---|---|---|
| Ketajaman (5) | variansi Laplacian, gradien Tenengrad, energi frekuensi tinggi FFT, turunan berulang, rasio tepi | Laplacian variance `σ² = Σ(L(x,y) − μL)²`; gradien Sobel `Σ(Sx² + Sy²)`; energi spektrum frekuensi tinggi |
| Eksposur (9) | mean luminansi, persentil (p5/p50/p95), clipping highlight, clipping shadow, histogram skew, dynamic range, kontras RMS, rasio piksel nyala, rasio piksel gelap | Konversi luma `Y = 0.299R + 0.587G + 0.114B`; clipping = rasio piksel di luar ambang 8/247 |
| Komposisi (6) | offset subjek-x/y terhadap pusat, jarak normalisasi, cakupan deteksi wajah/subjek, rasio aspek, posisi golden-ratio | Deteksi subjek via Haar cascade / MediaPipe Face Landmarker; offset dinormalisasi dimensi bingkai |
| Kualitas (4) | estimasi noise, blok artefak kompresi 8×8, saturasi rata-rata, kategori resolusi | Estimator noise Immerkaer (1996) — laplacian kernel `[[1,-2,1],[-2,4,-2],[1,-2,1]]`, `σ² = √(π/2)/(6(W−2)(H−2))·Σ|L|`; deteksi blok pada grid 8 piksel |

Daftar lengkap 24 fitur beserta definisi derivasi tersedia pada `docs/DATASET_AND_TRAINING_REPORT.md`.

### 2.6 Deteksi Subjek dan Wajah

MediaPipe Face Landmarker (model 478 landmark 3D, berjalan via WebAssembly/WebGPU di browser) dipakai untuk dua hal: posisi subjek untuk fitur komposisi `off_center`, dan deteksi mata tertutup (blink) untuk memflag potret wajah yang kurang bagus. Modul dilatih dari pipeline `ml/features.py` dan padanan TypeScript di `frontend/src/lib/engine/`.

### 2.7 Inference

- **Mode Browser:** bobot Logistic Regression hasil pelatihan diserialisasi ke `ml/models/browser_model_weights.json` (koefisien + intercept + skala fitur) dan dimuat `frontend/src/lib/engine/scoring.ts`. Skor linear `z = Σ(wᵢxᵢ) + b` → sigmoid → probabilitas per label.
- **Mode Backend lokal:** `best_model.joblib` (EnsembleMultiLabel: soft-voting rata-rata probabilitas Logistic Regression + Random Forest + HistGradientBoosting + SVM RBF) dimuat `backend/app/analyzer.py` melalui endpoint FastAPI.

Probabilitas tiap label dibandingkan dengan ambang per-label hasil tuning pada himpunan validasi: `blur 0.52, off_center 0.50, poor_quality 0.50, overexposed 0.52, underexposed 0.57`. Preset jenis pemotretan dan pengaturan keketatan (lenient/balanced/strict) menggeser ambang (±0,08), dan preset event low-light menaikkan toleransi blur menjadi 0,65.

### 2.8 Keputusan, Penyimpanan, dan Penyajian

Keluaran model: vektor lima bendera + skor kualitas agregat per foto. Kombusinya memetakan foto ke rekomendasi Simpan/Periksa/Eliminasi. Sesi, metadata, hasil analisis, dan keputusan override pengguna disimpan pada IndexedDB (browser) atau SQLite WAL (backend lokal) sehingga sesi bertahan antar muat ulang halaman. UI review menyajikan contact sheet terkategorikan, panel detail dengan penjelasan bendera, dan tampilan bandingkan.

### 2.9 Export

Ekspor menghasilkan: sidecar `.xmp` per foto terpilih (metadata rating/reject yang dibaca Lightroom dan Capture One), CSV rekap keputusan, atau ZIP foto terpilih. Semua non-destruktif: file asli tidak pernah diubah atau dihapus.

### 2.10 Pelatihan (ringkas)

Model dilatih di Google Colab pada dataset KonIQ-10k (10.073 foto, >1,2 juta penilaian manusia; DOI dataset 10.18419/DARUS-2435; DOI paper 10.1109/TIP.2020.2967829). Lima label diturunkan dari kuantil populasi penuh, split anti-leakage `GroupShuffleSplit` berbasis klaster `deep_feature` (seed 42) menghasilkan 6.344/1.743/1.986 foto latih/validasi/uji. Hasil uji: akurasi 96,98%, Macro-F1 89,60%, exact-match 85,65%. Rincian pada `docs/DATASET_AND_TRAINING_REPORT.md`.
