# PRESENTATION SCRIPT
## PICKSEL — AI-Assisted Photo Culling Web Application

**Durasi target:** 7–10 menit
**Jumlah slide:** 15
**Bahasa:** Indonesia
**Repositori:** https://github.com/joaqinaldeaa/picksel-ai-photo-culling
**Aplikasi live:** https://picksel-tau.vercel.app/
**Notebook Colab:** https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing

---

## Slide 1 — Judul

**Judul:** Picksel — Aplikasi Web Photo Culling Berbantuan Kecerdasan Artifisial

**Konten:**
- Nama project: Picksel AI Photo Culling
- Logo Picksel (Optical Aperture-Pixel)
- Nama anggota tim dan NIM
- Mata kuliah, nama dosen, tahun

**Visual:** Logo Picksel pada latar gelap; tagline "Faster Culling. Full Control."

**Script pembuka:**
> "Selamat pagi/siang, Pak/Bu. Perkenalkan, tim kami akan mempresentasikan project Picksel — sebuah aplikasi web yang memanfaatkan kecerdasan artifisial untuk membantu fotografer menyaring ribuan foto hasil pemotretan secara otomatis, cepat, dan privat."

---

## Slide 2 — Latar Belakang Masalah

**Judul:** Masalah yang Dihadapi Fotografer

**Konten (poin singkat):**
- 1.500–2.000+ foto per sesi pernikahan atau acara
- Seleksi manual memakan 2–4 jam per proyek
- Pekerjaan repetitif → *decision fatigue* → kualitas penilaian menurun
- Software komersial: berbayar mahal, mengirim foto ke cloud

**Visual:** Infografis dua sisi — kiri: tumpukan foto banyak & jam menunjuk lama; kanan: fotografer kelelahan di depan layar

**Script:**
> "Seorang fotografer profesional dalam satu acara pernikahan bisa menghasilkan 1.500 sampai 2.000 foto atau lebih. Sebelum masuk tahap editing, seluruh foto ini harus disaring satu per satu — mana yang tajam, mana yang terlalu terang, mana yang subjeknya tidak di posisi bagus. Proses ini disebut *photo culling*, dan rata-rata menghabiskan dua hingga empat jam per proyek. Setelah ratusan foto, konsentrasi fotografer turun dan konsistensi penilaian ikut menurun. Ini yang kami sebut *decision fatigue*. Adapun software culling komersial yang ada umumnya berlangganan mahal dan sebagian memproses foto di server cloud, yang menimbulkan kekhawatiran privasi untuk foto klien."

---

## Slide 3 — Tujuan Project

**Judul:** Tujuan Pengembangan Picksel

**Konten:**
- Otomasi penilaian teknis kualitas foto (blur, eksposur, komposisi)
- Memangkas waktu culling dari jam menjadi menit
- Menjaga privasi: foto tidak pernah dikirim ke server eksternal
- Model AI dapat diaudit dan direproduksi

**Visual:** Tiga ikon besar: ⚡ Cepat — 🔒 Privat — 🎛️ Terkendali

**Script:**
> "Tujuan Picksel adalah mengambil alih penilaian teknis yang repetitif dari fotografer — deteksi blur, eksposur tidak tepat, dan komposisi off-center — menggunakan machine learning yang dilatih dari data nyata. Prosesnya terjadi sepenuhnya di perangkat pengguna, sehingga foto klien tidak pernah meninggalkan komputer fotografer. Dan penting: seluruh kode, dataset, serta notebook pelatihan kami buka publik sehingga siapa pun dapat memverifikasi angka yang kami klaim."

---

## Slide 4 — Solusi: Pengenalan Picksel

**Judul:** Solusi: Picksel AI Photo Culling

**Konten:**
- Aplikasi web, tidak perlu instalasi
- Dua mode engine: Browser (default) dan Backend lokal FastAPI
- 5 label kualitas: Blur / Off-Center / Poor Quality / Overexposed / Underexposed
- Override penuh oleh fotografer — AI hanya memberikan rekomendasi

