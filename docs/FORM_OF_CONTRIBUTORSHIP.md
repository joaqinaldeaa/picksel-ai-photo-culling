# FORM OF CONTRIBUTORSHIP
## PICKSEL — AI PHOTO CULLING WEB APPLICATION

**Mata Kuliah:** *(Isi nama mata kuliah)*
**Institusi:** *(Isi nama institusi)*
**Tahun Akademik:** 2026
**Repositori:** https://github.com/joaqinaldeaa/picksel-ai-photo-culling

---

## Tabel Kontribusi Anggota

| No | Nama | NIM | Peran Utama | Kontribusi terhadap Project | % Kontribusi | Tanda Tangan |
|---|---|---|---|---|---:|---|
| 1 | *(Isi nama)* | *(Isi NIM)* | Ketua / Dataset & AI | *(Isi deskripsi kontribusi)* | *(Isi %)* | .............. |
| 2 | *(Isi nama)* | *(Isi NIM)* | Frontend & UI/UX | *(Isi deskripsi kontribusi)* | *(Isi %)* | .............. |
| 3 | *(Isi nama)* | *(Isi NIM)* | Backend & Testing | *(Isi deskripsi kontribusi)* | *(Isi %)* | .............. |
| 4 | *(Isi nama)* | *(Isi NIM)* | Dokumentasi & Presentasi | *(Isi deskripsi kontribusi)* | *(Isi %)* | .............. |

> **Instruksi pengisian:** Ganti teks dalam tanda kurung *(...)* dengan data nyata sebelum dikumpulkan. Persentase kontribusi harus berjumlah 100%. Tanda tangan dapat berupa tanda tangan fisik pada versi cetak atau tanda tangan digital.

---

## Deskripsi Area Kontribusi

Daftar berikut menjelaskan cakupan tiap area kerja dalam proyek ini. Gunakan sebagai panduan pembagian kontribusi anggota.

### Dataset & Label Derivation
- Mengunduh dan memverifikasi metadata dataset KonIQ-10k dari DaRUS (DOI 10.18419/DARUS-2435)
- Menurunkan lima label kualitas (`blur`, `off_center`, `poor_quality`, `overexposed`, `underexposed`) dari kuantil populasi penuh 10.073 foto
- Mendokumentasikan aturan derivasi label beserta pembenaran kuantitatifnya
- Memverifikasi lisensi dataset (CC-BY 4.0) dan mencatat sumbernya
- Artefak: `ml/data/labels.csv`, bagian dataset `ml/notebooks/picksel_ai_training_collab.ipynb`

### AI/ML Pipeline & Colab Training
- Mengimplementasikan ekstraksi 24 fitur computer vision per foto (`ml/features.py`)
- Membangun lima kandidat model multi-label: Logistic Regression, Random Forest, HistGradientBoosting, SVM RBF, EnsembleMultiLabel
- Menyetel ambang per-label pada himpunan validasi untuk memaksimalkan F1
- Menjalankan training dan evaluasi penuh pada Google Colab (10.073 foto)
- Menyimpan artefak model: `ml/models/best_model.joblib`, `ml/models/browser_model_weights.json`
- Mendokumentasikan metrik evaluasi
- Artefak: `ml/notebooks/picksel_ai_training_collab.ipynb`, `ml/models/`

### Backend Development (FastAPI)
- Membangun REST API dengan endpoint: `/health`, `/sessions`, `/sessions/{id}/photos` (upload), `/sessions/{id}/analyze`, `/sessions/{id}/progress`, `/sessions/{id}/groups`, `/photos/{id}/decision`, `/sessions/{id}/decisions/bulk`, `/sessions/{id}/settings`, `/sessions/{id}/export`, `/sessions/{id}/export-xmp`
- Mengimplementasikan `backend/app/analyzer.py` yang memuat dan menjalankan model ensemble
- Membangun lapisan penyimpanan SQLite WAL (`backend/app/db.py`)
- Menulis test suite (`backend/tests/test_api.py`) dan benchmark latensi 500 foto
- Artefak: `backend/app/`, `backend/tests/`

### Frontend Development (Next.js)
- Membangun situs publik (homepage, features, how-it-works, ethics, about)
- Membangun workspace SPA empat tab: upload, analisis, review, export
- Mengimplementasikan engine CV browser di TypeScript (`frontend/src/lib/engine/scoring.ts`)
- Mengintegrasikan MediaPipe Face Landmarker untuk deteksi wajah dan blink
- Mengimplementasikan dHash burst grouping, Zero-Copy Folder Import, IndexedDB persistensi
- Mengimplementasikan ekspor XMP/CSV/ZIP
- Artefak: `frontend/src/app/`, `frontend/src/components/`, `frontend/src/lib/`

### UI/UX Design
- Menyusun desain sistem Atomic Age: palet warna (ivory, rust, brass, teal, walnut), tipografi (Bungee, JetBrains Mono, Space Grotesk), token desain
- Membuat wireframe Lo-Fi (4 layar): homepage, upload workspace, progres analisis, review foto
- Membuat mockup Hi-Fi (4 layar) dalam identitas visual Retro-Futuristic Atomic Age
- Mendokumentasikan proses desain pada `docs/design/UI_UX_DESIGN_PROCESS.md`
- Artefak: `docs/design/lofi/`, `docs/design/hifi/`

### Documentation & Reporting
- Menulis laporan PKM-GFT (`docs/PKM_GFT_REPORT.md`)
- Menulis panduan pengguna (`docs/INSTRUCTION_MANUAL.md`)
- Menulis dokumentasi cara kerja (`docs/HOW_PICKSEL_WORKS.md`)
- Menulis laporan dataset dan training (`docs/DATASET_AND_TRAINING_REPORT.md`)
- Menulis dokumentasi alur algoritma AI (`docs/AI_ALGORITHM_AND_WORKFLOW.md`)
- Menulis dokumentasi arsitektur sistem (`docs/SYSTEM_ARCHITECTURE.md`)
- Memperbarui README dengan tautan sumber daya, panduan instalasi, dan badge

### Quality Assurance & Testing
- Menjalankan end-to-end test pipeline API backend
- Memverifikasi sinkronisasi antara model training dan inference
- Memeriksa semua tautan dokumentasi (tidak ada tautan putus)
- Memvalidasi build produksi frontend (TypeScript compile, Next.js build)
- Memverifikasi deployment Vercel dan fungsionalitas aplikasi live

### Presentation & Demonstration
- Menyusun materi presentasi dan naskah bicara (`docs/PRESENTATION_SCRIPT.md`)
- Menyiapkan bahan demo langsung (sesi, foto uji, skenario demo)
- Latihan presentasi dan persiapan jawaban pertanyaan dosen

---

## Deklarasi

Kami menyatakan bahwa kontribusi yang tercatat di atas adalah benar dan mencerminkan pekerjaan nyata yang dilakukan oleh masing-masing anggota. Notebook pelatihan AI dapat dijalankan ulang secara publik melalui Google Colab untuk memverifikasi angka evaluasi. Seluruh dokumen dan kode tersedia di repositori open-source yang tercantum di atas.

| | Ketua Tim | Pembimbing |
|---|---|---|
| Nama | *(Isi nama)* | *(Isi nama)* |
| Tanda tangan | ............... | ............... |
| Tanggal | ............... | ............... |
