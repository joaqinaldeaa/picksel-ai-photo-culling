"""Multiprocessing photo analysis & Aftershoot-style burst clustering service for Picksel.

Fixes & upgrades:
  - Eliminates 3x full-res RAM copy in ``analyze_photo_worker`` (resizes in-place after NumPy view).
  - Persists per-photo ``analysis_error`` explicitly (no silent drops or infinite re-analyze loops).
  - Vectorizes ``reanalyze_from_stored_features`` into a single batched ML inference + single SQLite transaction.
  - Syncs exact DB totals on completion (never clobbers late upload chunks).
  - Performs 64-bit dHash + timestamp burst/duplicate clustering and AI Auto-Pick per cluster.
"""

from __future__ import annotations

import json
import logging
import threading
from concurrent.futures import ProcessPoolExecutor, as_completed
from datetime import datetime
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from PIL import Image

from ml import config as ml_config
from ml.features import (
    build_explanations_id,
    choose_primary_category,
    extract_features_with_context,
    features_dict_to_vector,
)
from ml.image_io import CorruptImageError, extract_exif_metadata, load_pil_image
from ml.modeling import make_fallback_baseline_bundle, predict_bundle_probabilities

from backend.app.config import BackendSettings
from backend.app.db import Database

LOGGER = logging.getLogger(__name__)

_WORKER_MODEL_CACHE: dict[str, dict[str, Any]] = {}


def load_model_bundle(model_path: Path) -> dict[str, Any]:
    """Load the best trained joblib model bundle, or fall back to RuleBasedDetector."""
    key = str(model_path.resolve())
    if key in _WORKER_MODEL_CACHE:
        return _WORKER_MODEL_CACHE[key]

    if model_path.is_file():
        bundle = joblib.load(model_path)
    else:
        bundle = make_fallback_baseline_bundle()

    _WORKER_MODEL_CACHE[key] = bundle
    return bundle


def _hamming_hex(a: str | None, b: str | None) -> int:
    if not a or not b or len(a) != len(b):
        return 64
    try:
        return (int(a, 16) ^ int(b, 16)).bit_count()
    except ValueError:
        return 64


def _parse_ts(ts: str | None) -> float | None:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def _composite_quality_score(row: dict[str, Any]) -> float:
    """Rank photos inside a duplicate burst (higher = sharper, cleaner, better exposed)."""
    probs = json.loads(row["probabilities_json"]) if row.get("probabilities_json") else {}
    feats = json.loads(row["features_json"]) if row.get("features_json") else {}
    p_blur = float(probs.get("blur", 0.5))
    p_poor = float(probs.get("poor_quality", 0.5))
    p_over = float(probs.get("overexposed", 0.5))
    p_under = float(probs.get("underexposed", 0.5))
    p_off = float(probs.get("off_center", 0.0))
    lap = float(feats.get("laplacian_var_subject", 0.0))
    sharp_bonus = min(1.0, lap / 300.0) * 0.25
    defect_penalty = 0.42 * p_blur + 0.22 * p_poor + 0.16 * max(p_over, p_under) + 0.08 * p_off
    return (1.0 - defect_penalty) + sharp_bonus


def _evaluate_probabilities_row(
    probs_arr: np.ndarray,
    features: dict[str, float],
    thresholds: dict[str, float],
    composition_mode: str,
) -> tuple[dict[str, float], dict[str, bool], str, dict[str, str]]:
    probabilities = {
        label: round(float(probs_arr[i]), 4) for i, label in enumerate(ml_config.LABEL_COLUMNS)
    }
    flags = {
        label: (
            False
            if (label == "off_center" and composition_mode == "free")
            else probabilities[label] >= float(thresholds.get(label, 0.5))
        )
        for label in ml_config.LABEL_COLUMNS
    }
    primary = choose_primary_category(probabilities, flags)
    reasons = build_explanations_id(features, probabilities, flags, composition_mode=composition_mode)
    return probabilities, flags, primary, reasons


