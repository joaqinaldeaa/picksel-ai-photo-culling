# PANDUAN PENGGUNA — PICKSEL
## Aplikasi AI-Assisted Photo Culling

**Versi:** 2.0  
**Bahasa:** Indonesia  
**URL Produksi:** https://picksel.vercel.app

---

## Persyaratan Sistem

### Mode Browser (Vercel — Disarankan)
- **Browser:** Google Chrome 90+ atau Microsoft Edge 90+ *(disarankan)*
- **Alternatif:** Firefox 90+, Safari 15.4+
- **RAM:** Minimum 4 GB (8 GB disarankan untuk koleksi >500 foto)
- **Penyimpanan:** Tidak diperlukan instalasi — berjalan langsung di browser

> **Catatan:** Fitur *Zero-Copy Folder Import* (`showDirectoryPicker`) hanya tersedia di Chrome/Edge versi desktop.

### Mode Python FastAPI (Lokal — Opsional)
- **Sistem Operasi:** Windows 10+, macOS 12+, Ubuntu 20.04+
- **Python:** 3.11 atau lebih baru
- **Node.js:** 20 atau lebih baru
- **RAM:** Minimum 8 GB
- **Penyimpanan:** ~2 GB untuk dependensi + foto yang diproses

---

## Instalasi (Mode FastAPI Lokal)

### 1. Unduh Repositori

```bash
git clone https://github.com/[REPO-ANDA]/Picksel.git
cd Picksel
```

### 2. Siapkan Lingkungan Python

```powershell
# Windows PowerShell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r ml/requirements.txt
pip install -r backend/requirements.txt
```

```bash
# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
pip install -r ml/requirements.txt
pip install -r backend/requirements.txt
```

### 3. Pasang Dependensi Frontend

```bash
cd frontend
npm install
cd ..
```

---

## Menjalankan Aplikasi Secara Lokal (Mode FastAPI)

Buka **dua terminal** di folder `Picksel/`:

### Terminal 1 — Backend FastAPI

```powershell
# Windows
.\.venv\Scripts\Activate.ps1
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

```bash
# macOS/Linux
source .venv/bin/activate
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Backend berjalan di `http://127.0.0.1:8000`. Periksa statusnya di `http://127.0.0.1:8000/health`.

### Terminal 2 — Frontend Next.js

```bash
cd frontend
npm run dev
```

Buka **`http://localhost:3000`** di browser Anda.

---

## Menjalankan Frontend — Mode Browser (Tanpa Backend)

Kunjungi langsung **https://picksel.vercel.app** — tidak perlu instalasi apa pun.

Atau jalankan lokal:
```bash
cd frontend
npm run build
npm run start
```

Buka **`http://localhost:3000`**.

---

## Pelatihan Google Colab

1. Buka notebook: `ml/notebooks/Picksel_Complete_Training.ipynb`
2. Unggah ke Google Colab (klik *File → Upload notebook*)
3. Aktifkan GPU (opsional): *Runtime → Change runtime type → T4 GPU*
4. Mount Google Drive (Section 3) untuk menyimpan hasil secara persisten
5. Jalankan semua sel secara berurutan (*Runtime → Run all*)
6. Unduh `ml/models/best_model.joblib` setelah training selesai
7. Salin `ml/models/browser_model_weights.json` ke `frontend/src/lib/engine/trainedModelWeights.json`

---

## Mengimpor Foto

### Metode 1 — Unggah File (Semua Browser)
1. Di halaman utama Picksel, klik zona **Unggah Foto** atau seret-dan-lepas file ke area tersebut
2. Pilih satu atau beberapa file foto (`.jpg`, `.jpeg`, `.png`, `.webp`)
3. Klik **Mulai Analisis**

### Metode 2 — Impor Folder (Chrome/Edge Desktop)
1. Klik **Buka Folder Lokal**
2. Pilih folder yang berisi foto Anda
3. Browser akan membaca semua foto yang didukung tanpa menduplikasi file ke penyimpanan browser
4. Klik **Mulai Analisis**

### Format yang Didukung

| Format | Mode Browser | Mode FastAPI |
|---|---|---|
| JPG / JPEG | ✅ | ✅ |
| PNG | ✅ | ✅ |
| WebP | ✅ | ✅ |
| HEIC | ❌ | ✅ |
| RAW (CR2/CR3/NEF/ARW/DNG/RAF) | ✅ (preview JPG embedded) | ✅ |

---

## Analisis AI

Setelah mengimpor foto, klik **Mulai Analisis**. Sistem akan:

