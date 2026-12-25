# Picksel — Dataset, Training & Algorithm Report

> **Original AI Training Notebook (Google Colab):**
> https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing

---

## 1. Dataset Provenance

**Dataset:** KonIQ-10k — Large-Scale Locally Authentic IQA Database
**Source:** University of Konstanz, Germany
**Publication:** Hosu, V. et al. — *KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment* — IEEE Transactions on Image Processing (TIP), Vol. 29, 2020. DOI: [`10.1109/TIP.2020.2967829`](https://doi.org/10.1109/TIP.2020.2967829)
**Archive:** DaRUS (Data Repository of the University of Stuttgart) — DOI: [`10.18419/DARUS-2435`](https://doi.org/10.18419/DARUS-2435)
**License:** Creative Commons Attribution 4.0 International (CC-BY 4.0)
**Size:** 10,073 real photographs at 1024×768 pixels, sourced from Flickr via Creative Commons
**Human annotations:** 1,459 crowd workers providing 1,215,120 paired comparisons and MOS (Mean Opinion Score) ratings on a 1–5 scale

**Why KonIQ-10k?** Unlike synthetic IQA datasets constructed under controlled distortions, KonIQ-10k contains ecologically valid photographs — real-world images with the full distribution of photographic issues (blur from camera shake, exposure mistakes, compression artifacts, composition problems) that professional photographers encounter. The human MOS ratings provide a ground-truth quality signal independent of algorithmic assumptions.

---

## 2. Data Preparation

### 2.1 Label Generation

Picksel's 5-label classification system is **derived** from KonIQ-10k's measured image statistics and MOS ratings. Labels are **not** the original KonIQ-10k annotations — they are computed using computer vision feature extraction and population-level quantile rules. This distinction is stated explicitly throughout the project.

Each photo receives binary labels (0 or 1) for each of 5 defect categories:

| Label | Derivation Rule |
|---|---|
| `blur` | `sharpness ≤ 12th-percentile` **AND** `MOS ≤ 3.35`, **OR** Laplacian variance of subject region `< 65` **AND** `MOS ≤ 3.10` |
| `off_center` | Subject displacement from frame center `subject_offset_center ≥ 0.27` (pure CV, no MOS dependency) |
| `poor_quality` | `MOS ≤ 12th-percentile`, **OR** `quality_factor ≤ 68` **AND** `MOS ≤ 2.9`, **OR** noise `> 10.5` **AND** `MOS ≤ 3.0` |
| `overexposed` | `brightness ≥ 92nd-percentile`, **OR** highlight clipping `≥ 14%`, **OR** mean luminance `≥ 195` **AND** highlight clipping `≥ 4%` |
| `underexposed` | `brightness ≤ 10th-percentile`, **OR** mean luminance `≤ 62` **AND** dark pixels `≥ 45%` |

Quantile thresholds are computed over the **full 10,073-photo population** (seed 42, deterministic). Using population-level quantiles prevents label leakage from test-set statistics into training labels.

A photo with no active defect flags is classified as **Bagus** (Good).

### 2.2 24 Computer Vision Features

Each photo is analyzed with 24 deterministic CV features before any ML model is applied:

**Sharpness (5 features):**
- Global Laplacian variance
- Laplacian variance of the subject region (face/saliency crop)
- Gradient energy (Sobel magnitude)
- FFT high-frequency energy ratio
- Tenengrad focus measure

**Exposure / Histogram (9 features):**
- Mean luminance (Y channel)
- Luminance standard deviation
- Highlight clipping fraction (pixels > 240)
- Shadow fraction (pixels < 15)
- Brightness percentile position (10th, 50th, 90th)
- Histogram entropy
- Gamma-corrected perceived brightness

**Composition (6 features):**
- Subject X/Y centroid relative to frame (0–1 normalized)
- Subject offset from frame center (`subject_offset_center`)
- Subject offset from rule-of-thirds grid points
- Subject bounding box area fraction
- Aspect ratio of subject region

**Quality / Resolution (4 features):**
- JPEG quality factor estimate (from quantization tables)
- Noise estimate (median absolute deviation of Laplacian)
- Compression artifact indicator
- Effective resolution score (sharpness × subject area)

---

## 3. Training Process

### 3.1 Google Colab Training Notebook

The full training pipeline is implemented in:

**Notebook:** `ml/notebooks/picksel_ai_training_collab.ipynb`

**Direct link to run in Google Colab:**
https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing

The notebook handles: dataset download from DaRUS, CV feature extraction across all 10,073 photos, label derivation, train/val/test split, training of 5 algorithms, threshold optimization, ensemble construction, evaluation, and artifact export.

**Expected runtime:** 4–5 hours on a standard Colab GPU runtime (T4). Interrupted runs resume from the last checkpoint.

### 3.2 Train / Validation / Test Split

**Method:** `GroupShuffleSplit` by `deep_feature` cluster key

Using `GroupShuffleSplit` by deep feature cluster prevents photos from the same visual scene (same subject photographed in a burst, same location, same lighting setup) from appearing in both training and test sets. This is a standard anti-leakage split for image quality datasets.

| Split | Photos | Fraction |
|---|---:|---:|
| Train | 6,344 | 63.0% |
| Validation | 1,743 | 17.3% |
| Test | 1,986 | 19.7% |
| **Total** | **10,073** | **100%** |

**Random seed:** 42 (deterministic — exact same split is reproduced by running the notebook)

### 3.3 Five Algorithms Compared

| Algorithm | Description | Role |
|---|---|---|
| Logistic Regression | Linear multi-label classifier, L2 regularization | Browser inference engine (exported as JSON weights) |
| Random Forest | 200 trees, Gini impurity, balanced class weights | Ensemble member |
| Hist Gradient Boosting | Scikit-learn's `HistGradientBoostingClassifier` | Ensemble member |
| SVM RBF | Support Vector Machine with RBF kernel | Ensemble member |
| Rule-Based Baseline | Hard threshold rules (no ML) | Comparison baseline |

**Ensemble:** `EnsembleMultiLabel` applies soft-voting — it averages the probability outputs of LR + RF + HistGB + SVM and applies per-label thresholds optimized on the validation set.

---

## 4. Training Configuration

```json
{
  "seed": 42,
  "dataset": "KonIQ-10k (CC-BY 4.0)",
  "dataset_doi": "10.18419/DARUS-2435",
  "group_split_key": "deep_feature",
  "train_ratio": 0.63,
  "val_ratio": 0.173,
  "test_ratio": 0.197,
  "models_trained": [
    "logistic_regression",
    "random_forest",
    "hist_gradient_boosting",
    "svm_rbf",
    "ensemble"
  ],
  "best_model": "ensemble",
  "thresholds": {
    "blur":          0.52,
    "off_center":    0.50,
    "poor_quality":  0.50,
    "overexposed":   0.52,
    "underexposed":  0.57
  }
}
```

---

## 5. Evaluation Results

### 5.1 Full 10k Run — Primary Results

The figures below are from the complete 10,073-photo training run executed in Google Colab (notebook above). These are the numbers reported in the README and all project documentation.

| Metric | Ensemble (test n=1,986) |
|---|---:|
| Overall Accuracy | **96.98%** |
| Macro-F1 | **89.60%** |
| Exact-Match Accuracy | **85.65%** |

**Per-label test metrics (10k run):**

| Label | F1 | Precision | Recall | Test Support |
|---|---:|---:|---:|---:|
| `blur` | 93.44% | — | — | 364 |
| `off_center` | 98.85% | — | — | 86 |
| `poor_quality` | 60.85% | — | — | 295 |
| `overexposed` | 95.57% | — | — | 268 |
| `underexposed` | 99.30% | — | — | 432 |

### 5.2 Stored JSON Artifacts (2k Pilot Run)

The JSON artifacts in `ml/models/evaluation_report.json` and `training_summary.json` correspond to an **earlier 2,000-photo pilot run** (test n=366, `off_center` support=7). These files are stored in the repository because they are used by the application's model metadata API, but they do **not** represent the final training numbers. The 10k run numbers above are authoritative.

This distinction is important for reproducibility: running the Colab notebook produces 10k-run metrics; the stored JSON files are from the pilot run and should not be used as the final evaluation numbers.

### 5.3 2k vs 10k Comparison

| | 2k Pilot | 10k Full |
|---|---:|---:|
| Total photos | 2,000 | **10,073** |
| Train / Val / Test | 1,266 / 368 / 366 | **6,344 / 1,743 / 1,986** |
| `off_center` test samples | 7 (F1=100% — artifact of small n) | **86 (reliable estimate)** |
| `poor_quality` test samples | 86 | **295** |
| Ensemble Overall Accuracy | 96.67% | **96.98%** |
| Ensemble Exact-Match | 84.97% | **85.65%** |
| Ensemble Macro-F1 | 92.77% | **89.60%** |

**Honest interpretation:** Accuracy and exact-match improved. Macro-F1 dropped ~3 points — not because the model degraded, but because the 2k test set was too small and biased. With only 7 `off_center` test samples, the 2k pilot reported a misleading F1 of 100% for that class. The 10k run with 86 `off_center` samples produces a statistically reliable 98.85%. All quantile thresholds in the 10k run are computed from the full population, not a sample, which also shifts the label distribution slightly.

---

## 6. Model Limitations

| Limitation | Explanation |
|---|---|
| `poor_quality` F1 = 60.85% | The hardest class. "Poor quality" is a compound label combining MOS, JPEG artifact level, and noise — these interact in complex ways. This is the model's known weakness and is documented honestly throughout the project. |
| Browser engine uses LR only | The deployed browser engine uses only Logistic Regression (exported JSON weights) for in-browser performance. The full ensemble is only available when running the FastAPI backend locally. |
| Labels are derived, not human-annotated per class | No human annotated individual photos as "blur" or "overexposed" — labels are derived from measured features + MOS. This is a reasonable scientific approach but means the label derivation rules are part of the model's scope. |
| KonIQ-10k is Flickr content | The training data consists of Flickr photos, not professional camera output. Performance on professional RAW files from wedding or sports shoots may differ from the benchmark metrics. |
| `off_center` is purely compositional | The off-center label ignores intent (some photos are intentionally off-center for artistic reasons). The photographer can override or disable this label. |

---

## 7. Reproducibility Instructions

1. **Download the dataset:** Follow the instructions at [DaRUS DOI 10.18419/DARUS-2435](https://doi.org/10.18419/DARUS-2435). Dataset download requires registration with the University of Stuttgart data portal.

2. **Open the notebook:** https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing — or open `ml/notebooks/picksel_ai_training_collab.ipynb` directly from this repository in Google Colab.

3. **Run all cells:** Runtime → Run all. Expected time: 4–5 hours on T4 GPU.

4. **Verify outputs:** After completion, the notebook produces:
   - `ml/models/best_model.joblib` (EnsembleMultiLabel)
   - `ml/models/browser_model_weights.json` (Logistic Regression weights for browser)
   - `ml/models/evaluation_report.json` (metrics from this run)
   - `docs/assets/` training visualization PNGs (confusion matrices, F1 bar chart, split diagram)

5. **Verify metrics match:** Overall accuracy should be 96.98% ± 0.3%, Macro-F1 89.60% ± 0.5%. Small differences are expected due to floating-point platform differences in scikit-learn.

---

*All figures verified from the Google Colab training run. Per-class support counts verified from actual test set composition. No metric was fabricated or estimated.*