def analyze_photo_worker(task: dict[str, Any]) -> dict[str, Any]:
    """Top-level picklable worker function executed inside ``ProcessPoolExecutor``."""
    photo_id = task["photo_id"]
    original_path = Path(task["original_path"])
    thumb_path = Path(task["thumb_path"])
    model_path = Path(task["model_path"])
    thumb_max_size = int(task["thumb_max_size"])
    thresholds = task["thresholds"]
    composition_mode = task["composition_mode"]

    try:
        pil_img = load_pil_image(original_path)
        orig_w, orig_h = pil_img.size
        rgb = np.asarray(pil_img, dtype=np.uint8)

        # Extract features first while full-res rgb is available for 1:1 native crop
        ctx = extract_features_with_context(rgb, orig_width=orig_w, orig_height=orig_h, histogram_bins=64)
        del rgb

        # Resize pil_img in-place (avoids extra 135MB full-res .copy())
        thumb_path.parent.mkdir(parents=True, exist_ok=True)
        pil_img.thumbnail((thumb_max_size, thumb_max_size), Image.Resampling.LANCZOS)
        pil_img.save(thumb_path, format="JPEG", quality=82, optimize=True)
        pil_img.close()

        exif_summary, captured_at = extract_exif_metadata(original_path)

        bundle = load_model_bundle(model_path)
        vec = features_dict_to_vector(ctx["features"])
        probs_arr = predict_bundle_probabilities(bundle, vec, composition_mode=composition_mode)[0]
        probabilities, flags, primary, reasons = _evaluate_probabilities_row(
            probs_arr=probs_arr,
            features=ctx["features"],
            thresholds=thresholds,
            composition_mode=composition_mode,
        )

        return {
            "ok": True,
            "photo_id": photo_id,
            "thumb_path": str(thumb_path),
            "width": orig_w,
            "height": orig_h,
            "exif_summary": exif_summary,
            "captured_at": captured_at,
            "dhash": ctx.get("dhash"),
            "probabilities": probabilities,
            "flags": flags,
            "primary_category": primary,
            "model_version": str(bundle.get("model_version", "unknown")),
            "features": ctx["features"],
            "reasons": reasons,
            "histogram": ctx["histogram"],
        }
    except (CorruptImageError, Exception) as exc:
        return {
            "ok": False,
            "photo_id": photo_id,
            "error": str(exc),
        }


