# FORM OF CONTRIBUTORSHIP — PICKSEL

> **Instruksi:** Isi tabel ini dengan nama, NIM, dan kontribusi nyata setiap anggota tim. Jangan mengarang kontribusi. Jika ada bagian yang dibantu AI generatif, catat di `AI_USE_DECLARATION.md`. Semua tanda tangan harus asli milik masing-masing anggota.

---

## Informasi Proyek

| Item | Detail |
|---|---|
| **Nama Proyek** | Picksel — AI-Assisted Photo Culling |
| **Mata Kuliah** | [Isi nama mata kuliah] |
| **Dosen** | [Isi nama dosen] |
| **Institusi** | Universitas BINUS |
| **Tahun Akademik** | 2026 |

---

## Provenance Repositori

Proyek ini dikembangkan berdasarkan repositori publik:  
**`https://github.com/zee-312/Picksel`** (commit `a9f11fe`)

Pemilik repositori asli: **zee-312** (akun GitHub).  
Tim kami **bukan** penulis asli dari kode dasar tersebut.

Kami telah [☐ belum / ☑ sudah] mendapatkan izin tertulis dari pemilik repositori untuk melakukan fork dan pengembangan untuk keperluan akademik.

---

## Matriks Kontribusi

### A. Kode yang Diwarisi dari `zee-312/Picksel` (BUKAN karya baru tim)

| Komponen | File Utama | Penulis Asli |
|---|---|---|
| Arsitektur dual-engine browser + FastAPI | `frontend/src/lib/engine/`, `backend/app/main.py` | zee-312 |
| 24 fitur CV (Python + TypeScript) | `ml/features.py`, `frontend/src/lib/engine/cvAnalyzer.ts` | zee-312 |
| MediaPipe Face Landmarker integration | `frontend/src/lib/engine/faceLandmarker.ts` | zee-312 |
| Pipeline ML (train, evaluate, ethics) | `ml/train.py`, `ml/evaluate.py`, `ml/ethics_eval.py` | zee-312 |
| UI culling workspace | `frontend/src/components/ReviewWorkspace.tsx` | zee-312 |
| Model weights (LR JSON + Ensemble joblib) | `ml/models/browser_model_weights.json` | zee-312 |
| Dataset preparation (KonIQ-10k) | `ml/notebooks/picksel_training_ai.ipynb`, `ml/prepare_koniq10k.py`, `ml/split_dataset.py` | zee-312 |
| FastAPI backend | `backend/app/main.py`, `backend/app/analyzer.py` | zee-312 |

---

### B. Kontribusi Baru oleh Tim Kami

> Isi kolom ini sesuai pekerjaan yang benar-benar dilakukan oleh masing-masing anggota.

| # | Anggota | NIM | Kontribusi Nyata | Bukti |
|---|---|---|---|---|
| 1 | [Nama Anggota 1] | [NIM] | [Contoh: Menulis notebook Google Colab Sections 1–10, verifikasi dataset KonIQ-10k] | Commit Git / file |
| 2 | [Nama Anggota 2] | [NIM] | [Contoh: Memperbaiki pillow-heif di backend/requirements.txt, menjalankan pytest, menulis USER_MANUAL.md] | Commit Git / file |
| 3 | [Nama Anggota 3] | [NIM] | [Contoh: Menulis PROJECT_REPORT_PKM.md, menyusun referensi, membuat slide presentasi] | Dokumen |
| 4 | [Nama Anggota 4] | [NIM] | [Contoh: Merekam video demo, mengoperasikan aplikasi untuk demo, mengedit video] | File video |

---

### C. Bantuan AI Generatif

Detail lengkap tentang penggunaan AI tercantum di `AI_USE_DECLARATION.md`.

Ringkasan:
- Notebook Colab (`Picksel_Complete_Training.ipynb`): Dihasilkan dengan bantuan AI, direvisi dan diuji oleh tim
- Dokumen akademik (PKM report, USER_MANUAL, CONTRIBUTORSHIP ini): Dihasilkan dengan bantuan AI sebagai draf; tim bertanggung jawab atas keakuratan, kelengkapan, dan persetujuan isi
- Kode dasar: Berasal dari `zee-312/Picksel`, bukan dari AI generatif

---

### D. Pembagian Kerja Persentase (Estimasi)

> Isi angka ini secara jujur. Total harus mendekati 100% untuk setiap kategori.

| Kategori Kerja | Anggota 1 | Anggota 2 | Anggota 3 | Anggota 4 | AI Generatif |
|---|---|---|---|---|---|
| Audit & pemahaman repositori | ??% | ??% | ??% | ??% | ??% |
| Pelatihan ML (Colab) | ??% | ??% | ??% | ??% | ??% |
| Verifikasi & pengujian | ??% | ??% | ??% | ??% | ??% |
| Dokumentasi akademik | ??% | ??% | ??% | ??% | ??% |
| Presentasi & video demo | ??% | ??% | ??% | ??% | ??% |
| **Total AI** | | | | | **??%** *(harus jujur, tidak melebihi 50%)* |

---

## Pernyataan

Kami yang bertanda tangan di bawah ini menyatakan bahwa:

1. Matriks kontribusi di atas mencerminkan pekerjaan yang sesungguhnya kami lakukan.
2. Kami tidak mengarang, memalsukan, atau melebih-lebihkan kontribusi siapa pun.
3. Kami memahami seluruh isi laporan dan kode yang kami serahkan.
4. Penggunaan AI generatif telah diungkapkan secara jujur di `AI_USE_DECLARATION.md`.
5. Kode dasar dari `zee-312/Picksel` diakui sebagai karya orang lain dan bukan diklaim sebagai karya baru kami.

| Nama | NIM | Tanda Tangan | Tanggal |
|---|---|---|---|
| [Anggota 1] | [NIM] | | |
| [Anggota 2] | [NIM] | | |
| [Anggota 3] | [NIM] | | |
| [Anggota 4] | [NIM] | | |
