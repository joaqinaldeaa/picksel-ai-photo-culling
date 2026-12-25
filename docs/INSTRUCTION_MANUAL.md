# PANDUAN PENGGUNA — PICKSEL AI PHOTO CULLING

**Versi:** 2.0 | **Bahasa:** Indonesia | **Aplikasi live:** https://picksel-tau.vercel.app/

---

## Daftar Isi

1. Pengenalan Picksel
2. Tujuan Aplikasi
3. Persyaratan Perangkat
4. Cara Membuka Aplikasi
5. Cara Memulai Sesi
6. Cara Mengunggah Foto
7. Cara Menjalankan Proses AI
8. Cara Membaca Hasil Analisis
9. Cara Melakukan Review
10. Cara Menggunakan Filter dan Preset
11. Cara Mengubah Pengaturan
12. Cara Menyimpan dan Mengekspor Hasil
13. Cara Mengatasi Error
14. FAQ

---

## 1. Pengenalan Picksel

Picksel adalah aplikasi web yang membantu fotografer menyaring (mem-*cull*) koleksi foto secara otomatis menggunakan kecerdasan artifisial. Daripada memeriksa 2.000 foto satu per satu, Picksel menganalisis setiap foto dari sisi kualitas teknis — ketajaman, eksposur, komposisi — lalu memberikan rekomendasi simpan, periksa, atau eliminasi. Rekomendasi ini bersifat advisory: Anda tetap penentu keputusan akhir.

Picksel berjalan **100% di browser Anda**. Foto Anda tidak dikirim ke server mana pun (mode browser default).

---

## 2. Tujuan Aplikasi

- Memangkas waktu seleksi foto dari jam menjadi menit.
- Mendeteksi masalah teknis: blur, overexposed, underexposed, off-center, poor quality.
- Mengelompokkan foto burst/duplikat otomatis, memilih frame terbaik dari tiap rangkaian.
- Membantu fotografer fokus pada keputusan artistik, bukan penilaian mekanis berulang.

---

## 3. Persyaratan Perangkat

### Mode Browser (Default — Disarankan)

| Komponen | Minimum |
|---|---|
| Browser | Google Chrome 90+ atau Microsoft Edge 90+ |
| Alternatif browser | Firefox 90+, Safari 15.4+ |
| RAM | 4 GB (8 GB disarankan untuk koleksi >500 foto) |
| Koneksi | Internet hanya untuk memuat halaman; analisis berjalan offline |

> **Catatan:** Fitur *Zero-Copy Folder Import* (pilih seluruh folder sekaligus) hanya tersedia di Chrome/Edge versi desktop.

### Mode Backend Lokal FastAPI (Opsional)

| Komponen | Versi |
|---|---|
| OS | Windows 10+, macOS 12+, Ubuntu 20.04+ |
| Python | 3.11 atau lebih baru |
| Node.js | 20 atau lebih baru |
| RAM | 8 GB minimum |

---

## 4. Cara Membuka Aplikasi

**Mode browser (paling mudah):**

1. Buka peramban Chrome atau Edge.
2. Navigasi ke: **https://picksel-tau.vercel.app/**
3. Halaman beranda akan terbuka. Klik **"Open App"** atau **"Try Picksel"** untuk masuk ke ruang kerja.

Tidak perlu mendaftar akun atau memasang perangkat lunak apa pun.

---

## 5. Cara Memulai Sesi

1. Dari halaman ruang kerja (`/workspace`), klik **"New Session"**.
2. Beri nama sesi (opsional, misalnya "Wedding Budi-Ani 2026").
3. Pilih **jenis pemotretan** dari daftar preset:
   - **Wedding** — bobot ketajaman dan komposisi lebih tinggi
   - **Portrait** — bobot ketajaman wajah lebih tinggi
   - **Event Low-Light** — toleransi blur dinaikkan (ambang +0,08 → 0,65)
   - **Sports** — toleransi noise dinaikkan
   - **Architecture** — komposisi dinilai lebih ketat
4. Pilih **mode culling**:
   - *Automated* — keputusan simpan/eliminasi penuh oleh AI
   - *Assisted* — AI memberikan saran; Anda mengonfirmasi tiap keputusan
5. Pilih **tingkat keketatan**:
   - *Lenient* — lebih banyak foto masuk kategori Simpan
   - *Balanced* — pengaturan standar
   - *Strict* — lebih banyak foto masuk kategori Periksa/Eliminasi
6. Klik **"Create Session"**.

---

## 6. Cara Mengunggah Foto

Tiga cara tersedia di tab Upload:

**A. Tombol pilih berkas:**
Klik kotak area unggah, pilih satu atau beberapa file JPG/PNG/WebP/HEIC dari dialog berkas.

