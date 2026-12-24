# Contributorship Statement — Picksel

**Proyek:** Picksel — AI-Assisted Photo Culling Web Application
**Mata Kuliah:** COMP6892051 — Artificial Intelligence

---

## Pembagian Kontribusi Tim

| Peran | Artefak Utama | Keterangan |
|---|---|---|
| **Dataset & Label Derivation** | `ml/notebooks/picksel_ai_training_collab.ipynb` (Bagian 2–3), `ml/reports/dataset_provenance.json`, kuantil label | Unduh & verifikasi metadata KonIQ-10k dari DaRUS; turunkan 5 label dari kuantil MOS populasi penuh; dokumentasi checksum |
| **ML Pipeline & Colab Training** | `ml/notebooks/picksel_ai_training_collab.ipynb` (Bagian 4–10), `ml/models/best_model.joblib`, `ml/models/browser_model_weights.json` | Implementasi 24 fitur CV, SafeMultiLabelClassifier, EnsembleMultiLabel, threshold tuning; eksekusi training 10.073 foto di Google Colab |
| **Backend (FastAPI)** | `backend/app/main.py`, `backend/app/analyzer.py`, `backend/app/db.py`, `backend/tests/` | REST API endpoint, multiprocessing analysis service, SQLite WAL, 500-photo benchmark |
| **Frontend (Next.js)** | `frontend/src/app/page.tsx`, `frontend/src/components/`, `frontend/src/lib/engine/` | Dual-theme UI, MediaPipe blink detection, dHash burst grouping, XMP sidecar export, keyboard shortcuts, IndexedDB storage |
| **UI/UX Design** | `docs/design/DESIGN_PROCESS.md`, `docs/design/lofi/`, `docs/design/hifi/` | Low-fidelity wireframes → high-fidelity UI; visual identity; Optical Aperture-Pixel favicon |
| **Dokumentasi & Laporan** | `README.md`, `docs/ML_TRAINING_AND_DATASET.md`, `docs/ai_algorithm_flow.md`, `docs/submission/`, `docs/evaluation_for_report.md` | Technical documentation, PKM report, evaluation summary, ethics declaration |
| **QA & Testing** | `backend/tests/test_api.py`, `backend/tests/benchmark_500.py`, `ml/tests/`, `frontend/` TypeScript check | End-to-end test suite, ML pipeline tests, latency benchmark, build verification |

---

## Catatan

- Seluruh anggota tim berkontribusi dalam tinjauan kode (*code review*) dan audit akhir sebelum submission.
- Notebook training ([Google Colab](https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q)) bersifat publik dan dapat dijalankan ulang oleh siapa pun untuk memverifikasi angka evaluasi.
- Pembagian kontribusi di atas mencerminkan tanggung jawab utama; overlap antar peran adalah wajar dalam proyek kolaboratif.