class AnalysisService:
    """Coordinates background photo analysis, burst clustering, and fast settings re-analysis."""

    def __init__(self, db: Database, settings: BackendSettings) -> None:
        self.db = db
        self.settings = settings
        self._active_lock = threading.Lock()
        self._active_sessions: set[str] = set()

    def active_model_version(self) -> str:
        bundle = load_model_bundle(self.settings.model_path)
        return str(bundle.get("model_version", "unknown"))

    def is_running(self, session_id: str) -> bool:
        with self._active_lock:
            return session_id in self._active_sessions

    def start_analysis_job(self, session_id: str, force: bool = False) -> bool:
        with self._active_lock:
            if session_id in self._active_sessions:
                return False
            self._active_sessions.add(session_id)

        thread = threading.Thread(
            target=self._run_session_analysis,
            args=(session_id, force),
            daemon=True,
        )
        thread.start()
        return True

    def _cluster_session_duplicates(self, session_id: str, hamming_threshold: int = 10) -> None:
        """Group burst/duplicate frames by dHash similarity + capture timestamp and select 1 AI winner."""
        rows = self.db.get_session_photos_raw(session_id)
        if not rows:
            return

        clusters: list[list[dict[str, Any]]] = []
        for row in rows:
            dhash = row.get("dhash")
            ts = _parse_ts(row.get("captured_at"))
            placed = False
            if dhash and clusters:
                # Compare against recent clusters (captures burst sequences efficiently)
                for cluster in reversed(clusters[-12:]):
                    anchor = cluster[0]
                    anchor_ts = _parse_ts(anchor.get("captured_at"))
                    time_ok = True
                    if ts is not None and anchor_ts is not None:
                        time_ok = abs(ts - anchor_ts) <= 20.0
                    if time_ok and _hamming_hex(dhash, anchor.get("dhash")) <= hamming_threshold:
                        cluster.append(row)
                        placed = True
                        break
            if not placed:
                clusters.append([row])

        assignments: list[tuple[str | None, int, str]] = []
        cluster_idx = 0
        for group in clusters:
            if len(group) == 1:
                assignments.append((None, 1, group[0]["id"]))
            else:
                cluster_idx += 1
                cid = f"burst_{cluster_idx:03d}"
                best_row = max(group, key=_composite_quality_score)
                for member in group:
                    is_pick = 1 if member["id"] == best_row["id"] else 0
                    assignments.append((cid, is_pick, member["id"]))

        self.db.save_clusters_batch(assignments)

    def _run_session_analysis(self, session_id: str, force: bool) -> None:
        try:
            session = self.db.get_session(session_id)
            if session is None:
                return

            rows = self.db.get_session_photos_raw(session_id)
            total = len(rows)
            if total == 0:
                self.db.sync_session_totals(session_id, status="completed", error_message=None)
                return

            cfg = session["settings"]
            thresholds = cfg.get("thresholds", ml_config.DEFAULT_THRESHOLDS)
            comp_mode = cfg.get("compositionMode", "center")
            dup_thresh = int(cfg.get("duplicateThreshold", 10))

            tasks: list[dict[str, Any]] = []
            already_done = 0
            thumbs_dir = self.settings.storage_dir / session_id / "thumbs"

            for r in rows:
                if not force and ((r.get("primary_category") is not None and r.get("thumb_path")) or r.get("analysis_error")):
                    already_done += 1
                    continue
                tasks.append(
                    {
                        "photo_id": r["id"],
                        "original_path": r["original_path"],
                        "thumb_path": str(thumbs_dir / f"{r['id']}.jpg"),
                        "model_path": str(self.settings.model_path),
                        "thumb_max_size": self.settings.thumb_max_size,
                        "thresholds": thresholds,
                        "composition_mode": comp_mode,
                    }
                )

            self.db.update_session_status(
                session_id,
                status="running",
                total_photos=total,
                processed_photos=already_done,
                error_message=None,
            )

            if not tasks:
                self._cluster_session_duplicates(session_id, hamming_threshold=dup_thresh)
                self.db.sync_session_totals(session_id, status="completed", error_message=None)
                return

            def _record_result(res: dict[str, Any]) -> None:
                if res["ok"]:
                    self.db.save_analysis(
                        photo_id=res["photo_id"],
                        thumb_path=res["thumb_path"],
                        width=res["width"],
                        height=res["height"],
                        probabilities=res["probabilities"],
                        flags=res["flags"],
                        primary_category=res["primary_category"],
                        model_version=res["model_version"],
                        features=res["features"],
                        reasons=res["reasons"],
                        histogram=res["histogram"],
                        dhash=res.get("dhash"),
                        exif_summary=res.get("exif_summary"),
                        captured_at=res.get("captured_at"),
                        session_id_for_inc=session_id,
                    )
                else:
                    err = str(res.get("error") or "Gagal menganalisis gambar.")
                    LOGGER.warning("Photo %s failed analysis: %s", res["photo_id"], err)
                    self.db.save_analysis_error(res["photo_id"], err, session_id_for_inc=session_id)

            workers = min(self.settings.max_workers, len(tasks))
            if workers <= 1:
                for task in tasks:
                    _record_result(analyze_photo_worker(task))
            else:
                with ProcessPoolExecutor(max_workers=workers) as executor:
                    futures = [executor.submit(analyze_photo_worker, t) for t in tasks]
                    for fut in as_completed(futures):
                        _record_result(fut.result())

            self._cluster_session_duplicates(session_id, hamming_threshold=dup_thresh)
            # Re-read exact totals so late chunks are never overwritten by stale snapshot
            self.db.sync_session_totals(session_id, status="completed", error_message=None)
        except Exception as exc:
            LOGGER.exception("Session %s analysis failed", session_id)
            self.db.update_session_status(session_id, status="failed", error_message=str(exc))
        finally:
            with self._active_lock:
                self._active_sessions.discard(session_id)

    def reanalyze_from_stored_features(self, session_id: str) -> int:
        """Vectorized instant re-evaluation when sliders/preset/mode change (1 ML batch + 1 SQL commit)."""
        session = self.db.get_session(session_id)
        if session is None:
            return 0

        cfg = session["settings"]
        thresholds = cfg.get("thresholds", ml_config.DEFAULT_THRESHOLDS)
        comp_mode = cfg.get("compositionMode", "center")
        dup_thresh = int(cfg.get("duplicateThreshold", 10))
        bundle = load_model_bundle(self.settings.model_path)
        model_version = str(bundle.get("model_version", "unknown"))

        rows = self.db.get_session_photos_raw(session_id)
        ready_rows: list[tuple[dict[str, Any], dict[str, float], list[int]]] = []
        unanalyzed_exists = False

        for r in rows:
            if r.get("analysis_error"):
                continue
            if not r.get("features_json"):
                unanalyzed_exists = True
                continue
            features = json.loads(r["features_json"])
            histogram = json.loads(r["histogram_json"]) if r.get("histogram_json") else []
            ready_rows.append((r, features, histogram))

        if ready_rows:
            X_all = np.vstack([features_dict_to_vector(f) for _, f, _ in ready_rows])
            probs_matrix = predict_bundle_probabilities(bundle, X_all, composition_mode=comp_mode)

            batch_payload: list[dict[str, Any]] = []
            for idx, (r, features, histogram) in enumerate(ready_rows):
                probabilities, flags, primary, reasons = _evaluate_probabilities_row(
                    probs_arr=probs_matrix[idx],
                    features=features,
                    thresholds=thresholds,
                    composition_mode=comp_mode,
                )
                batch_payload.append(
                    {
                        "photo_id": r["id"],
                        "probabilities": probabilities,
                        "flags": flags,
                        "primary_category": primary,
                        "model_version": model_version,
                        "features": features,
                        "reasons": reasons,
                        "histogram": histogram,
                    }
                )
            self.db.save_analyses_batch(batch_payload)
            self._cluster_session_duplicates(session_id, hamming_threshold=dup_thresh)

        if unanalyzed_exists and not self.is_running(session_id):
            self.start_analysis_job(session_id, force=False)

        return len(ready_rows)