**B. Seret dan lepas (drag-and-drop):**
Seret berkas dari File Explorer / Finder ke area unggah berwarna bergaris di halaman.

**C. Zero-Copy Folder Import (Chrome/Edge):**
Klik **"Import Folder"**, pilih folder berisi foto. Foto dibaca langsung tanpa disalin ke memori ganda — lebih cepat untuk koleksi besar. *(Hanya Chrome/Edge desktop.)*

**D. Demo shoot:**
Klik **"Try Demo Shoot"** untuk memuat contoh foto bawaan dan mencoba alur analisis tanpa foto sendiri.

Setelah memilih, daftar berkas muncul dengan status validasi. Berkas yang tidak didukung diberi keterangan alasan penolakan.

---

## 7. Cara Menjalankan Proses AI

1. Setelah foto diunggah dan tervalidasi, klik **"Start Analysis"**.
2. Tab beralih ke **"Analysis Progress"** yang menampilkan:
   - Bar kemajuan keseluruhan
   - Jumlah foto teranalisis / total
   - Thumbnail foto yang sedang diproses
   - Estimasi waktu tersisa
3. Proses berlangsung di latar belakang; Anda dapat meminimalkan browser.
4. Saat selesai, aplikasi menampilkan ringkasan singkat dan tombol **"Review Results"**.

**Catatan mode:** Di sudut kanan atas workspace, terdapat toggle Engine:
- **Browser Mode** (default) — analisis berjalan di browser Anda menggunakan bobot Logistic Regression JSON.
- **FastAPI Mode** — analisis dikirim ke `localhost:8000`; hanya aktif bila Anda telah menjalankan backend Python secara lokal.

---

## 8. Cara Membaca Hasil Analisis

Tab **"Review"** menampilkan tiga hal:

### Ringkasan di atas

Kartu statistik menampilkan jumlah foto per kategori: **Simpan**, **Periksa**, **Eliminasi**.

### Contact Sheet (lembar kontak)

Galeri thumbnail tersusun berdasarkan keputusan AI. Tiap thumbnail menampilkan:
- **Badge berwarna** di sudut: hijau (Simpan), kuning (Periksa), merah (Eliminasi).
- **Ikon bendera kecil** untuk masalah yang terdeteksi: `B` blur, `E` exposed, `Q` quality, `C` center.
- Foto dari burst yang sama dikelompokkan; frame terbaik ditandai bintang.

### Panel Detail (klik satu foto)

Menampilkan:
- Thumbnail besar
- Skor kualitas (0–100)
- Daftar masalah terdeteksi beserta nilai fitur mentah (nilai Laplacian variance, mean luminansi, dll.)
- Status keputusan saat ini dan tombol override

---

## 9. Cara Melakukan Review

**Override satu foto:**
Klik foto yang ingin diubah → panel detail terbuka → klik **"Keep"**, **"Review"**, atau **"Reject"** untuk mengubah keputusan.

**Override massal:**
- Klik **"Select All"** atau pilih beberapa foto dengan Shift+klik.
- Gunakan bar aksi yang muncul di bawah untuk menetapkan keputusan ke seluruh foto terpilih.

**Melihat perbandingan:**
Klik **"Compare"** pada dua foto untuk melihat keduanya berdampingan dengan nilai fitur masing-masing.

**Pintasan keyboard:**
- `K` — tandai foto yang terfokus sebagai Simpan
- `R` — tandai sebagai Eliminasi
- `Spasi` — beralih ke foto berikutnya
- `Z` — batalkan keputusan terakhir

---

## 10. Cara Menggunakan Filter dan Preset

### Filter per label

Di panel kiri review, gunakan kotak centang untuk menyaring tampilan:
- Tampilkan hanya foto **Blur**
- Tampilkan hanya foto **Overexposed**
- Tampilkan hanya foto **Off Center**
- Tampilkan hanya foto **Poor Quality**
- Tampilkan hanya foto **Underexposed**

Beberapa filter dapat diaktifkan bersamaan.

### Ubah preset mid-session

Klik ikon roda gigi di toolbar untuk membuka **Settings Drawer**. Anda dapat mengubah preset pemotretan, keketatan, dan mode engine. Perubahan akan menghitung ulang rekomendasi (skor fitur tidak berubah, hanya ambang keputusan yang diubah).

---

## 11. Cara Mengubah Pengaturan

Buka **Settings Drawer** (klik ikon ⚙️ di kanan atas workspace). Opsi yang tersedia:

| Pengaturan | Pilihan |
|---|---|
| Shoot Preset | Wedding, Portrait, Event Low-Light, Sports, Architecture |
| Culling Mode | Automated, Assisted |
| Strictness | Lenient, Balanced, Strict |
| Engine | Browser, FastAPI |

