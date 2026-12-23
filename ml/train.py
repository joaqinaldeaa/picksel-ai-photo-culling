"""Multi-label model training & cross-validation script for Picksel.

Trains and compares:
  1. Baseline: explainable rule-based threshold detector (``RuleBasedDetector``)
  2. Logistic Regression / Random Forest / HistGradientBoosting / SVM (RBF)
  3. Ensemble: ``EnsembleMultiLabel`` soft-voting average of the four ML models
  4. Optional MobileNetV2 transfer learning (``--include-mobilenet``, requires PyTorch)

Per-label decision thresholds are optimised on the validation split (maximising
per-label F1) and stored in the saved bundle so inference reproduces training
behaviour. The same pipeline powers the canonical Google Colab training
notebook ``ml/notebooks/picksel_training_ai.ipynb`` (KonIQ-10k).

Uses K-fold cross-validation grouped by ``session_id`` on train+val (falling back
to standard K-fold only when fewer than ``k`` sessions exist), fixed random seed,
selects the best model by validation Macro-F1 (tie-break by element-wise accuracy),
and saves all model bundles plus ``best_model.joblib`` to ``ml/models/``.

Usage:
  python -m ml.train --seed 42
"""

from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import GroupKFold, KFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

from ml import config
from ml.baseline import RuleBasedDetector
from ml.features import FEATURE_NAMES, extract_features_with_context
from ml.image_io import CorruptImageError, load_image_rgb, read_labels_csv
from ml.modeling import (
    EnsembleMultiLabel,
    SafeMultiLabelClassifier,
    predict_bundle_probabilities,
)

LOGGER = logging.getLogger(__name__)


def extract_split_matrices(
    rows: list[dict[str, str]],
    data_dir: Path,
) -> tuple[np.ndarray, np.ndarray, list[dict[str, str]]]:
    """Extract feature matrix ``X`` and multi-label target matrix ``y`` from split rows."""
    vectors: list[np.ndarray] = []
    targets: list[list[int]] = []
    kept_rows: list[dict[str, str]] = []

    for row in rows:
        img_path = data_dir / row["filepath"]
        try:
            rgb = load_image_rgb(img_path)
        except CorruptImageError as exc:
            LOGGER.warning("Skipping corrupt/unreadable image during feature extraction: %s", exc)
            continue
        ctx = extract_features_with_context(rgb, histogram_bins=16)
        vectors.append(ctx["vector"])
        targets.append([int(row[col]) for col in config.LABEL_COLUMNS])
        kept_rows.append(row)

    if not vectors:
        return (
            np.zeros((0, len(FEATURE_NAMES)), dtype=np.float64),
            np.zeros((0, len(config.LABEL_COLUMNS)), dtype=int),
            [],
        )
    return np.vstack(vectors), np.asarray(targets, dtype=int), kept_rows


def compute_multilabel_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, Any]:
    """Compute per-class P/R/F1, macro/micro F1, element accuracy, and exact-match accuracy."""
    y_t = np.asarray(y_true, dtype=int)
    y_p = np.asarray(y_pred, dtype=int)
    if y_t.size == 0:
        return {
            "overall_accuracy": 0.0,
            "exact_match_accuracy": 0.0,
            "macro_f1": 0.0,
            "micro_f1": 0.0,
            "per_class": {},
        }

    per_class: dict[str, dict[str, float | int]] = {}
    f1_values: list[float] = []
    for idx, label in enumerate(config.LABEL_COLUMNS):
        yt = y_t[:, idx]
        yp = y_p[:, idx]
        p = float(precision_score(yt, yp, zero_division=0))
        r = float(recall_score(yt, yp, zero_division=0))
        f1 = float(f1_score(yt, yp, zero_division=0))
        acc = float(accuracy_score(yt, yp))
        support = int(yt.sum())
        per_class[label] = {
            "precision": round(p, 4),
            "recall": round(r, 4),
            "f1": round(f1, 4),
            "accuracy": round(acc, 4),
            "support": support,
        }
        f1_values.append(f1)

    overall_acc = float((y_t == y_p).mean())
    exact_match = float(np.all(y_t == y_p, axis=1).mean())
    macro_f1 = float(np.mean(f1_values))
    micro_f1 = float(f1_score(y_t.ravel(), y_p.ravel(), zero_division=0))

    return {
        "overall_accuracy": round(overall_acc, 4),
        "exact_match_accuracy": round(exact_match, 4),
        "macro_f1": round(macro_f1, 4),
        "micro_f1": round(micro_f1, 4),
        "per_class": per_class,
    }


