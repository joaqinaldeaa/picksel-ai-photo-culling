# Picksel — Dataset Summary Report

*Auto-generated from full KonIQ-10k population (10.073 photos), seed 42.*

---

## Dataset: KonIQ-10k (CC-BY 4.0)

| Field | Value |
|---|---|
| Total photos | **10.073** |
| Resolution | 1024×768 px |
| Human raters | **1.459** |
| Quality votes | >1,2 juta |
| DOI | [10.18419/DARUS-2435](https://doi.org/10.18419/DARUS-2435) |
| License | CC-BY 4.0 |

## Split (GroupShuffleSplit by `deep_feature`, seed 42)

| Split | Photos | % |
|---|---:|---:|
| Train | **6.344** | 63,0% |
| Val | **1.743** | 17,3% |
| Test (held-out) | **1.986** | 19,7% |
| **Total** | **10.073** | 100% |

## Ensemble Test-Set Results

| Metric | Value |
|---|---:|
| Overall Accuracy | **96,98%** |
| Macro-F1 | **89,60%** |
| Exact-Match | **85,65%** |

## Label Distribution (Test Set, n = 1.986)

| Label | Support | % |
|---|---:|---:|
| `underexposed` | 432 | 21,8% |
| `blur` | 364 | 18,3% |
| `poor_quality` | 295 | 14,9% |
| `overexposed` | 268 | 13,5% |
| `off_center` | 86 | 4,3% |

*Full training reproducible at: https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q*
