# SKRIP VIDEO DEMO — PICKSEL
## Durasi: 5–7 Menit

> **Instruksi:** Gunakan aplikasi nyata dari https://picksel.vercel.app selama demo. Jangan gunakan screenshot palsu atau simulasi. Siapkan 10–20 foto asli Anda sendiri untuk demo upload (JPG/PNG/WebP).

---

## Alur Demo

```
01. Pembukaan (0:00–0:30)
02. Masalah fotografer (0:30–1:00)
03. Pengenalan Picksel (1:00–1:30)
04. Upload foto (1:30–2:00)
05. Analisis AI (2:00–2:30)
06. Klasifikasi (2:30–3:30)
07. Pengelompokan duplikat (3:30–4:00)
08. AI Pick (4:00–4:30)
09. Override manual (4:30–5:00)
10. Perbandingan A/B (5:00–5:30)
11. Export (5:30–6:00)
12. Evaluasi model nyata (6:00–6:30)
13. Pertimbangan etika (6:30–6:45)
14. Penutup (6:45–7:00)
```

---

## Narasi Lengkap

---

### 01. Pembukaan (0:00–0:30)

**[Tampilkan: halaman utama Picksel — https://picksel.vercel.app]**

> "Halo, nama saya [Nama] dari kelompok [Nomor Kelompok], mata kuliah [Nama Mata Kuliah] di Universitas BINUS. Hari ini kami akan mendemonstrasikan Picksel — aplikasi web berbantuan AI untuk membantu fotografer profesional melakukan seleksi foto lebih cepat dan lebih akurat."

---

### 02. Masalah Fotografer (0:30–1:00)

**[Tampilkan: halaman ethics/about — atau cerita verbal]**

> "Bayangkan seorang fotografer pernikahan yang baru saja selesai sesi pemotretan ratusan foto. Dia harus memilah satu per satu — mana yang buram, mana yang terlalu terang, mana yang subjeknya tidak fokus. Proses ini bisa memakan 2–3 jam. Picksel mengotomasi seleksi pertama ini sehingga fotografer dapat berkonsentrasi pada keputusan kreatif, bukan pekerjaan teknis berulang."

---

### 03. Pengenalan Picksel (1:00–1:30)

**[Tampilkan: halaman utama / info panel]**

> "Picksel menggunakan 24 fitur computer vision terukur dan model machine learning yang dilatih pada 2.000 foto dari dataset KonIQ-10k (Universitas Konstanz, CC-BY 4.0) menggunakan Google Colab. Semua pemrosesan terjadi sepenuhnya di browser Anda — tidak ada foto yang diunggah ke server mana pun."

---

### 04. Upload Foto (1:30–2:00)

**[Lakukan secara langsung: seret 15–20 foto ke zona upload]**

> "Saya akan mengunggah beberapa foto. Anda bisa menyeret file langsung ke sini, atau di Chrome dan Edge, kita bisa menggunakan 'Buka Folder Lokal' untuk mengakses folder tanpa menduplikasi file."

**[Tunggu foto masuk, lalu klik Mulai Analisis]**

> "Format yang didukung mencakup JPG, PNG, WebP, dan kamera RAW seperti CR2, NEF, dan ARW."

---

### 05. Analisis AI (2:00–2:30)

**[Tampilkan: halaman progress dengan thumbnail streaming]**

> "Lihat — thumbnail foto muncul satu per satu secara real-time saat AI menganalisis setiap foto. Proses ini berjalan di browser — tanpa server, tanpa internet yang diperlukan setelah halaman dimuat. Untuk setiap foto, sistem mengekstrak 24 fitur: ketajaman, eksposur, komposisi, noise, dan lainnya."

---

### 06. Klasifikasi (2:30–3:30)

**[Tampilkan: workspace review — klik tab Blur, Overexposed, Underexposed]**

> "Setelah analisis selesai, foto dikelompokkan otomatis. Tab 'Blur' menampilkan semua foto yang terdeteksi buram. Lihat angka probabilitas di panel kanan — misalnya 'Ketajaman area wajah rendah, Laplacian 45.2, Tenengrad 320 — skor 78%.'"

**[Klik satu foto blur untuk membuka detail]**

> "Di panel detail ini kita bisa melihat histogram luminansi 64-bin, penjelasan AI dalam bahasa Indonesia, probabilitas per kategori, dan data EXIF dari kamera."

**[Navigasikan ke tab Overexposed dan Underexposed]**

> "Ini contoh foto yang terdeteksi overexposed — 12% piksel highlight terpotong di atas nilai 250. Dan di sini foto yang underexposed — 48% piksel berada di area gelap."

---

### 07. Pengelompokan Duplikat (3:30–4:00)

**[Jika ada foto burst dalam set demo, tampilkan grup duplikat]**

> "Picksel secara otomatis mendeteksi foto burst dan duplikat menggunakan 64-bit perceptual hash, dikombinasikan dengan waktu EXIF. Foto-foto dari sesi yang sama dalam 20 detik dikelompokkan bersama."

**[Jika tidak ada grup, ceritakan secara verbal]**

> "Dalam sesi pernikahan dengan banyak foto burst, fitur ini sangat berguna — fotografer tidak perlu memeriksa setiap frame secara manual."

---

### 08. AI Pick (4:00–4:30)

**[Tampilkan: grup dengan lencana AI Pick]**

> "Dari setiap grup burst, Picksel secara otomatis memilih satu foto terbaik — yang disebut 'AI Pick'. Pemilihan berdasarkan: apakah mata subjek terbuka, seberapa tajam area mata pada crop 1:1, dan skor kualitas keseluruhan."

**[Tunjukkan lencana AI Pick pada thumbnail]**

> "Foto dengan lencana ini adalah rekomendasi AI. Tapi ingat — ini hanya rekomendasi. Fotografer selalu bisa menggantinya."

---

### 09. Override Manual (4:30–5:00)

**[Lakukan: klik foto dengan klasifikasi AI → klik 'Pindah Grup' → pindahkan ke 'Bagus']**

> "Ini adalah salah satu prinsip utama Picksel: fotografer selalu memiliki keputusan akhir. Saya akan memindahkan foto ini dari 'Blur' ke 'Bagus' karena menurut saya foto ini masih layak digunakan secara artistik."

**[Tekan K untuk Simpan pada beberapa foto, R untuk Tolak pada foto yang jelas buram]**

> "Tekan K untuk Simpan, R untuk Tolak. Semua keputusan ini tersimpan di browser secara lokal — tidak dikirim kemana-mana."

---

### 10. Perbandingan A/B (5:00–5:30)

**[Pilih dua foto, klik Bandingkan]**

> "Untuk memilih antara dua foto yang mirip, pilih keduanya lalu klik Bandingkan. Tampilan A/B ini menampilkan kedua foto berdampingan dengan histogram masing-masing."

**[Zoom ke area detail]**

> "Kita bisa zoom ke area mata untuk membandingkan ketajaman di tingkat piksel."

---

### 11. Export (5:30–6:00)

**[Navigasi ke Seleksi Akhir, tampilkan ringkasan Keep/Reject]**

> "Di halaman Seleksi Akhir, kita bisa melihat ringkasan: berapa foto yang disimpan, berapa yang ditolak."

**[Klik Ekspor ZIP]**

> "Tombol Ekspor ZIP mengunduh semua foto asli yang disimpan, file XMP sidecar per foto yang kompatibel dengan Adobe Lightroom dan Capture One, dan file CSV untuk referensi. File asli tidak pernah dimodifikasi — Picksel hanya membuat salinan yang dipilih."

---

### 12. Evaluasi Model Nyata (6:00–6:30)

**[Tampilkan: ML_TRAINING_AND_DATASET.md atau buka tabel di laporan]**

> "Sekarang saya ingin menunjukkan bahwa angka-angka dalam laporan kami adalah nyata, bukan rekayasa. Model EnsembleMultiLabel kami dilatih pada 2.000 foto dari dataset KonIQ-10k dengan lebih dari 214.000 penilaian kualitas manusia. Pada held-out real test set — 366 foto yang tidak pernah dilihat model saat training — kami mencapai akurasi 96,67% dan Macro-F1 92,77%."

> "Kelemahan yang kami akui: kelas 'Kualitas Buruk' memiliki F1 hanya 60% karena kualitas estetik bersifat subjektif dan tidak sepenuhnya dapat direpresentasikan oleh fitur fisik terukur saja."

---

### 13. Pertimbangan Etika (6:30–6:45)

**[Tampilkan: halaman /ethics atau sebutkan poin-poin]**

> "Tiga prinsip etika utama Picksel: Pertama, privasi absolut — tidak ada foto yang meninggalkan browser Anda. Kedua, fotografer selalu menang — setiap prediksi AI dapat di-override. Ketiga, transparansi — setiap prediksi disertai penjelasan nilai terukur, bukan 'black box'."

---

### 14. Penutup (6:45–7:00)

> "Picksel mendemonstrasikan bahwa AI photo culling yang akurat, transparan, dan menghormati privasi pengguna adalah mungkin. Terima kasih telah menonton. Kode sumber tersedia di GitHub kami, dan aplikasinya dapat dicoba langsung di picksel.vercel.app."

---

## Checklist Teknis Sebelum Merekam

- [ ] Buka https://picksel.vercel.app di Chrome/Edge terbaru
- [ ] Siapkan 15–20 foto demo (campurkan: beberapa buram, beberapa overexposed, beberapa bagus)
- [ ] Pastikan koneksi internet stabil (untuk memuat MediaPipe WASM pertama kali)
- [ ] Atur resolusi layar minimum 1280×720 untuk perekaman
- [ ] Nonaktifkan notifikasi sistem selama perekaman
- [ ] Lakukan dry-run penuh sebelum rekaman final
- [ ] Pastikan volume mikrofon cukup jelas

## Catatan Produksi

- Gunakan aplikasi nyata — jangan screenshot atau mockup
- Jika terjadi error saat demo, tunjukkan cara pemulihan (refresh, coba ulang) — ini menunjukkan pemahaman teknis
- Narasi boleh berbeda dari skrip ini selama pesan utama tersampaikan
- Durasi fleksibel antara 5–7 menit; jangan diperpanjang secara artifisial
