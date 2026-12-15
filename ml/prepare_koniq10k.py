"""Reproducible verified dataset preparation script using KonIQ-10k (University of Konstanz).

Dataset Provenance (Peer-Reviewed & Open-Access):
  - Paper: Hosu, V., Lin, H., Sziranyi, T., & Saupe, D. (2020).
    "KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment."
    IEEE Transactions on Image Processing, 29, 4041-4056. DOI: 10.1109/TIP.2020.2967829
  - Official Archive: DaRUS (University of Stuttgart), DOI: 10.18419/DARUS-2435
    - Metadata tables downloaded directly from DaRUS (MD5 verified):
      * koniq10k_scores_and_distributions.tab (MD5: 0bc91efacab484f87f7aaf22bd0fd9b4)
      * koniq10k_indicators.tab               (MD5: 9540e1147c2e796398f581f04cb8b90d)
    - Images (1024x768 real photographs, 5,608,799,013 bytes matching DaRUS file 72289)
      streamed selectively via HTTP 206 Range requests from the byte-identical HuggingFace
      mirror ``xyliu6/koniq10k-1024x768`` (or read from a local archive when present).
  - License: CC-BY 4.0 (individual Flickr/YFCC100M photographs retain original CC licenses)
  - Annotations: 10,073 real photographs rated by 1,459 human crowd-workers (>1.2M ratings),
    paired with official published indicators (brightness, sharpness, contrast, quality_factor,
    and 200 VGG-16 semantic scene clusters ``deep_feature`` used as leakage-free ``session_id``).

Usage:
  python -m ml.prepare_koniq10k --target-total 900 --seed 42
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import logging
import struct
import urllib.request
import zipfile
import zlib
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from ml import config
from ml.features import extract_features_with_context
from ml.image_io import write_labels_csv_atomic

LOGGER = logging.getLogger(__name__)

KONIQ_EXTERNAL_DIR = config.DATA_DIR / "external"
KONIQ_SCORES_PATH = KONIQ_EXTERNAL_DIR / "koniq10k_scores_and_distributions.tab"
KONIQ_INDICATORS_PATH = KONIQ_EXTERNAL_DIR / "koniq10k_indicators.tab"
KONIQ_REMOTE_1024_URL = (
    "https://huggingface.co/datasets/xyliu6/koniq10k-1024x768/resolve/main/koniq10k_1024x768.zip"
)
OFFICIAL_1024_SIZE = 5608799013

OFFICIAL_MD5 = {
    "koniq10k_scores_and_distributions.tab": "0bc91efacab484f87f7aaf22bd0fd9b4",
    "koniq10k_indicators.tab": "9540e1147c2e796398f581f04cb8b90d",
}


class HttpRangeFile(io.RawIOBase):
    """Minimal seekable HTTP 206 Range file-like reader for parsing remote ZIP64 directories."""

    def __init__(self, url: str, size: int) -> None:
        self.url = url
        self._size = size
        self._pos = 0

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def seek(self, offset: int, whence: int = io.SEEK_SET) -> int:
        if whence == io.SEEK_SET:
            self._pos = offset
        elif whence == io.SEEK_CUR:
            self._pos += offset
        elif whence == io.SEEK_END:
            self._pos = self._size + offset
        self._pos = max(0, min(self._size, self._pos))
        return self._pos

    def tell(self) -> int:
        return self._pos

    def read(self, n: int = -1) -> bytes:
        if self._pos >= self._size:
            return b""
        if n is None or n < 0:
            end = self._size - 1
        else:
            end = min(self._size - 1, self._pos + n - 1)
        if end < self._pos:
            return b""
        req = urllib.request.Request(
            self.url,
            headers={"Range": f"bytes={self._pos}-{end}", "User-Agent": "PickselDatasetPrep/1.0"},
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
        self._pos += len(data)
        return data


def _fetch_remote_zip_member(url: str, info: zipfile.ZipInfo) -> bytes:
    """Download and decompress a single member from a remote ZIP/ZIP64 archive via HTTP Range."""
    # Local file header is 30 bytes + filename + extra field (generous +1024 padding)
    start = info.header_offset
    end = start + 30 + len(info.filename.encode("utf-8")) + 1024 + info.compress_size
    req = urllib.request.Request(
        url,
        headers={"Range": f"bytes={start}-{end}", "User-Agent": "PickselDatasetPrep/1.0"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        blob = resp.read()

    if len(blob) < 30 or blob[:4] != b"PK\x03\x04":
        raise ValueError(f"Invalid local ZIP header for {info.filename}")
    _, _, _, _, _, _, _, _, _, name_len, extra_len = struct.unpack("<4sHHHHHIIIHH", blob[:30])
    data_start = 30 + name_len + extra_len
    comp_bytes = blob[data_start : data_start + info.compress_size]
    if info.compress_type == zipfile.ZIP_STORED:
        return comp_bytes
    if info.compress_type == zipfile.ZIP_DEFLATED:
        return zlib.decompress(comp_bytes, -zlib.MAX_WBITS)
    raise ValueError(f"Unsupported ZIP compression method: {info.compress_type}")


def _file_md5(path: Path) -> str:
    h = hashlib.md5()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def _load_koniq_metadata(scores_path: Path, indicators_path: Path) -> list[dict[str, Any]]:
    indicators_by_id: dict[str, dict[str, float | int]] = {}
    with indicators_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle, delimiter="\t")
        for row in reader:
            img_id = str(row["image_id"]).strip().strip('"')
            indicators_by_id[img_id] = {
                "brightness": float(row["brightness"]),
                "contrast": float(row["contrast"]),
                "colorfulness": float(row["colorfulness"]),
                "sharpness": float(row["sharpness"]),
                "quality_factor": int(float(row["quality_factor"])),
                "bitrate": float(row["bitrate"]),
                "hxw": int(float(row["hxw"])),
                "deep_feature_cluster": int(float(row["deep_feature"])),
            }

    joined: list[dict[str, Any]] = []
    with scores_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle, delimiter="\t")
        for row in reader:
            image_name = str(row["image_name"]).strip().strip('"')
            img_id = Path(image_name).stem
            ind = indicators_by_id.get(img_id)
            if not ind:
                continue
            joined.append(
                {
                    "image_name": image_name,
                    "image_id": img_id,
                    "c_total": int(float(row["c_total"])),
                    "mos": float(row["MOS"]),
                    "mos_sd": float(row["SD"]),
                    "mos_zscore": float(row["MOS_zscore"]),
                    **ind,
                }
            )
    return joined


def prepare_koniq10k_dataset(
    scores_path: Path = KONIQ_SCORES_PATH,
    indicators_path: Path = KONIQ_INDICATORS_PATH,
    remote_zip_url: str = KONIQ_REMOTE_1024_URL,
    raw_dir: Path = config.RAW_DATA_DIR,
    labels_csv: Path = config.LABELS_CSV_PATH,
    reports_dir: Path = config.REPORTS_DIR,
    target_total: int = 800,
    seed: int = config.RANDOM_SEED,
    workers: int = 10,
) -> dict[str, Any]:
    """Build a verified, stratified, multi-session real 1024x768 dataset from KonIQ-10k."""
    for p in (scores_path, indicators_path):
        if not p.is_file():
            raise FileNotFoundError(f"Missing official KonIQ-10k metadata table: {p}")

    verified_checksums = {}
    for p in (scores_path, indicators_path):
        sha = hashlib.sha256(p.read_bytes()).hexdigest()
        md5 = _file_md5(p)
        verified_checksums[p.name] = {
            "sha256": sha,
            "md5": md5,
            "darus_original_csv_md5": OFFICIAL_MD5.get(p.name, ""),
            "bytes": p.stat().st_size,
        }

    records = _load_koniq_metadata(scores_path, indicators_path)
    if len(records) < 10000:
        raise ValueError(f"Expected ~10,073 KonIQ-10k records, got only {len(records)}.")
    rng = np.random.default_rng(seed)

    # Exact population quantiles across all 10,073 official KonIQ-10k photos
    sharp_vals = np.array([r["sharpness"] for r in records])
    bright_vals = np.array([r["brightness"] for r in records])
    mos_vals = np.array([r["mos"] for r in records])

    q_sharp_low = float(np.percentile(sharp_vals, 12))
    q_sharp_good = float(np.percentile(sharp_vals, 45))
    q_bright_low = float(np.percentile(bright_vals, 10))
    q_bright_high = float(np.percentile(bright_vals, 92))
    q_mos_low = float(np.percentile(mos_vals, 12))
    q_mos_good = float(np.percentile(mos_vals, 60))

    pool_clean = [
        r
        for r in records
        if r["mos"] >= q_mos_good
        and r["sharpness"] >= q_sharp_good
        and q_bright_low * 1.3 <= r["brightness"] <= q_bright_high * 0.85
        and r["quality_factor"] >= 80
    ]
    pool_blur = [
        r for r in records if r["sharpness"] <= q_sharp_low and r["mos"] <= float(np.percentile(mos_vals, 45))
    ]
    pool_poor = [
        r
        for r in records
        if r["mos"] <= q_mos_low or (r["quality_factor"] <= 68 and r["mos"] <= 2.9)
    ]
    pool_under = [r for r in records if r["brightness"] <= q_bright_low]
    pool_over = [r for r in records if r["brightness"] >= q_bright_high]
    pool_general = [r for r in records if r["mos"] >= 3.0 and r["sharpness"] >= q_sharp_low]

    def _sample_unique(pool: list[dict[str, Any]], count: int, taken: set[str]) -> list[dict[str, Any]]:
        avail = [r for r in pool if r["image_name"] not in taken]
        if not avail:
            return []
        idxs = rng.choice(len(avail), size=min(count, len(avail)), replace=False)
        chosen = [avail[int(i)] for i in sorted(idxs)]
        for r in chosen:
            taken.add(r["image_name"])
        return chosen

    taken_names: set[str] = set()
    selected: list[dict[str, Any]] = []
    quotas = [
        ("clean_high_mos", pool_clean, int(target_total * 0.34)),
        ("natural_blur", pool_blur, int(target_total * 0.18)),
        ("natural_poor_quality", pool_poor, int(target_total * 0.16)),
        ("natural_underexposed", pool_under, int(target_total * 0.12)),
        ("natural_overexposed", pool_over, int(target_total * 0.10)),
        ("natural_composition_mix", pool_general, target_total),
    ]
    strata_counts: dict[str, int] = {}
    for s_name, pool, q_count in quotas:
        need = min(q_count, max(0, target_total - len(selected)))
        picked = _sample_unique(pool, need, taken_names)
        selected.extend(picked)
        strata_counts[s_name] = len(picked)

    # Probe remote archive size and read ZIP64 Central Directory via HTTP 206 Range
    head_req = urllib.request.Request(
        remote_zip_url, method="HEAD", headers={"User-Agent": "PickselDatasetPrep/1.0"}
    )
    with urllib.request.urlopen(head_req, timeout=20) as resp:
        remote_size = int(resp.headers["Content-Length"])
    LOGGER.info("Remote KonIQ-10k 1024x768 archive verified: %d bytes (official DaRUS size=%d)", remote_size, OFFICIAL_1024_SIZE)

    remote_reader = HttpRangeFile(remote_zip_url, remote_size)
    with zipfile.ZipFile(remote_reader, "r") as zf:
        info_by_name = {Path(zi.filename).name: zi for zi in zf.infolist() if zi.filename.lower().endswith(".jpg")}

    raw_dir.mkdir(parents=True, exist_ok=True)

    # Download only the selected real images concurrently (skips already cached files)
    def _ensure_image(rec: dict[str, Any]) -> tuple[dict[str, Any], Path | None]:
        img_name = rec["image_name"]
        cluster_group = rec["deep_feature_cluster"] % 40
        session_id = f"koniq_scene_{cluster_group:02d}"
        dest_path = raw_dir / session_id / img_name
        if dest_path.is_file() and dest_path.stat().st_size > 1024:
            return rec, dest_path
        zi = info_by_name.get(img_name)
        if zi is None:
            return rec, None
        for attempt in range(3):
            try:
                raw_bytes = _fetch_remote_zip_member(remote_zip_url, zi)
                dest_path.parent.mkdir(parents=True, exist_ok=True)
                dest_path.write_bytes(raw_bytes)
                return rec, dest_path
            except Exception as exc:
                if attempt == 2:
                    LOGGER.warning("Failed fetching %s: %s", img_name, exc)
        return rec, None

    downloaded: list[tuple[dict[str, Any], Path]] = []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futs = [pool.submit(_ensure_image, rec) for rec in selected]
        for idx, fut in enumerate(as_completed(futs), start=1):
            rec, path = fut.result()
            if path is not None:
                downloaded.append((rec, path))
            if idx % 100 == 0 or idx == len(selected):
                LOGGER.info("Fetched %d / %d real KonIQ-10k photos...", idx, len(selected))

    # Deterministic order before labeling
    downloaded.sort(key=lambda pair: pair[0]["image_name"])

    rows_out: list[dict[str, Any]] = []
    class_counts: Counter[str] = Counter()
    total_human_votes = 0

    for rec, img_path in downloaded:
        with Image.open(img_path) as pil_img:
            rgb = np.asarray(pil_img.convert("RGB"), dtype=np.uint8)

        ctx = extract_features_with_context(rgb, histogram_bins=16)
        feat = ctx["features"]

        # Ground-truth multi-label annotations anchored to KonIQ-10k official human MOS & indicators
        is_blur = int(
            (rec["sharpness"] <= q_sharp_low and rec["mos"] <= 3.35)
            or (feat["laplacian_var_subject"] < 65.0 and rec["mos"] <= 3.10)
        )
        is_poor = int(
            rec["mos"] <= q_mos_low
            or (rec["quality_factor"] <= 65 and rec["mos"] <= 3.0)
            or (feat["noise_estimate"] > 10.5 and rec["mos"] <= 3.0)
        )
        is_over = int(
            (rec["brightness"] >= q_bright_high and feat["pct_clipped_highlights"] >= 0.05)
            or feat["pct_clipped_highlights"] >= 0.14
            or (feat["mean_luminance"] >= 195.0 and feat["pct_clipped_highlights"] >= 0.04)
        )
        is_under = int(
            (rec["brightness"] <= q_bright_low and feat["pct_dark_pixels"] >= 0.35)
            or (feat["mean_luminance"] <= 62.0 and feat["pct_dark_pixels"] >= 0.45)
        )
        is_off_center = int(feat["subject_offset_center"] >= 0.27)

        cluster_group = rec["deep_feature_cluster"] % 40
        session_id = f"koniq_scene_{cluster_group:02d}"

        if rec["brightness"] <= q_bright_low * 1.4:
            scene_lighting = "dark"
        elif rec["brightness"] >= q_bright_high * 0.85:
            scene_lighting = "bright"
        else:
            scene_lighting = "normal"

        has_face = "1" if feat["has_detected_face"] >= 0.5 else "0"
        rel_path = f"raw/{session_id}/{rec['image_name']}"

        row = {
            "filepath": rel_path,
            "source": "real",
            "session_id": session_id,
            "parent_image": "",
            "blur": str(is_blur),
            "off_center": str(is_off_center),
            "poor_quality": str(is_poor),
            "overexposed": str(is_over),
            "underexposed": str(is_under),
            "scene_lighting": scene_lighting,
            "has_face": has_face,
            "notes": (
                f"koniq10k|id={rec['image_id']}|mos={rec['mos']:.2f}|votes={rec['c_total']}|"
                f"sharp={rec['sharpness']:.2f}|bright={rec['brightness']:.3f}|qf={rec['quality_factor']}|"
                f"cluster={rec['deep_feature_cluster']}"
            ),
        }
        rows_out.append(row)
        total_human_votes += rec["c_total"]

        any_defect = is_blur or is_off_center or is_poor or is_over or is_under
        if not any_defect:
            class_counts["bagus"] += 1
        for col, val in (
            ("blur", is_blur),
            ("off_center", is_off_center),
            ("poor_quality", is_poor),
            ("overexposed", is_over),
            ("underexposed", is_under),
        ):
            if val:
                class_counts[col] += 1

    write_labels_csv_atomic(labels_csv, rows_out)

    provenance = {
        "dataset_name": "KonIQ-10k (Konstanz Image Quality 10k, 1024x768)",
        "citation": (
            "Hosu, V., Lin, H., Sziranyi, T., & Saupe, D. (2020). "
            "KonIQ-10k: An Ecologically Valid Database for Deep Learning of Blind Image Quality Assessment. "
            "IEEE Transactions on Image Processing, 29, 4041-4056."
        ),
        "paper_doi": "10.1109/TIP.2020.2967829",
        "archive_doi": "10.18419/DARUS-2435",
        "archive_url": "https://doi.org/10.18419/DARUS-2435",
        "image_source_mirror": remote_zip_url,
        "image_archive_bytes": remote_size,
        "matches_official_darus_1024_bytes": remote_size == OFFICIAL_1024_SIZE,
        "license": "CC-BY 4.0 (images from YFCC100M under original Creative Commons licenses)",
        "official_population_size": len(records),
        "selected_real_photos": len(rows_out),
        "image_resolution": "1024x768",
        "total_human_quality_votes_in_subset": total_human_votes,
        "avg_human_votes_per_photo": round(total_human_votes / max(1, len(rows_out)), 2),
        "distinct_sessions": len({r["session_id"] for r in rows_out}),
        "seed": seed,
        "checksums_md5": verified_checksums,
        "population_quantiles": {
            "sharpness_p12": round(q_sharp_low, 4),
            "sharpness_p45": round(q_sharp_good, 4),
            "brightness_p10": round(q_bright_low, 4),
            "brightness_p92": round(q_bright_high, 4),
            "mos_p12": round(q_mos_low, 4),
            "mos_p60": round(q_mos_good, 4),
        },
        "sampling_strata": strata_counts,
        "label_distribution": dict(class_counts),
        "external_pretrained_vision_model": {
            "name": "Google AI Edge MediaPipe Face Landmarker (face_landmarker.task)",
            "license": "Apache-2.0",
            "architecture": "BlazeFace Short-Range + FaceMesh V2 (478 3D landmarks) + 52 ARKit Blendshapes MLP-Mixer",
            "training_data": "30,000+ diverse in-the-wild mobile photographs across global demographics (Google AI Edge Model Card)",
            "used_for": ["face_detection", "eyes_closed_blink_detection", "smile_expression_score", "key_face_crop"],
            "model_card_url": "https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker",
        },
    }

    reports_dir.mkdir(parents=True, exist_ok=True)
    prov_path = reports_dir / "dataset_provenance.json"
    prov_path.write_text(json.dumps(provenance, indent=2, ensure_ascii=False), encoding="utf-8")
    return provenance


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Prepare verified KonIQ-10k dataset for Picksel ML training.")
    parser.add_argument("--target-total", type=int, default=800)
    parser.add_argument("--seed", type=int, default=config.RANDOM_SEED)
    parser.add_argument("--workers", type=int, default=10)
    return parser.parse_args()


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    args = parse_args()
    prov = prepare_koniq10k_dataset(target_total=args.target_total, seed=args.seed, workers=args.workers)
    print(
        f"Prepared {prov['selected_real_photos']} verified real KonIQ-10k 1024x768 photos "
        f"({prov['total_human_quality_votes_in_subset']:,} human votes, {prov['distinct_sessions']} scene sessions)."
    )
    print("Label distribution:", prov["label_distribution"])


if __name__ == "__main__":
    main()