def _build_candidate_models(seed: int) -> dict[str, Any]:
    """Build 5 candidate multi-label models: Rule Baseline, Logistic Regression, RF, HistGB, and SVM."""
    lr_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            (
                "clf",
                LogisticRegression(
                    C=1.5,
                    max_iter=1000,
                    class_weight="balanced",
                    random_state=seed,
                ),
            ),
        ]
    )

    rf_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            (
                "clf",
                RandomForestClassifier(
                    n_estimators=220,
                    max_depth=14,
                    min_samples_leaf=2,
                    class_weight="balanced_subsample",
                    random_state=seed,
                    n_jobs=-1,
                ),
            ),
        ]
    )

    hgb_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            (
                "clf",
                HistGradientBoostingClassifier(
                    max_iter=180,
                    max_depth=6,
                    learning_rate=0.06,
                    min_samples_leaf=10,
                    l2_regularization=1.0,
                    class_weight="balanced",
                    random_state=seed,
                ),
            ),
        ]
    )

    svm_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            (
                "clf",
                SVC(
                    C=2.0,
                    kernel="rbf",
                    gamma="scale",
                    class_weight="balanced",
                    probability=True,
                    random_state=seed,
                ),
            ),
        ]
    )

    return {
        "baseline_rule": RuleBasedDetector(feature_names=FEATURE_NAMES),
        "logistic_regression": SafeMultiLabelClassifier(lr_pipe),
        "random_forest": SafeMultiLabelClassifier(rf_pipe),
        "hist_gradient_boosting": SafeMultiLabelClassifier(hgb_pipe),
        "svm_rbf": SafeMultiLabelClassifier(svm_pipe),
    }


