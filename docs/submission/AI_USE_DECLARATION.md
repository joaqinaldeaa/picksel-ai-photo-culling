# DEKLARASI PENGGUNAAN AI — PICKSEL

> Dokumen ini dibuat sesuai persyaratan akademik Universitas BINUS untuk transparansi penggunaan AI generatif. Batas kontribusi AI yang diizinkan adalah **50% dari keseluruhan proses proyek**.

---

## 1. Alat AI Generatif yang Digunakan

| Alat | Versi/Model | Tujuan Penggunaan |
|---|---|---|
| Claude (Anthropic) | Fable 5.2 (via Claude Desktop) | Audit repositori, pembuatan draf dokumen, notebook Colab |
| [Tambahkan alat lain yang digunakan tim] | | |

---

## 2. Bagian Proyek yang Dibantu AI

### 2.1 Audit Repositori (AI sebagai alat bantu)

**Apa yang dilakukan AI:**
- Membaca dan menganalisis semua file kode sumber dari `zee-312/Picksel`
- Menghasilkan `audit/INITIAL_REPOSITORY_AUDIT.md` (daftar temuan dengan kategori VERIFIED/PARTIAL/MISSING)
- Menghasilkan `audit/IMPLEMENTATION_ROADMAP.md` (rencana pengembangan bertahap)

**Apa yang tetap harus dilakukan manusia:**
- Meninjau temuan audit dan menentukan prioritas perbaikan
- Memutuskan apakah mengikuti roadmap atau mengubah arah pengembangan
- Memverifikasi akurasi klaim-klaim dalam audit

**Prompt utama yang digunakan:**  
*(Salin prompt asli dari direktif PICKSEL yang digunakan untuk memulai audit)*

---

### 2.2 Notebook Google Colab (AI sebagai alat bantu)

**Apa yang dilakukan AI:**
- Menghasilkan draf `ml/notebooks/picksel_training_ai.ipynb` dengan 28 seksi
- Menulis sel-sel untuk setup environment, download dataset, training, evaluasi, dan export model

**Apa yang tetap harus dilakukan manusia:**
- Menjalankan notebook di Google Colab dan memverifikasi bahwa semua sel berhasil dieksekusi
- Memperbaiki sel yang gagal atau menghasilkan error
- Memverifikasi bahwa metrik evaluasi yang dihasilkan sesuai dengan target
- Mengunduh dan mendistribusikan artefak model yang dihasilkan

**Catatan penting:** Notebook tidak dapat dianggap selesai sampai tim benar-benar menjalankannya dan memverifikasi hasilnya di Colab.

---

### 2.3 Dokumen Akademik (AI sebagai penulis draf)

**Apa yang dilakukan AI:**
- Menulis draf awal `PROJECT_REPORT_PKM.md`, `USER_MANUAL.md`, `CONTRIBUTORSHIP.md`, `AI_USE_DECLARATION.md` (dokumen ini), dan `VIDEO_DEMO_SCRIPT.md`

**Apa yang tetap harus dilakukan manusia:**
- Mengisi placeholder (nama anggota, NIM, tanda tangan, tanggal)
- Mengganti persentase kontribusi dengan angka yang jujur dan akurat
- Meninjau setiap bagian dan merevisi konten yang tidak akurat atau tidak mencerminkan pekerjaan tim
- Menambahkan detail spesifik yang hanya diketahui tim (misalnya: kesulitan yang dihadapi, keputusan teknis yang dibuat, pengalaman belajar)
- Menandatangani dan mengesahkan dokumen

---

### 2.4 Kode Sumber — BUKAN dari AI Generatif

**Seluruh kode sumber utama Picksel** (browser CV engine, FastAPI backend, ML pipeline, UI components) berasal dari repositori open-source dan pengembangan tim, bukan dari AI generatif tim kami. Ini harus dibedakan dengan jelas.

Perbaikan minor (misalnya menambahkan `pillow-heif` ke `requirements.txt`, memperbaiki bug kecil) yang dilakukan tim dengan bantuan AI harus dicatat di tabel Bagian 3.

---

## 3. Log Detail Penggunaan AI

| Tanggal | Bagian Proyek | Alat AI | Deskripsi Singkat Prompt | Yang Direvisi/Diverifikasi Tim |
|---|---|---|---|---|
| 2026-12-23 | Audit & Roadmap | Claude Fable 5.2 | Direktif lengkap PICKSEL (audit Phase 0–1) | Tinjau temuan, verifikasi klaim VERIFIED vs SUSPECTED |
| 2026-12-23 | Notebook Colab | Claude Fable 5.2 | Phase 2 — Google Colab ML notebook 28 seksi | Jalankan di Colab, perbaiki error, verifikasi output |
| 2026-12-23 | Dokumen akademik | Claude Fable 5.2 | Phase 6 — academic submission documents | Isi placeholder, revisi konten, tambah konteks tim |
| [Tambahkan entri lainnya] | | | | |

---

## 4. Tinjauan Manusia

Setiap output AI yang digunakan dalam proyek ini telah (atau akan) ditinjau oleh:

- [ ] Seluruh anggota tim membaca dan memahami isi dokumen akademik sebelum diserahkan
- [ ] Tim menjalankan notebook Colab dan memverifikasi hasilnya
- [ ] Tim menguji aplikasi web secara langsung (upload foto, analisis, export)
- [ ] Dosen pembimbing telah diberitahu tentang penggunaan AI generatif sesuai kebijakan institusi

---

## 5. Estimasi Persentase Kontribusi AI

> Hitung secara jujur berdasarkan berapa banyak pekerjaan yang benar-benar dilakukan oleh AI versus tim.

| Kategori | Estimasi Kontribusi AI | Catatan |
|---|---|---|
| Audit repositori | ~80% | AI membaca dan merangkum; tim meninjau dan memvalidasi |
| Pembuatan notebook Colab | ~70% | AI menulis draf; tim menjalankan dan memperbaiki |
| Penulisan dokumen PKM | ~60% | AI menulis draf; tim mengisi detail dan merevisi |
| Pengujian aplikasi | ~0% | Murni dilakukan tim secara manual |
| Pelatihan model (eksekusi) | ~0% | Tim menjalankan training di Colab |
| Presentasi & video demo | ~0% | Murni dilakukan tim |
| **Rata-rata keseluruhan** | **~??%** | **Isi angka jujur yang direfleksikan tim** |

**Jika total kontribusi AI melebihi 50%, hal tersebut harus diungkapkan secara jujur kepada dosen.** Jangan memalsukan angka untuk tampak sesuai batas.

---

## 6. Pernyataan Jujur

Kami menyatakan bahwa:

1. Semua penggunaan AI generatif dalam proyek ini telah diungkapkan secara lengkap di dokumen ini.
2. Kami memahami perbedaan antara menggunakan AI sebagai alat bantu dan menyerahkan output AI sebagai karya mandiri.
3. Kami siap menjelaskan dan mempertanggungjawabkan setiap bagian dari proyek ini kepada dosen atau penguji.
4. Jika ada penggunaan AI yang tidak tercatat di sini, itu adalah kelalaian yang tidak disengaja dan bukan upaya menyembunyikan.

| Nama | NIM | Tanda Tangan | Tanggal |
|---|---|---|---|
| [Anggota 1] | [NIM] | | |
| [Anggota 2] | [NIM] | | |
| [Anggota 3] | [NIM] | | |
| [Anggota 4] | [NIM] | | |