1. Mengekstrak **24 fitur computer vision** per foto (tajam, eksposur, komposisi, kualitas)
2. Mendeteksi wajah dan mata tertutup via **MediaPipe Face Landmarker**
3. Menjalankan **klasifikasi multi-label** menggunakan model terlatih
4. Mengelompokkan foto burst/duplikat menggunakan **64-bit perceptual hash**
5. Memilih foto terbaik per grup (**AI Pick**)

Progres ditampilkan secara real-time dengan thumbnail foto yang baru dianalisis.

---

## Memahami Klasifikasi

| Kategori | Deskripsi | Faktor Utama |
|---|---|---|
| **Bagus** | Tidak ada cacat teknis terdeteksi | Semua fitur dalam batas normal |
| **Blur** | Ketajaman subjek rendah | Laplacian variance, Tenengrad |
| **Tidak Center** | Subjek tidak pada posisi yang baik | Offset dari pusat / Rule of Thirds |
| **Kualitas Buruk** | Noise tinggi atau resolusi rendah | Noise estimate, JPEG blockiness |
| **Overexposed** | Terlalu terang, highlight terpotong | % piksel clipped (>250), mean luminance |
| **Underexposed** | Terlalu gelap | % piksel gelap (<40), median luminance |

Setiap foto menampilkan:
- **Probabilitas** per kategori (0–100%)
- **Penjelasan berbahasa Indonesia** berdasarkan nilai terukur
- **Histogram luminansi** 64-bin
- **Informasi EXIF** (focal length, aperture, shutter speed, ISO)

---

## AI Pick

Picksel secara otomatis memilih foto terbaik dari setiap grup burst/duplikat berdasarkan:
1. Mata subjek terbuka (MediaPipe blink detection)
2. Ketajaman area mata (Laplacian variance 1:1 crop)
3. Skor kualitas komposit (ML score + sharpness + no defect)
4. Waktu EXIF (foto terbaru diprioritaskan jika skor sama)

Foto yang dipilih AI ditandai dengan lencana **AI Pick**. Anda dapat menggantinya dengan menekan **S** saat melihat grup dalam Survey Mode.

---

## Perbandingan Foto

Untuk membandingkan dua foto secara berdampingan:
1. Pilih dua foto (klik satu, lalu Shift+klik foto kedua)
2. Klik tombol **Bandingkan (2)**
3. Gunakan tampilan A/B untuk membandingkan detail, histogram, dan skor AI

---

## Override Manual

**Fotografer selalu memiliki keputusan akhir.** Anda dapat:

- Klik **Simpan** (atau tekan `K`) untuk menandai foto sebagai Disimpan
- Klik **Tolak** (atau tekan `R`) untuk menandai foto sebagai Ditolak
- Klik **Pindah Grup** di panel detail untuk mengubah klasifikasi AI
- Gunakan **slider sensitivitas** di Pengaturan untuk menyesuaikan ambang batas per kategori
- Klik **Analisis ulang** untuk menerapkan sensitivitas baru tanpa mengunggah ulang

---

## Ekspor

Setelah menyelesaikan seleksi, buka **Seleksi Akhir** dan klik:

- **Ekspor ZIP** — mengunduh foto asli yang disimpan + file `.xmp` per foto + `kept_photos.csv`
- **Ekspor XMP Lightroom** — mengunduh hanya file sidecar `.xmp` (ringan, cocok untuk Lightroom/Capture One)
- **Salin ke Folder** — menyalin foto yang disimpan langsung ke folder lokal pilihan Anda (Chrome/Edge)

Format XMP kompatibel dengan Adobe Lightroom Classic, Lightroom CC, dan Capture One.

---

## Pemecahan Masalah

### Analisis tidak dimulai
- Pastikan foto dalam format yang didukung (JPG/PNG/WebP/RAW)
- Periksa ukuran file — batas maksimum 120 MB per foto
- Coba refresh halaman

### Foto tampak blur padahal tajam
- Kurangi sensitivitas **Blur** di panel Pengaturan
- Gunakan mode **Bebas** untuk komposisi (menonaktifkan klasifikasi off-center)

### Backend FastAPI tidak terdeteksi
- Pastikan `uvicorn` berjalan di `http://127.0.0.1:8000`
- Periksa output terminal backend untuk pesan error
- Aplikasi akan otomatis menggunakan Mode Browser jika backend tidak tersedia

### HEIC tidak terbaca di browser
- Format HEIC hanya didukung di Mode FastAPI (Python backend)
- Konversi foto HEIC ke JPG, atau gunakan Mode FastAPI

### Model AI belum dimuat
- Di mode browser, model dimuat secara otomatis dari `trainedModelWeights.json`
- Jika menggunakan FastAPI, pastikan `ml/models/best_model.joblib` ada (jalankan `ml/train.py` atau unduh dari Colab)