def export_browser_model_weights(
    lr_bundle: dict[str, Any],
    out_path: Path,
    metadata: dict[str, Any] | None = None,
) -> Path:
    """Export trained Logistic Regression (StandardScaler + linear weights) as compact JSON for Browser TS."""
    model: SafeMultiLabelClassifier = lr_bundle["model"]
    classifiers: dict[str, Any] = {}
    for col_idx, label in enumerate(config.LABEL_COLUMNS):
        est = model.estimators_[col_idx]
        if isinstance(est, Pipeline):
            imp = est.named_steps["imputer"]
            scaler = est.named_steps["scaler"]
            clf = est.named_steps["clf"]
            classes = [int(c) for c in clf.classes_]
            sign = 1.0 if (len(classes) >= 2 and classes[1] == 1) else -1.0
            classifiers[label] = {
                "type": "logistic",
                "medians": [round(float(v), 6) for v in imp.statistics_],
                "mean": [round(float(v), 6) for v in scaler.mean_],
                "scale": [round(float(v if abs(v) > 1e-12 else 1.0), 6) for v in scaler.scale_],
                "coef": [round(float(v) * sign, 6) for v in clf.coef_[0]],
                "intercept": round(float(clf.intercept_[0]) * sign, 6),
            }
        else:
            const_val = int(model.classes_per_label_[col_idx][0])
            classifiers[label] = {"type": "constant", "constant": const_val}

    payload = {
        "model_name": "logistic_regression_koniq10k",
        "model_version": lr_bundle.get("model_version", "logistic_regression_v1"),
        "feature_names": list(FEATURE_NAMES),
        "label_columns": list(config.LABEL_COLUMNS),
        "metadata": metadata or {},
        "classifiers": classifiers,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    return out_path


def optimize_thresholds(
    y_true: np.ndarray,
    probs: np.ndarray,
) -> list[float]:
    """Grid-search the decision threshold per label that maximises F1 on validation data."""
    y_t = np.asarray(y_true, dtype=int)
    grid = np.round(np.arange(0.05, 0.96, 0.01), 2)
    thresholds: list[float] = []
    for idx in range(y_t.shape[1]):
        yt = y_t[:, idx]
        if yt.sum() == 0 or (yt == 0).sum() == 0:
            thresholds.append(0.5)
            continue
        best_t, best_f1 = 0.5, -1.0
        for t in grid:
            yp = (probs[:, idx] >= t).astype(int)
            tp = int(((yp == 1) & (yt == 1)).sum())
            fp = int(((yp == 1) & (yt == 0)).sum())
            fn = int(((yp == 0) & (yt == 1)).sum())
            denom = 2 * tp + fp + fn
            f1 = (2 * tp / denom) if denom > 0 else 0.0
            if f1 > best_f1:
                best_f1, best_t = f1, float(t)
        thresholds.append(best_t)
    return thresholds


def export_model_metadata(
    bundle: dict[str, Any],
    thresholds: list[float],
    metrics: dict[str, Any],
    dataset: str,
    dataset_doi: str,
    split_counts: dict[str, int],
    out_path: Path,
) -> Path:
    """Write ml/models/model_metadata.json describing the selected best model bundle."""
    payload = {
        "model_name": bundle["model_name"],
        "model_version": bundle.get("model_version", f"{bundle['model_name']}_v1"),
        "picksel_integration": "best_model.joblib",
        "feature_count": len(bundle.get("feature_names", FEATURE_NAMES)),
        "label_columns": bundle.get("label_columns", list(config.LABEL_COLUMNS)),
        "thresholds": thresholds,
        "seed": bundle.get("seed", config.RANDOM_SEED),
        "dataset": dataset,
        "dataset_doi": dataset_doi,
        "train_samples": split_counts.get("train", 0),
        "val_samples": split_counts.get("val", 0),
        "test_samples": split_counts.get("test", 0),
        "val_overall_accuracy": metrics.get("overall_accuracy"),
        "val_macro_f1": metrics.get("macro_f1"),
        "test_overall_accuracy": None,
        "test_macro_f1": None,
        "test_per_class": None,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    return out_path


def _run_cross_validation(
    model_name: str,
    seed: int,
    X_cv: np.ndarray,
    y_cv: np.ndarray,
    groups: list[str],
    n_splits: int = 5,
) -> dict[str, float]:
    """Run session-grouped cross-validation on train+val when enough sessions exist."""
    n_samples = X_cv.shape[0]
    if n_samples < 4:
        return {"cv_folds": 0, "cv_macro_f1": 0.0, "cv_overall_accuracy": 0.0}

    unique_groups = sorted(set(groups))
    if len(unique_groups) >= 2:
        k = min(n_splits, len(unique_groups))
        splitter = GroupKFold(n_splits=k)
        splits = list(splitter.split(X_cv, y_cv, groups=groups))
    else:
        k = min(n_splits, n_samples)
        splitter = KFold(n_splits=k, shuffle=True, random_state=seed)
        splits = list(splitter.split(X_cv, y_cv))

    fold_f1: list[float] = []
    fold_acc: list[float] = []

    for train_idx, val_idx in splits:
        candidates = _build_candidate_models(seed)
        model = candidates[model_name]
        if isinstance(model, RuleBasedDetector):
            probs = model.predict_proba_matrix(X_cv[val_idx])
        else:
            model.fit(X_cv[train_idx], y_cv[train_idx])
            probs = model.predict_proba_matrix(X_cv[val_idx])
        preds = (probs >= 0.5).astype(int)
        metrics = compute_multilabel_metrics(y_cv[val_idx], preds)
        fold_f1.append(metrics["macro_f1"])
        fold_acc.append(metrics["overall_accuracy"])

    return {
        "cv_folds": len(splits),
        "cv_macro_f1": round(float(np.mean(fold_f1)), 4),
        "cv_overall_accuracy": round(float(np.mean(fold_acc)), 4),
    }


def _train_optional_mobilenet(
    train_rows: list[dict[str, str]],
    val_rows: list[dict[str, str]],
    data_dir: Path,
    models_dir: Path,
    seed: int,
    epochs: int = 5,
) -> dict[str, Any] | None:
    """Optional PyTorch MobileNetV2 transfer learning head for 'poor_quality'."""
    try:
        import torch
        import torch.nn as nn
        from torch.utils.data import DataLoader, TensorDataset
        from torchvision import models, transforms
    except ImportError:
        LOGGER.warning("PyTorch/torchvision not installed; skipping optional MobileNetV2 model.")
        return None

    torch.manual_seed(seed)
    preprocess = transforms.Compose(
        [
            transforms.ToPILImage(),
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )

    def _load_tensors(rows: list[dict[str, str]]) -> tuple[torch.Tensor, torch.Tensor]:
        xs, ys = [], []
        for r in rows:
            try:
                rgb = load_image_rgb(data_dir / r["filepath"])
            except CorruptImageError:
                continue
            xs.append(preprocess(rgb))
            ys.append(float(r["poor_quality"]))
        return torch.stack(xs), torch.tensor(ys, dtype=torch.float32)

    X_tr, y_tr = _load_tensors(train_rows)
    X_va, y_va = _load_tensors(val_rows) if val_rows else (X_tr, y_tr)

    backbone = models.mobilenet_v2(weights=models.MobileNet_V2_Weights.DEFAULT)
    for param in backbone.features.parameters():
        param.requires_grad = False
    backbone.classifier[1] = nn.Linear(backbone.last_channel, 1)

    optimizer = torch.optim.Adam(backbone.classifier.parameters(), lr=1e-3)
    loss_fn = nn.BCEWithLogitsLoss()
    loader = DataLoader(TensorDataset(X_tr, y_tr), batch_size=16, shuffle=True)

    backbone.train()
    for _ in range(epochs):
        for bx, by in loader:
            optimizer.zero_grad()
            logits = backbone(bx).reshape(-1)
            loss = loss_fn(logits, by)
            loss.backward()
            optimizer.step()

    backbone.eval()
    with torch.no_grad():
        val_probs = torch.sigmoid(backbone(X_va).reshape(-1)).numpy()
    val_preds = (val_probs >= 0.5).astype(int)
    val_f1 = float(f1_score(y_va.numpy().astype(int), val_preds, zero_division=0))

    torch_path = models_dir / "mobilenetv2_poor_quality.pt"
    torch.save({"state_dict": backbone.state_dict(), "val_f1_poor_quality": val_f1}, torch_path)
    return {"model_path": str(torch_path), "val_f1_poor_quality": round(val_f1, 4)}


def train_models(
    splits_dir: Path = config.SPLITS_DIR,
    data_dir: Path = config.DATA_DIR,
    models_dir: Path = config.MODELS_DIR,
    seed: int = config.RANDOM_SEED,
    cv_folds: int = 5,
    include_mobilenet: bool = False,
) -> dict[str, Any]:
    """Train all multi-label models, compare via CV + val, and save the best artifact."""
    train_csv = splits_dir / "train.csv"
    val_csv = splits_dir / "val.csv"
    if not train_csv.is_file():
        raise FileNotFoundError(
            f"Missing {train_csv}. Run 'python -m ml.split_dataset' on labeled photos first."
        )

    train_rows = read_labels_csv(train_csv)
    val_rows = read_labels_csv(val_csv) if val_csv.is_file() else []
    if not train_rows:
        raise ValueError("train.csv is empty. Add and label real photos in ml/data/raw/ before training.")

    X_train, y_train, train_kept = extract_split_matrices(train_rows, data_dir)
    X_val, y_val, val_kept = extract_split_matrices(val_rows, data_dir) if val_rows else (
        np.zeros((0, len(FEATURE_NAMES))),
        np.zeros((0, len(config.LABEL_COLUMNS)), dtype=int),
        [],
    )

    if X_train.shape[0] == 0:
        raise ValueError("No readable training images found.")

    # Combine train + val for K-fold CV comparison.
    X_cv = np.vstack([X_train, X_val]) if X_val.shape[0] > 0 else X_train
    y_cv = np.vstack([y_train, y_val]) if y_val.shape[0] > 0 else y_train
    cv_groups = [r["session_id"] or "default" for r in (train_kept + val_kept)]

    models_dir.mkdir(parents=True, exist_ok=True)
    candidates = _build_candidate_models(seed)

    results: dict[str, dict[str, Any]] = {}
    bundles: dict[str, dict[str, Any]] = {}

    for name, model in candidates.items():
        cv_stats = _run_cross_validation(name, seed, X_cv, y_cv, cv_groups, n_splits=cv_folds)

        # Fit on train split first to measure held-out val performance cleanly.
        if not isinstance(model, RuleBasedDetector):
            model.fit(X_train, y_train)

        bundle = {
            "model_name": name,
            "model_version": f"{name}_v1",
            "feature_names": list(FEATURE_NAMES),
            "label_columns": list(config.LABEL_COLUMNS),
            "seed": seed,
            "model": model,
            "cv_metrics": cv_stats,
        }
        # Store the train-only fitted model so we can build the ensemble from it.
        bundle["_train_fitted_model"] = model

        thresholds = [0.5] * len(config.LABEL_COLUMNS)
        if X_val.shape[0] > 0:
            val_probs = predict_bundle_probabilities(bundle, X_val)
            thresholds = optimize_thresholds(y_val, val_probs)
            val_preds = (val_probs >= np.asarray(thresholds)[None, :]).astype(int)
            val_metrics = compute_multilabel_metrics(y_val, val_preds)
        else:
            val_metrics = {
                "overall_accuracy": cv_stats["cv_overall_accuracy"],
                "exact_match_accuracy": 0.0,
                "macro_f1": cv_stats["cv_macro_f1"],
                "micro_f1": 0.0,
                "per_class": {},
            }

        bundle["val_metrics"] = val_metrics
        bundle["thresholds"] = thresholds

        # Refit final artifact on train + val (never touches test!) before saving.
        if X_val.shape[0] > 0 and not isinstance(model, RuleBasedDetector):
            final_model = _build_candidate_models(seed)[name]
            final_model.fit(X_cv, y_cv)
            bundle["model"] = final_model

        artifact_path = models_dir / f"{name}.joblib"
        joblib.dump(bundle, artifact_path)
        bundles[name] = bundle
        results[name] = {
            "artifact_path": str(artifact_path),
            "cv_metrics": cv_stats,
            "val_metrics": val_metrics,
            "thresholds": thresholds,
        }

    ensemble_member_names = [
        "logistic_regression",
        "random_forest",
        "hist_gradient_boosting",
        "svm_rbf",
    ]
    available_members = [n for n in ensemble_member_names if n in bundles]
    if len(available_members) >= 2:
        ens_train_model = EnsembleMultiLabel(
            [bundles[n]["_train_fitted_model"] for n in available_members]
        )
        ens_final_model = EnsembleMultiLabel([bundles[n]["model"] for n in available_members])

        ens_cv = {
            "cv_folds": int(
                np.mean([results[n]["cv_metrics"]["cv_folds"] for n in available_members])
            ),
            "cv_macro_f1": round(
                float(np.mean([results[n]["cv_metrics"]["cv_macro_f1"] for n in available_members])),
                4,
            ),
            "cv_overall_accuracy": round(
                float(
                    np.mean(
                        [results[n]["cv_metrics"]["cv_overall_accuracy"] for n in available_members]
                    )
                ),
                4,
            ),
        }
        ens_thresholds = [0.5] * len(config.LABEL_COLUMNS)
        if X_val.shape[0] > 0:
            ens_probs = ens_train_model.predict_proba_matrix(X_val)
            ens_thresholds = optimize_thresholds(y_val, ens_probs)
            ens_preds = (ens_probs >= np.asarray(ens_thresholds)[None, :]).astype(int)
            ens_val_metrics = compute_multilabel_metrics(y_val, ens_preds)
        else:
            ens_val_metrics = {
                "overall_accuracy": ens_cv["cv_overall_accuracy"],
                "exact_match_accuracy": 0.0,
                "macro_f1": ens_cv["cv_macro_f1"],
                "micro_f1": 0.0,
                "per_class": {},
            }

        ens_bundle = {
            "model_name": "ensemble",
            "model_version": "ensemble_v1",
            "feature_names": list(FEATURE_NAMES),
            "label_columns": list(config.LABEL_COLUMNS),
            "seed": seed,
            "model": ens_final_model,
            "cv_metrics": ens_cv,
            "val_metrics": ens_val_metrics,
            "thresholds": ens_thresholds,
            "member_models": available_members,
            "_train_fitted_model": ens_train_model,
        }
        ens_path = models_dir / "ensemble.joblib"
        joblib.dump(ens_bundle, ens_path)
        bundles["ensemble"] = ens_bundle
        results["ensemble"] = {
            "artifact_path": str(ens_path),
            "cv_metrics": ens_cv,
            "val_metrics": ens_val_metrics,
            "thresholds": ens_thresholds,
            "member_models": available_members,
        }

    # Select best model strictly from CV + validation (never peeking at test!).
    def _selection_key(name: str) -> tuple[float, float, float]:
        r = results[name]
        return (
            float(r["val_metrics"]["macro_f1"]),
            float(r["val_metrics"]["overall_accuracy"]),
            float(r["cv_metrics"]["cv_macro_f1"]),
        )

    best_name = max(results.keys(), key=_selection_key)
    best_path = models_dir / "best_model.joblib"
    joblib.dump(bundles[best_name], best_path)

    # Export lightweight trained linear model weights for Browser-side local ML inference
    browser_weights_path: Path | None = None
    if "logistic_regression" in bundles:
        browser_weights_path = export_browser_model_weights(
            bundles["logistic_regression"],
            models_dir / "browser_model_weights.json",
            metadata={
                "seed": seed,
                "train_samples": int(X_train.shape[0]),
                "val_samples": int(X_val.shape[0]),
                "val_macro_f1": results["logistic_regression"]["val_metrics"]["macro_f1"],
                "val_overall_accuracy": results["logistic_regression"]["val_metrics"]["overall_accuracy"],
                "cv_macro_f1": results["logistic_regression"]["cv_metrics"]["cv_macro_f1"],
            },
        )

    mobilenet_info = None
    if include_mobilenet:
        mobilenet_info = _train_optional_mobilenet(train_kept, val_kept, data_dir, models_dir, seed)

    split_counts = {
        "train": int(X_train.shape[0]),
        "val": int(X_val.shape[0]),
        "test": 0,
    }
    best_thresholds = results[best_name].get("thresholds", [0.5] * len(config.LABEL_COLUMNS))
    best_val_metrics = results[best_name]["val_metrics"]

    export_model_metadata(
        bundles[best_name],
        thresholds=best_thresholds,
        metrics=best_val_metrics,
        dataset="KonIQ-10k (CC-BY 4.0)",
        dataset_doi="10.18419/DARUS-2435",
        split_counts=split_counts,
        out_path=models_dir / "model_metadata.json",
    )

    summary = {
        "seed": seed,
        "train_samples": int(X_train.shape[0]),
        "val_samples": int(X_val.shape[0]),
        "selected_best_model": best_name,
        "best_model_path": str(best_path),
        "browser_weights_path": str(browser_weights_path) if browser_weights_path else None,
        "models": results,
        "optional_mobilenet": mobilenet_info,
    }
    (models_dir / "training_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return summary


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train multi-label Picksel models.")
    parser.add_argument("--splits-dir", type=Path, default=config.SPLITS_DIR)
    parser.add_argument("--data-dir", type=Path, default=config.DATA_DIR)
    parser.add_argument("--models-dir", type=Path, default=config.MODELS_DIR)
    parser.add_argument("--seed", type=int, default=config.RANDOM_SEED)
    parser.add_argument("--cv-folds", type=int, default=5)
    parser.add_argument("--include-mobilenet", action="store_true")
    return parser.parse_args()


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    args = parse_args()
    summary = train_models(
        splits_dir=args.splits_dir,
        data_dir=args.data_dir,
        models_dir=args.models_dir,
        seed=args.seed,
        cv_folds=args.cv_folds,
        include_mobilenet=args.include_mobilenet,
    )
    print(
        f"Training complete | train={summary['train_samples']} val={summary['val_samples']} | "
        f"best_model={summary['selected_best_model']}"
    )
    for name, info in summary["models"].items():
        vm = info["val_metrics"]
        cv = info["cv_metrics"]
        print(
            f"  - {name:14s} | CV Macro-F1={cv['cv_macro_f1']:.4f} | "
            f"Val Macro-F1={vm['macro_f1']:.4f} | Val Acc={vm['overall_accuracy']:.4f}"
        )


if __name__ == "__main__":
    main()
