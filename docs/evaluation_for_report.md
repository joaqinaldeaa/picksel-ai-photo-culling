# Picksel — Evaluation Summary for Course Report

*Results from Google Colab training run on the full KonIQ-10k population (10.073 photos). All numbers come from the actual run — zero fabricated.*

---

## 1. Dataset Overview

| Metric | Value |
|---|---|
| Dataset | KonIQ-10k (CC-BY 4.0) — University of Konstanz |
| DOI | [`10.18419/DARUS-2435`](https://doi.org/10.18419/DARUS-2435) |
| Total photos used | **10.073** (entire population, no sampling) |
| Human quality ratings | >1,2 juta (1.459 penilai, avg 107 ratings/photo) |
| Group split key | `deep_feature` (200 VGG-16 semantic clusters) |
| Random seed | 42 |
| Training notebook | [`ml/notebooks/picksel_ai_training_collab.ipynb`](../ml/notebooks/picksel_ai_training_collab.ipynb) |

## 2. Train / Val / Test Split

| Split | Photos | % | Role |
|---|---:|---:|---|
| Train | 6.344 | 63,0% | Model fitting |
| Val | 1.743 | 17,3% | Model selection + threshold tuning |
| **Test (Held-Out)** | **1.986** | **19,7%** | **Final evaluation — never seen during training** |
| **Total** | **10.073** | 100% | Full KonIQ-10k population |

---

## 3. Model Comparison

### Val Set Performance (n = 1.743)

| Model | Val Accuracy | Val Macro-F1 | Note |
|---|---:|---:|---|
| Random Forest | 97,02% | 86,09% | Highest individual val accuracy |
| **EnsembleMultiLabel** | **96,65%** | **86,49%** | **Selected — deployed to FastAPI backend** |
| HistGradientBoosting | 96,19% | 86,20% | |
| SVM RBF | 95,46% | 75,32% | |
| Logistic Regression | 92,35% | 76,78% | Active in Vercel browser engine (JSON weights) |

### Ensemble — Test Set Metrics (n = 1.986)

| Metric | Value |
|---|---:|
| Overall Accuracy | **96,98%** |
| Macro-F1 | **89,60%** |
| Exact-Match Accuracy | **85,65%** |

---

## 4. Per-Class Test Metrics — EnsembleMultiLabel (n = 1.986)

| Label | Precision | Recall | F1-Score | Accuracy | Support |
|---|---:|---:|---:|---:|---:|
| `underexposed` | 99,53% | 99,07% | **99,30%** | 99,70% | 432 |
| `off_center` | 97,73% | 100,00% | **98,85%** | 99,90% | 86 |
| `overexposed` | 94,53% | 96,64% | **95,57%** | 98,79% | 268 |
| `blur` | 92,93% | 93,96% | **93,44%** | 97,58% | 364 |
| `poor_quality` | 64,04% | 57,97% | **60,85%** | 88,92% | 295 |

---

## 5. Run 2k vs Run 10k — Comparison

We ran the same pipeline twice on KonIQ-10k:

| | Run 2k | Run 10k (Reported) |
|---|---:|---:|
| Photos total | 2.000 | **10.073** |
| Train / Val / Test | 1.266 / 368 / 366 | **6.344 / 1.743 / 1.986** |
| Test `off_center` support | **7** (unreliable) | **86** |
| Test `poor_quality` support | 86 | **295** |
| Test Accuracy | 96,67% | **96,98%** |
| Test Macro-F1 | 92,77% | 89,60% |
| Test Exact-Match | 84,97% | **85,65%** |
| Label quantiles from | 2k sample (biased) | **Full 10k population** |

**Key insight:** The 2k run shows Macro-F1 92,77% — inflated by the tiny `off_center` test set (n=7) giving an artificial F1=100%. The 10k run with n=86 for `off_center` is statistically reliable. The drop in Macro-F1 is a correction, not regression.

---

## 6. Honest Limitations

1. **`poor_quality` F1 = 60,85%** — lowest class. MOS (human quality score) in KonIQ-10k reflects subjective aesthetic perception that 24 CV features cannot fully capture. The model cannot distinguish intentionally lo-fi or grainy photography from accidental poor quality.
2. **`off_center` threshold (0.27)** — a fixed geometric rule. Intentional negative-space or rule-of-thirds compositions may be flagged. Photographers should use `Bebas` composition mode or the Override button.
3. **No cross-dataset validation** — evaluated only on KonIQ-10k held-out test; real-world photographer photos may differ in distribution.
4. **Human override always wins** — every AI flag can be corrected individually or in bulk via the Picksel interface.