**Visual:** Screenshot halaman beranda Picksel (https://picksel-tau.vercel.app/)

**Script:**
> "Picksel berjalan langsung di browser. Fotografer membuka situs, membuat sesi, mengunggah foto, dan sistem menganalisis setiap foto menggunakan computer vision. Setiap foto mendapat penilaian: apakah blur, apakah eksposurnya bermasalah, atau apakah subjek terlalu jauh dari pusat. Hasilnya adalah rekomendasi — tapi keputusan akhir selalu di tangan fotografer. Jika AI salah, fotografer bisa override dengan satu klik."

---

## Slide 5 — Arsitektur Sistem

**Judul:** Arsitektur Sistem

**Konten (diagram):**
```
Browser (Vercel)          Backend Lokal (Opsional)
┌──────────────┐          ┌──────────────────────┐
│ Next.js 15   │◄────────►│ FastAPI + SQLite WAL  │
│ Engine CV TS │          │ best_model.joblib     │
│ IndexedDB    │          │ localhost:8000        │
└──────────────┘          └──────────────────────┘
     ↑
     │  tidak pernah upload foto ke luar
     ▼
  Perangkat Fotografer
```

**Konten:**
- Frontend: Next.js 15, TypeScript, Tailwind CSS → Vercel
- Backend: FastAPI (Python, lokal only — TIDAK di-cloud)
- Storage: IndexedDB (browser) / SQLite WAL (lokal)
- Model browser: LR weights JSON
- Model backend: EnsembleMultiLabel joblib

**Script:**
> "Arsitekturnya terdiri dari dua lapisan. Lapisan pertama adalah frontend Next.js yang di-deploy di Vercel — ini yang dapat diakses publik di picksel-tau.vercel.app. Di dalam browser, ada engine CV TypeScript yang menjalankan model Logistic Regression langsung di browser. Lapisan kedua adalah backend FastAPI yang berjalan lokal di komputer pengguna — ia menggunakan model ensemble yang lebih canggih tapi tidak di-host ke server mana pun. Penting untuk kami tegaskan: backend FastAPI ini TIDAK berjalan di cloud, ia lokal. Foto klien tidak pernah keluar dari komputer fotografer."

---

## Slide 6 — Algoritma AI: Fitur & Label

**Judul:** Algoritma AI: 24 Fitur Computer Vision

**Konten:**

| Kelompok | Contoh Fitur |
|---|---|
| Ketajaman (5) | Variansi Laplacian, Gradien Tenengrad, Energi FFT |
| Eksposur (9) | Mean luminansi, clipping highlight/shadow, persentil |
| Komposisi (6) | Offset subjek dari pusat, cakupan wajah (MediaPipe) |
| Kualitas (4) | Noise (Immerkaer 1996), blok artefak JPEG |

**5 Label Output:** blur · off_center · poor_quality · overexposed · underexposed

**Visual:** Diagram alir sederhana: foto → 24 fitur → model → 5 label

**Script:**
> "Untuk setiap foto, sistem menghitung 24 fitur visual yang dapat diukur secara matematis. Ketajaman diukur menggunakan variansi Laplacian — makin rendah nilainya, makin blur. Eksposur diukur dari statistik luminansi dan rasio piksel yang ter-clipping. Komposisi dinilai dari posisi subjek terhadap pusat bingkai, yang dideteksi menggunakan MediaPipe Face Landmarker. Noise diestimasi dengan metode Immerkaer 1996. Semua angka ini masuk ke model machine learning, yang menghasilkan probabilitas untuk lima label: blur, off-center, poor quality, overexposed, dan underexposed."

---

## Slide 7 — Dataset dan Proses Training

**Judul:** Dataset: KonIQ-10k

**Konten:**
- **Sumber:** KonIQ-10k, University of Konstanz (Hosu et al., IEEE TIP 2020)
- **DOI paper:** 10.1109/TIP.2020.2967829 | **DOI data:** 10.18419/DARUS-2435
- **Lisensi:** CC-BY 4.0
- **10.073 foto nyata** dengan >1,2 juta penilaian kualitas dari 1.459 penilai
- 5 label diturunkan dari **kuantil populasi penuh** (transparan, reproducible)
- Split anti-leakage GroupShuffleSplit berbasis klaster semantik `deep_feature` (seed 42)

**Visual:** Tabel split: Train 6.344 / Val 1.743 / Test 1.986

**Script:**
> "Kami melatih model menggunakan dataset KonIQ-10k dari University of Konstanz — 10.073 foto nyata dengan lebih dari 1,2 juta penilaian kualitas manusia dari hampir 1.500 penilai. Dataset ini memiliki lisensi CC-BY 4.0 dan tersedia publik di repositori DaRUS. Kami menggunakan SELURUH populasi dataset, bukan sampel. Lima label kualitas kami turunkan dari kuantil populasi penuh, bukan label subjektif buatan sendiri. Pembagian data menggunakan GroupShuffleSplit berbasis klaster semantik gambar — ini memastikan foto yang mirip tidak terbagi antara data latih dan data uji, mencegah kebocoran informasi."

---

## Slide 8 — Model Machine Learning

**Judul:** Model: EnsembleMultiLabel Soft-Voting

**Konten:**

5 kandidat model dilatih dan dibandingkan:
- Logistic Regression
- Random Forest
- HistGradientBoosting
- SVM RBF
- **EnsembleMultiLabel** ← *terpilih* (soft-voting rata-rata probabilitas ke-4 model)

Threshold per-label dituning pada validation set untuk memaksimalkan F1.

**Script:**
> "Kami melatih dan membandingkan lima algoritma. Masing-masing menggunakan pendekatan One-vs-Rest untuk klasifikasi multi-label — artinya setiap label diputuskan secara independen. Model terbaik adalah EnsembleMultiLabel: gabungan soft-voting dari Logistic Regression, Random Forest, HistGradientBoosting, dan SVM. Soft-voting berarti probabilitas dari empat model dirata-rata, bukan voting mayoritas. Ini menghasilkan prediksi yang lebih stabil dan lebih tahan terhadap ketidakpastian satu model."

---

## Slide 9 — Hasil Evaluasi

**Judul:** Hasil Evaluasi (Himpunan Uji Terpisah, n = 1.986 foto)

**Konten — tabel utama:**

| Metrik | Nilai |
|---|---|
| **Overall Accuracy** | **96,98%** |
| **Macro-F1** | **89,60%** |
| **Exact-Match Accuracy** | **85,65%** |

**F1 per label:**

| Label | F1 |
|---|---|
| `underexposed` | 99,30% |
| `off_center` | 98,85% |
| `overexposed` | 95,57% |
| `blur` | 93,44% |
| `poor_quality` | **60,85%** ← kelemahan jujur |

**Script:**
> "Pada himpunan uji 1.986 foto yang tidak pernah dilihat model saat training, ensemble mencapai akurasi 96,98%, Macro-F1 89,60%, dan exact-match 85,65%. Per label, performa paling tinggi ada di underexposed dan off_center karena aturan geometris dan fotonya sangat jelas. Yang menjadi kelemahan jujur kami adalah label poor_quality dengan F1 60,85%. Ini karena skor kualitas KonIQ-10k bersifat perseptual-estetik yang tidak sepenuhnya dapat ditangkap oleh 24 fitur teknis. Kami tidak menyembunyikan angka ini — justru kami mencantumkannya dengan jelas di laporan dan halaman ethics aplikasi."

---

## Slide 10 — Alur Kerja Website

**Judul:** Cara Kerja Picksel: Alur Pengguna

**Konten — flowchart ringkas:**

```
Buka Website → Mulai Sesi → Atur Preset → Upload Foto
     ↓
Analisis AI: 24 fitur → Label → Skor
     ↓
Tampil Rekomendasi: Simpan / Periksa / Eliminasi
     ↓
Review & Override → Export: XMP / CSV / ZIP
```

Tambahan: Burst grouping (dHash + EXIF) → pilih frame terbaik otomatis

**Visual:** Screenshot tab Upload dan tab Review workspace

**Script:**
> "Alurnya linier dan sederhana. Fotografer membuat sesi, mengatur preset jenis pemotretan — misalnya Wedding atau Event Low-Light — lalu mengunggah koleksi foto. Sistem memproses setiap foto: membaca metadata EXIF, mengelompokkan foto burst yang mirip berdasarkan perceptual hash, menghitung 24 fitur, dan menjalankan model. Hasilnya ditampilkan sebagai galeri berkategori. Fotografer bisa menelusuri, melihat alasan tiap rekomendasi, membalik keputusan yang tidak setuju, dan mengekspor hasil. Seluruh proses dari 500 foto bisa selesai dalam hitungan menit."

---

## Slide 11 — Demonstrasi Fitur Utama

**Judul:** Demo Fitur: Ruang Kerja Picksel

**Konten (daftar fitur yang akan didemo langsung):**
1. Zero-Copy Folder Import (Chrome)
2. Preset pemotretan + tingkat keketatan
3. Contact sheet dengan kategori dan bendera
4. Override keputusan AI
5. Ekspor XMP sidecar

**Visual:** Live demo atau screenshot berurutan

**Script:**
> "Sekarang kami akan menunjukkan aplikasinya secara langsung. Silakan buka https://picksel-tau.vercel.app/ di browser. [Demo langsung: buat sesi, pilih preset Wedding, upload demo shoot, tunggu analisis, tunjukkan contact sheet, klik satu foto untuk lihat penjelasan fitur, override satu foto, klik Export.] Ini bukan mockup — ini aplikasi yang benar-benar berjalan di browser Anda, tanpa instalasi apa pun."

---

## Slide 12 — Pengujian dan Evaluasi

**Judul:** Pengujian Sistem

**Konten:**

| Aspek | Metode | Hasil |
|---|---|---|
| API Backend | pytest (test_api.py) | Semua test pass |
| Latensi analisis | Benchmark 500 foto | < 2 ms/foto (CPU) |
| Frontend | TypeScript check + Next.js build | Sukses |
| Deployment | Vercel production | READY, picksel-tau.vercel.app |
| Link dokumentasi | Python link validator | 0 broken links |

**Visual:** Terminal output pytest atau tabel ringkasan

**Script:**
> "Pengujian mencakup beberapa lapis. Backend diuji dengan pytest — semua endpoint lolos. Latensi analisis diukur pada benchmark 500 foto dan berada di bawah 2 milidetik per foto pada CPU biasa. Frontend melewati pemeriksaan tipe TypeScript dan build produksi Next.js tanpa error. Deployment di Vercel dikonfirmasi READY. Dan seluruh link dokumentasi markdown telah divalidasi — tidak ada yang putus."

---

## Slide 13 — Keterbatasan dan Pengembangan Lanjutan

**Judul:** Keterbatasan Jujur & Pengembangan Masa Depan

**Konten — Keterbatasan (sudah ada):**
- `poor_quality` F1 60,85% — kelas tersulit karena bersifat perseptual-estetik
- `off_center` menggunakan aturan geometrik tetap — komposisi artistik bisa terflag
- Evaluasi pada satu dataset (KonIQ-10k) — generalisasi lintas jenis kamera belum diuji
- Model browser = LR saja (lebih ringan, tapi bukan ensemble terbaik)

**Konten — Pengembangan yang direncanakan (belum diimplementasi):**
- Port ensemble penuh ke WebAssembly untuk mode browser
- Dukungan format RAW (DNG, CR3, NEF) di mode browser
- Dataset pelatihan tambahan untuk memperkuat label estetika
- Integrasi ekspor langsung ke Lightroom/Capture One

**Script:**
> "Kami tidak menyembunyikan kelemahan. Label poor_quality adalah yang paling lemah karena estetika foto bersifat subjektif dan tidak sepenuhnya bisa ditangkap oleh fitur teknis. Aturan off_center menggunakan jarak geometrik tetap, yang bisa salah untuk komposisi artistik — karenanya kami menyediakan preset 'Bebas' untuk mematikan pengecekan ini. Ke depannya, kami berencana memperkuat model browser dengan porting ensemble ke WebAssembly dan menambah dukungan format RAW."

---

## Slide 14 — Kesimpulan

**Judul:** Kesimpulan

**Konten:**
- Picksel berhasil mengimplementasikan ML photo culling multi-label dari data nyata
- Akurasi 96,98% pada 1.986 foto uji terpisah
- Privasi terjaga: 100% analisis di perangkat
- Open source, reproducible, dapat diaudit
- Menjawab kebutuhan nyata fotografer

**Visual:** Screenshot aplikasi live + QR code ke https://picksel-tau.vercel.app/

**Script:**
> "Picksel membuktikan bahwa aplikasi AI photo culling yang akurat, transparan, dan menghormati privasi adalah mungkin dibangun di atas web stack modern dengan model yang dilatih dari dataset akademik publik. Akurasi 96,98% pada himpunan uji independen, seluruh kode tersedia di GitHub, dan notebook pelatihan dapat dijalankan ulang siapa pun di Google Colab. Fotografer mendapatkan alat yang memotong waktu culling dari jam menjadi menit, tanpa menyerahkan privasi foto klien ke server eksternal."

---

## Slide 15 — Q&A

**Judul:** Terima Kasih — Sesi Tanya Jawab

**Konten:**
- 🌐 https://picksel-tau.vercel.app/
- 📂 github.com/joaqinaldeaa/picksel-ai-photo-culling
- 🧪 Colab Notebook (klik untuk melatih ulang)
- Nama tim dan kontak

**Script:**
> "Terima kasih atas perhatiannya. Kami mempersilakan Bapak/Ibu untuk mencoba aplikasinya langsung di picksel-tau.vercel.app, atau membuka repositori GitHub kami. Kami siap menjawab pertanyaan."

---

## Panduan Antisipasi Pertanyaan Dosen

**Q: Apa permasalahan yang diselesaikan Picksel?**
Fotografer menghabiskan berjam-jam menyaring ribuan foto secara manual, mengalami kelelahan keputusan, dan risiko privasi jika memakai cloud. Picksel mengotomasi penilaian teknis lokal di browser.

**Q: Mengapa memilih KonIQ-10k?**
Dataset ini memiliki 10.073 foto nyata dengan >1,2 juta penilaian kualitas dari hampir 1.500 penilai manusia, berlisensi CC-BY 4.0, dan memiliki metadata terukur (MOS, sharpness, brightness) yang memungkinkan derivasi label secara deterministik dari kuantil populasi penuh — bukan label subjektif.

**Q: Bagaimana label diturunkan?**
Dari kuantil populasi penuh. Contoh: `blur` = sharpness ≤ persentil-12 AND MOS ≤ 3,35. Semua aturan terdokumentasi di `docs/DATASET_AND_TRAINING_REPORT.md`.

**Q: Apa perbedaan mode Browser dan FastAPI?**
Browser: LR weights JSON, berjalan di peramban, tidak perlu instalasi. FastAPI: ensemble 4 model joblib, berjalan lokal, lebih akurat tapi perlu Python.

**Q: Kenapa backend tidak di-deploy?**
Karena analisis membutuhkan akses file foto yang ada di komputer fotografer. Men-deploy backend ke cloud berarti foto klien dikirim ke server eksternal — ini bertentangan dengan value privasi Picksel.

**Q: Macro-F1 turun dari 92,77% (2k) ke 89,60% (10k) — apa artinya?**
Bukan karena model memburuk. Pada run 2k, test set off_center hanya berisi 7 foto, menghasilkan F1 100% yang tidak reliabel secara statistik. Pada run 10k dengan 1.986 foto uji (5,4× lebih banyak), estimasi metrik jauh lebih stabil. Akurasi dan exact-match justru naik.

**Q: Bagaimana cara menjalankan ulang training?**
Buka https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing → Runtime → Run all. Semua kode, dependensi, dan langkah pemuatan dataset ada di notebook.

**Q: Apa kelebihan dan keterbatasan utama?**
Kelebihan: privasi total, 24 fitur CV terukur, model dilatih dari data nyata, reproducible. Keterbatasan: poor_quality F1 60,85%, hanya evaluasi pada KonIQ-10k, model browser adalah LR (bukan ensemble penuh).

**Q: Bagaimana integrasi model AI ke website?**
Bobot LR diserialisasi ke JSON dan dimuat `frontend/src/lib/engine/scoring.ts`. Fungsi `scorePhoto()` menghitung fitur 24 dimensi, lalu matrix multiply dengan bobot → sigmoid → 5 probabilitas → dibandingkan threshold.
