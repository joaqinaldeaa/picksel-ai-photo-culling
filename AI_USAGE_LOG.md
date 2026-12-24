# AI Usage Log — Picksel

This file documents every significant AI-assisted action taken during the development of Picksel, in chronological order.

---

## Development Log

| Date | Tool | Action | Artifact |
|---|---|---|---|
| 2026-12 | Claude (Anthropic) | Scaffolded FastAPI backend structure (endpoints, analyzer, db schema) | `backend/app/main.py`, `backend/app/analyzer.py`, `backend/app/db.py` |
| 2026-12 | Claude (Anthropic) | Scaffolded Next.js frontend components (UploadView, ReviewWorkspace, PhotoDetailModal) | `frontend/src/components/` |
| 2026-12 | Claude (Anthropic) | Drafted initial 24-feature CV extraction logic | `ml/features.py`, notebook cells |
| 2026-12 | Claude (Anthropic) | Assisted documentation drafting and language editing | `README.md`, `docs/ML_TRAINING_AND_DATASET.md`, `docs/ai_algorithm_flow.md` |
| 2026-12 | Claude (Anthropic) | Assisted debugging of Colab runtime errors (FileNotFoundError for metadata, ZIP Range fetch) | `ml/notebooks/picksel_ai_training_collab.ipynb` |
| 2026-12 | Claude (Anthropic) | Built full-dataset Colab training notebook for 10.073-photo KonIQ-10k run | `ml/notebooks/picksel_ai_training_collab.ipynb` |
| 2026-12 | Claude (Anthropic) | Assisted evaluation report and submission docs drafting | `docs/evaluation_for_report.md`, `docs/submission/PROJECT_REPORT_PKM.md` |

---

## Training Run Record

| Run | Notebook | Dataset | Colab Link | Result |
|---|---|---|---|---|
| Run 1 (2k sample) | `picksel_training_ai.ipynb` | KonIQ-10k stratified 2.000 photos | — | Ensemble test acc 96.67%, macro-F1 92.77% |
| **Run 2 (full 10k)** | `picksel_ai_training_collab.ipynb` | **KonIQ-10k full 10.073 photos** | [Open in Colab](https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q) | **Ensemble test acc 96.98%, macro-F1 89.60%, exact-match 85.65%** |

---

## What AI Was NOT Used For

- **Label annotation** — 5 labels derived from KonIQ-10k MOS quantiles (mathematical rules, not AI decisions)
- **Evaluation numbers** — all metrics come from actual notebook output
- **Model hyperparameter decisions** — based on experimental results, not AI suggestions
- **Final keep/reject culling decisions** — always made by the photographer