Perubahan diterapkan ke sesi aktif. Ambang per-label yang baru langsung memengaruhi rekomendasi yang ditampilkan.

---

## 12. Cara Menyimpan dan Mengekspor Hasil

Setelah selesai review, buka tab **"Export"**:

| Format | Deskripsi | Kegunaan |
|---|---|---|
| **XMP Sidecar** | Berkas `.xmp` per foto berisi rating/reject metadata | Adobe Lightroom, Capture One — impor rating tanpa memindahkan foto |
| **CSV** | Tabel teks semua foto dengan keputusan, skor, dan label | Arsip, laporan, pemrosesan lanjutan |
| **ZIP** | Arsip foto-foto terpilih | Pengiriman ke klien, backup terpilih |

Klik format yang diinginkan → **"Export"** → pilih lokasi simpan di perangkat Anda.

> **Semua ekspor bersifat non-destruktif.** File foto asli tidak pernah diubah, dipindah, atau dihapus.

---

## 13. Cara Mengatasi Error

| Pesan / Gejala | Kemungkinan Penyebab | Solusi |
|---|---|---|
| "Unsupported file format" | Berkas bukan JPG/PNG/WebP/HEIC | Konversi ke format yang didukung terlebih dahulu |
| Analisis berhenti di foto tertentu | Berkas rusak atau sangat besar | Hapus berkas dari sesi dan coba berkas lain |
| "Failed to load MediaPipe model" | Koneksi terputus saat memuat model | Muat ulang halaman; pastikan internet aktif saat pertama kali membuka app |
| Zero-Copy Folder Import tidak muncul | Browser bukan Chrome/Edge terbaru | Gunakan Chrome 90+ atau Edge 90+ |
| Sesi hilang setelah muat ulang halaman | IndexedDB dibersihkan (mode privat/incognito) | Gunakan mode normal (bukan incognito); sesi tersimpan di penyimpanan lokal browser |
| FastAPI Mode tidak terhubung | Server backend tidak berjalan | Pastikan `uvicorn` berjalan di `localhost:8000`; atau gunakan Browser Mode |
| Halaman sangat lambat saat >1000 foto | Memori browser terbatas | Tutup tab lain; gunakan Chrome dengan RAM ≥ 8 GB |
| Export ZIP gagal | Quota penyimpanan browser penuh | Bersihkan cache browser atau kosongkan Downloads |

---

## 14. FAQ

**Q: Apakah foto saya dikirim ke internet?**
A: Tidak. Pada mode Browser (default), seluruh analisis terjadi di komputer Anda. Tidak ada foto yang dikirim ke server eksternal.

**Q: Format foto apa yang didukung?**
A: JPEG, PNG, WebP, dan HEIC (didukung Chrome/Edge). File RAW belum didukung.

**Q: Berapa foto maksimum yang bisa dianalisis?**
A: Tidak ada batas keras. Performa optimal untuk koleksi hingga 1.000 foto dalam satu sesi; koleksi lebih besar berjalan lebih lambat bergantung RAM perangkat.

**Q: Apakah keputusan AI selalu benar?**
A: Tidak. Model dievaluasi dengan akurasi 96,98%, artinya ada foto yang salah diklasifikasi. Gunakan fungsi override untuk mengoreksi keputusan yang tidak Anda setujui. Rekomendasi AI adalah titik awal, bukan keputusan final.

**Q: Apa perbedaan mode Browser dan FastAPI?**
A: Mode Browser menggunakan model Logistic Regression ringan yang berjalan di browser. Mode FastAPI menggunakan model Ensemble (gabungan empat algoritma) yang lebih akurat — tetapi memerlukan backend Python berjalan secara lokal di komputer Anda.

**Q: Apakah sesi tersimpan?**
A: Ya. Sesi aktif tersimpan di IndexedDB browser secara otomatis. Pastikan Anda tidak menggunakan mode incognito agar sesi tidak hilang saat browser ditutup.

**Q: Bagaimana cara menggunakan hasil di Lightroom?**
A: Ekspor sebagai XMP Sidecar. Di Lightroom, pilih folder foto → klik kanan → "Read Metadata from File" untuk mengimpor rating.

**Q: Apakah Picksel mendukung video?**
A: Tidak. Picksel hanya memproses foto (gambar diam).

**Q: Apakah ada biaya berlangganan?**
A: Tidak. Picksel adalah proyek open-source dan dapat digunakan secara gratis.

**Q: Di mana saya dapat melaporkan bug?**
A: Buka issue di https://github.com/joaqinaldeaa/picksel-ai-photo-culling/issues.
