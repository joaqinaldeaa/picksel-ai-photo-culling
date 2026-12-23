"""FastAPI REST API for Picksel (100% local backend, hardened & production-ready).

Fixes & additions:
  - Strict ``session_id`` regex validation & storage path-containment guards.
  - Streamed chunk uploads (100 MB per-file cap) offloaded to threadpool (never blocks event loop).
  - Supports JPG, PNG, WebP, HEIC, and camera RAW embedded previews (CR2/CR3/NEF/ARW/DNG/RAF/ORF/RW2).
  - Disk-cached HEIC/RAW display previews + Cache-Control immutable headers.
  - Disk-backed streaming ZIP export (zero OOM on 1,000+ photo shoots), case-insensitive filename dedup,
    and CSV formula-injection neutralization.
  - Adobe Lightroom / Capture One ``.xmp`` sidecar export endpoint (``GET /sessions/{id}/export-xmp``).
  - Session lifecycle cleanup (``DELETE /sessions/{id}``).
"""

from __future__ import annotations

import csv
import io
import json
import re
import shutil
import tempfile
import uuid
import zipfile
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape as xml_escape

from fastapi import BackgroundTasks, FastAPI, File, HTTPException, Query, Response, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from ml import config as ml_config
from ml.image_io import (
    CorruptImageError,
    create_preview_jpeg_bytes,
    extract_exif_metadata,
    load_pil_image,
)

from backend.app.analyzer import AnalysisService
from backend.app.config import BackendSettings, load_settings
from backend.app.db import Database
from backend.app.schemas import (
    BulkDecisionPayload,
    DecisionPatchPayload,
    SessionSettingsPayload,
)

SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._\- ]+")
SESSION_ID_RE = re.compile(r"^[a-f0-9]{8,24}$")
WINDOWS_RESERVED_STEMS = frozenset(
    {
        "CON", "PRN", "AUX", "NUL",
        *(f"COM{i}" for i in range(1, 10)),
        *(f"LPT{i}" for i in range(1, 10)),
    }
)
MAX_UPLOAD_FILE_BYTES = 120 * 1024 * 1024  # 120 MB per photo (supports 45MP+ RAW)

ADOBE_COLOR_LABEL_MAP = {
    "red": "Red",
    "yellow": "Yellow",
    "green": "Green",
    "blue": "Blue",
    "purple": "Purple",
}


def _sanitize_filename(name: str) -> str:
    base = Path(name or "photo.jpg").name
    cleaned = SAFE_FILENAME_RE.sub("_", base).strip(" .")
    if not cleaned:
        return "photo.jpg"
    stem = Path(cleaned).stem.upper()
    if stem in WINDOWS_RESERVED_STEMS:
        cleaned = f"file_{cleaned}"
    return cleaned


def _safe_csv_cell(val: Any) -> str:
    s = str(val if val is not None else "")
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


def _validate_session_id(session_id: str) -> str:
    if not SESSION_ID_RE.match(session_id):
        raise HTTPException(status_code=400, detail="Format ID sesi tidak valid.")
    return session_id


def _assert_contained(path: Path, root: Path) -> Path:
    resolved_root = root.resolve()
    resolved_path = path.resolve()
    if not resolved_path.is_relative_to(resolved_root):
        raise HTTPException(status_code=403, detail="Akses file di luar direktori penyimpanan ditolak.")
    return resolved_path


def _build_xmp_sidecar(
    filename: str,
    status: str,
    star_rating: int,
    color_label: str,
    effective_category: str,
) -> str:
    """Generate an Adobe Lightroom Classic / Bridge / Capture One compatible XMP sidecar."""
    # Lightroom convention: Rating -1 = Rejected, 0..5 = Stars; Label = Red/Yellow/Green/Blue/Purple
    xmp_rating = -1 if status == "reject" else max(0, min(5, int(star_rating or 0)))
    if status == "keep" and xmp_rating == 0:
        xmp_rating = 3  # Default keep highlight rating when user didn't pick explicit stars
    lr_label = ADOBE_COLOR_LABEL_MAP.get(color_label, "")
    if not lr_label:
        if status == "keep":
            lr_label = "Green"
        elif status == "reject":
            lr_label = "Red"

    pick_flag = "1" if status == "keep" else ("-1" if status == "reject" else "0")
    safe_cat = xml_escape(effective_category or "bagus")
    safe_file = xml_escape(filename)
    label_attr = f'\n      xmp:Label="{xml_escape(lr_label)}"' if lr_label else ""

    return f"""<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Picksel Pro Culling">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:picksel="http://picksel.app/ns/1.0/"
      xmp:Rating="{xmp_rating}"{label_attr}
      picksel:SourceFile="{safe_file}"
      picksel:PickFlag="{pick_flag}"
      picksel:Category="{safe_cat}">
      <dc:subject>
        <rdf:Bag>
          <rdf:li>Picksel:{safe_cat}</rdf:li>
        </rdf:Bag>
      </dc:subject>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>
"""


def _cleanup_temp_file(path: Path) -> None:
    try:
        path.unlink(missing_ok=True)
    except OSError:
        pass


def create_app(settings: BackendSettings | None = None) -> FastAPI:
    """Application factory so production and pytest can inject isolated storage/DB."""
    cfg = settings or load_settings()
    cfg.storage_dir.mkdir(parents=True, exist_ok=True)

    db = Database(cfg.db_path)
    analyzer = AnalysisService(db=db, settings=cfg)

    api = FastAPI(
        title="Picksel Local API",
        version="2.0.0",
        description="100% local AI-assisted photo culling backend for photographers.",
    )
    api.add_middleware(
        CORSMiddleware,
        allow_origins=list(cfg.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    api.state.settings = cfg
    api.state.db = db
    api.state.analyzer = analyzer

    @api.get("/health")
    def health() -> dict[str, Any]:
        return {
            "status": "ok",
            "modelVersion": analyzer.active_model_version(),
            "localOnly": True,
        }

    # ------------------------------------------------------------------
    # Sessions
    # ------------------------------------------------------------------
    @api.post("/sessions")
    def create_session(payload: SessionSettingsPayload | None = None) -> dict[str, Any]:
        session_id = uuid.uuid4().hex[:12]
        settings_dict = payload.model_dump() if payload is not None else None
        name = payload.name if payload is not None else None
        return db.create_session(session_id=session_id, settings=settings_dict, name=name)

    @api.get("/sessions")
    def list_sessions() -> dict[str, Any]:
        return {"sessions": db.list_sessions(limit=30)}

    @api.get("/sessions/{session_id}")
    def get_session(session_id: str) -> dict[str, Any]:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")
        return session

    @api.delete("/sessions/{session_id}")
    def delete_session(session_id: str) -> dict[str, Any]:
        _validate_session_id(session_id)
        if analyzer.is_running(session_id):
            raise HTTPException(status_code=409, detail="Tidak dapat menghapus sesi saat analisis sedang berjalan.")
        deleted = db.delete_session(session_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")
        session_dir = _assert_contained(cfg.storage_dir / session_id, cfg.storage_dir)
        shutil.rmtree(session_dir, ignore_errors=True)
        return {"deleted": True, "sessionId": session_id}

    # ------------------------------------------------------------------
    # Multi-photo upload (streamed, threadpool-validated, supports RAW/HEIC/WebP/JPG/PNG)
    # ------------------------------------------------------------------
    def _validate_saved_photo(dest_path: Path) -> tuple[int, int, str, str | None]:
        pil_img = load_pil_image(dest_path)
        width, height = pil_img.size
        pil_img.close()
        exif_summary, captured_at = extract_exif_metadata(dest_path)
        return width, height, exif_summary, captured_at

    @api.post("/sessions/{session_id}/photos")
    async def upload_photos(
        session_id: str,
        files: list[UploadFile] = File(...),
    ) -> dict[str, Any]:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")

        originals_dir = _assert_contained(cfg.storage_dir / session_id / "originals", cfg.storage_dir)
        originals_dir.mkdir(parents=True, exist_ok=True)

        accepted: list[dict[str, Any]] = []
        rejected: list[dict[str, str]] = []
        db_records: list[dict[str, Any]] = []

        for upload in files:
            raw_name = upload.filename or "unnamed"
            safe_name = _sanitize_filename(raw_name)
            ext = Path(safe_name).suffix.lower()

            if ext not in ml_config.SUPPORTED_EXTENSIONS:
                rejected.append(
                    {
                        "filename": raw_name,
                        "reason": (
                            f"Format '{ext or '(tanpa ekstensi)'}' tidak didukung. "
                            "Gunakan JPG, PNG, WebP, HEIC, atau kamera RAW (CR2/CR3/NEF/ARW/DNG/RAF)."
                        ),
                    }
                )
                await upload.close()
                continue

            photo_id = uuid.uuid4().hex[:14]
            dest_path = originals_dir / f"{photo_id}{ext}"

            # Stream to disk in 1MB chunks enforcing MAX_UPLOAD_FILE_BYTES
            total_bytes = 0
            too_large = False
            try:
                with dest_path.open("wb") as out_f:
                    while True:
                        chunk = await upload.read(1024 * 1024)
                        if not chunk:
                            break
                        total_bytes += len(chunk)
                        if total_bytes > MAX_UPLOAD_FILE_BYTES:
                            too_large = True
                            break
                        out_f.write(chunk)
            finally:
                await upload.close()

            if too_large:
                dest_path.unlink(missing_ok=True)
                rejected.append(
                    {"filename": raw_name, "reason": "Ukuran file melebihi batas 120 MB per foto."}
                )
                continue

            if total_bytes == 0:
                dest_path.unlink(missing_ok=True)
                rejected.append({"filename": raw_name, "reason": "File kosong (0 byte)."})
                continue

            try:
                width, height, exif_summary, captured_at = await run_in_threadpool(
                    _validate_saved_photo, dest_path
                )
            except (CorruptImageError, Exception):
                dest_path.unlink(missing_ok=True)
                rejected.append(
                    {"filename": raw_name, "reason": "File rusak atau tidak dapat dibaca sebagai gambar."}
                )
                continue

            db_records.append(
                {
                    "photo_id": photo_id,
                    "filename": safe_name,
                    "original_path": str(dest_path),
                    "width": width,
                    "height": height,
                    "file_size": total_bytes,
                    "exif_summary": exif_summary,
                    "captured_at": captured_at,
                }
            )
            accepted.append(
                {
                    "id": photo_id,
                    "filename": safe_name,
                    "width": width,
                    "height": height,
                    "fileSize": total_bytes,
                }
            )

        if db_records:
            await run_in_threadpool(db.insert_photos_batch, session_id, db_records)

        return {
            "sessionId": session_id,
            "acceptedCount": len(accepted),
            "rejectedCount": len(rejected),
            "accepted": accepted,
            "rejected": rejected,
        }

    # ------------------------------------------------------------------
    # Background analysis & progress polling
    # ------------------------------------------------------------------
    @api.post("/sessions/{session_id}/analyze")
    def trigger_analysis(
        session_id: str,
        force: bool = Query(default=False),
    ) -> dict[str, Any]:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")
        started = analyzer.start_analysis_job(session_id, force=force)
        return {
            "sessionId": session_id,
            "started": started,
            "status": "running" if started else session["status"],
            "modelVersion": analyzer.active_model_version(),
        }

    @api.get("/sessions/{session_id}/progress")
    def get_progress(session_id: str) -> dict[str, Any]:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")
        total = int(session["totalPhotos"])
        processed = int(session["processedPhotos"])
        pct = round((processed / total) * 100.0, 1) if total > 0 else (100.0 if session["status"] == "completed" else 0.0)
        return {
            "sessionId": session_id,
            "status": session["status"],
            "total": total,
            "processed": min(processed, total) if total > 0 else 0,
            "percent": min(100.0, pct),
            "errorMessage": session["errorMessage"],
            "modelVersion": analyzer.active_model_version(),
            "recentThumbs": db.list_recent_analyzed_thumbs(session_id, limit=24),
        }

    # ------------------------------------------------------------------
    # Groups & paginated photos
    # ------------------------------------------------------------------
    @api.get("/sessions/{session_id}/groups")
    def get_groups(session_id: str) -> dict[str, Any]:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")
        return db.get_group_counts(session_id)

    @api.get("/sessions/{session_id}/photos")
    def list_session_photos(
        session_id: str,
        group: str = Query(default="all"),
        decision: str | None = Query(default=None),
        page: int = Query(default=1, ge=1),
        page_size: int = Query(default=60, ge=1, le=200),
        min_stars: int = Query(default=0, ge=0, le=5),
        color_label: str | None = Query(default=None),
        search: str | None = Query(default=None),
        sort_by: str = Query(default="filename"),
    ) -> dict[str, Any]:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")
        return db.list_photos_paginated(
            session_id=session_id,
            group=group,
            decision=decision,
            page=page,
            page_size=page_size,
            min_stars=min_stars,
            color_label=color_label,
            search=search,
            sort_by=sort_by,
        )

    # ------------------------------------------------------------------
    # Photo detail & cached media streaming (thumbnails & originals/previews)
    # ------------------------------------------------------------------
    @api.get("/photos/{photo_id}")
    def get_photo_detail(photo_id: str) -> dict[str, Any]:
        detail = db.get_photo_detail(photo_id)
        if detail is None:
            raise HTTPException(status_code=404, detail="Foto tidak ditemukan.")
        return detail

    @api.get("/photos/{photo_id}/thumb")
    def get_photo_thumb(photo_id: str) -> Response:
        detail = db.get_photo_detail(photo_id)
        if detail is None:
            raise HTTPException(status_code=404, detail="Foto tidak ditemukan.")
        cache_hdr = {"Cache-Control": "private, max-age=86400, immutable"}
        thumb_path = Path(detail["thumbPath"]) if detail.get("thumbPath") else None
        if thumb_path:
            safe_thumb = _assert_contained(thumb_path, cfg.storage_dir)
            if safe_thumb.is_file():
                return FileResponse(safe_thumb, media_type="image/jpeg", headers=cache_hdr)
        orig = _assert_contained(Path(detail["originalPath"]), cfg.storage_dir)
        if not orig.is_file():
            raise HTTPException(status_code=404, detail="File gambar tidak ditemukan.")
        try:
            jpg = create_preview_jpeg_bytes(orig, max_size=cfg.thumb_max_size, quality=80)
            return Response(content=jpg, media_type="image/jpeg", headers=cache_hdr)
        except CorruptImageError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @api.get("/photos/{photo_id}/original")
    def get_photo_original(photo_id: str) -> Response:
        detail = db.get_photo_detail(photo_id)
        if detail is None:
            raise HTTPException(status_code=404, detail="Foto tidak ditemukan.")
        orig = _assert_contained(Path(detail["originalPath"]), cfg.storage_dir)
        if not orig.is_file():
            raise HTTPException(status_code=404, detail="File asli tidak ditemukan.")

        cache_hdr = {"Cache-Control": "private, max-age=86400, immutable"}
        ext = orig.suffix.lower()
        if ext == ".heic" or ext in ml_config.RAW_EXTENSIONS:
            previews_dir = _assert_contained(
                cfg.storage_dir / detail["sessionId"] / "previews", cfg.storage_dir
            )
            previews_dir.mkdir(parents=True, exist_ok=True)
            cached_jpg = previews_dir / f"{photo_id}.jpg"
            if not cached_jpg.is_file():
                jpg = create_preview_jpeg_bytes(orig, max_size=2400, quality=92)
                cached_jpg.write_bytes(jpg)
            return FileResponse(cached_jpg, media_type="image/jpeg", headers=cache_hdr)

        media_map = {".png": "image/png", ".webp": "image/webp"}
        media_type = media_map.get(ext, "image/jpeg")
        return FileResponse(orig, media_type=media_type, headers=cache_hdr)

    # ------------------------------------------------------------------
    # Decisions & Bulk Actions (User ALWAYS overrides AI)
    # ------------------------------------------------------------------
    @api.patch("/photos/{photo_id}/decision")
    def patch_photo_decision(photo_id: str, payload: DecisionPatchPayload) -> dict[str, Any]:
        update_override = payload.clearOverride or (payload.overriddenCategory is not None)
        override_val = None if payload.clearOverride else payload.overriddenCategory
        updated = db.update_decision(
            photo_id=photo_id,
            status=payload.status,
            overridden_category=override_val,
            update_override=update_override,
            star_rating=payload.starRating,
            color_label=payload.colorLabel,
        )
        if updated is None:
            raise HTTPException(status_code=404, detail="Foto tidak ditemukan.")
        return updated

    @api.post("/sessions/{session_id}/decisions/bulk")
    def bulk_decisions(session_id: str, payload: BulkDecisionPayload) -> dict[str, Any]:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")
        if payload.photoIds is None and not payload.group:
            raise HTTPException(status_code=400, detail="Berikan 'photoIds' atau 'group' untuk aksi massal.")

        update_override = payload.ignoreFlags or (payload.overriddenCategory is not None)
        override_val = "bagus" if payload.ignoreFlags else payload.overriddenCategory

        updated_count = db.bulk_update_decisions(
            session_id=session_id,
            photo_ids=payload.photoIds,
            group=payload.group,
            status=payload.status,
            overridden_category=override_val,
            update_override=update_override,
            star_rating=payload.starRating,
            color_label=payload.colorLabel,
        )
        return {
            "sessionId": session_id,
            "updatedCount": updated_count,
            "groups": db.get_group_counts(session_id),
        }

    # ------------------------------------------------------------------
    # Settings + vectorized instant re-analysis
    # ------------------------------------------------------------------
    @api.put("/sessions/{session_id}/settings")
    def update_settings_and_reanalyze(
        session_id: str,
        payload: SessionSettingsPayload,
    ) -> dict[str, Any]:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")
        if analyzer.is_running(session_id):
            raise HTTPException(
                status_code=409,
                detail="Analisis awal masih berjalan. Tunggu beberapa detik sebelum mengubah sensitivitas.",
            )
        updated_session = db.update_session_settings(session_id, payload.model_dump())
        reanalyzed = analyzer.reanalyze_from_stored_features(session_id)
        return {
            "session": updated_session,
            "reanalyzedCount": reanalyzed,
            "groups": db.get_group_counts(session_id),
        }

    # ------------------------------------------------------------------
    # Disk-backed streaming ZIP Export (kept originals + XMP + CSV)
    # ------------------------------------------------------------------
    @api.get("/sessions/{session_id}/export")
    def export_kept_photos(session_id: str, background_tasks: BackgroundTasks) -> FileResponse:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")

        rows = db.get_session_photos_raw(session_id)
        kept_rows = [r for r in rows if (r.get("decision_status") or "undecided") == "keep"]
        if not kept_rows:
            raise HTTPException(
                status_code=400,
                detail="Belum ada foto berstatus 'Simpan' (Keep) untuk diekspor.",
            )

        tmp_fd, tmp_name = tempfile.mkstemp(prefix=f"picksel_export_{session_id}_", suffix=".zip")
        tmp_zip_path = Path(tmp_name)
        import os

        os.close(tmp_fd)

        csv_buffer = io.StringIO()
        csv_writer = csv.writer(csv_buffer)
        csv_writer.writerow(
            [
                "exported_filename",
                "original_filename",
                "decision_status",
                "star_rating",
                "color_label",
                "ai_primary_category",
                "overridden_category",
                "effective_category",
                "active_flags",
                "cluster_id",
                "exif",
                "model_version",
            ]
        )

        used_lower: set[str] = set()
        exported_count = 0
        try:
            with zipfile.ZipFile(tmp_zip_path, mode="w", compression=zipfile.ZIP_STORED) as zf:
                for r in kept_rows:
                    orig_path = _assert_contained(Path(r["original_path"]), cfg.storage_dir)
                    if not orig_path.is_file():
                        continue

                    base_name = _sanitize_filename(r["filename"])
                    stem = Path(base_name).stem
                    ext = Path(base_name).suffix
                    arc_name = base_name
                    counter = 2
                    while arc_name.lower() in used_lower:
                        arc_name = f"{stem}_{counter}{ext}"
                        counter += 1
                    used_lower.add(arc_name.lower())

                    zf.write(orig_path, arcname=f"photos/{arc_name}")
                    exported_count += 1

                    flags_dict = json.loads(r["flags_json"]) if r.get("flags_json") else {}
                    active_flags = ";".join(k for k, v in flags_dict.items() if v)
                    ai_cat = r.get("primary_category") or ""
                    override_cat = r.get("overridden_category") or ""
                    eff_cat = override_cat or ai_cat
                    stars = int(r.get("star_rating") or 0)
                    color = str(r.get("color_label") or "none")

                    xmp_str = _build_xmp_sidecar(arc_name, "keep", stars, color, eff_cat)
                    zf.writestr(f"photos/{Path(arc_name).stem}.xmp", xmp_str.encode("utf-8"))

                    csv_writer.writerow(
                        [
                            _safe_csv_cell(arc_name),
                            _safe_csv_cell(r["filename"]),
                            "keep",
                            stars,
                            color,
                            ai_cat,
                            override_cat,
                            eff_cat,
                            active_flags,
                            r.get("cluster_id") or "",
                            _safe_csv_cell(r.get("exif_summary") or ""),
                            r.get("model_version") or "",
                        ]
                    )

                zf.writestr("kept_photos.csv", csv_buffer.getvalue().encode("utf-8"))
        except Exception:
            _cleanup_temp_file(tmp_zip_path)
            raise

        if exported_count == 0:
            _cleanup_temp_file(tmp_zip_path)
            raise HTTPException(
                status_code=404,
                detail="File asli foto yang dipilih tidak lagi ditemukan di penyimpanan lokal.",
            )

        background_tasks.add_task(_cleanup_temp_file, tmp_zip_path)
        return FileResponse(
            tmp_zip_path,
            media_type="application/zip",
            filename=f"picksel_export_{session_id}.zip",
        )

    # ------------------------------------------------------------------
    # Lightroom / Capture One XMP-Only Sidecar Export (Ultra-Light, KB)
    # ------------------------------------------------------------------
    @api.get("/sessions/{session_id}/export-xmp")
    def export_xmp_sidecars(session_id: str, background_tasks: BackgroundTasks) -> FileResponse:
        _validate_session_id(session_id)
        session = db.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Sesi tidak ditemukan.")

        rows = db.get_session_photos_raw(session_id)
        if not rows:
            raise HTTPException(status_code=400, detail="Sesi ini belum memiliki foto.")

        tmp_fd, tmp_name = tempfile.mkstemp(prefix=f"picksel_xmp_{session_id}_", suffix=".zip")
        tmp_zip_path = Path(tmp_name)
        import os

        os.close(tmp_fd)

        used_lower: set[str] = set()
        with zipfile.ZipFile(tmp_zip_path, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
            for r in rows:
                base_name = _sanitize_filename(r["filename"])
                stem = Path(base_name).stem
                xmp_name = f"{stem}.xmp"
                counter = 2
                while xmp_name.lower() in used_lower:
                    xmp_name = f"{stem}_{counter}.xmp"
                    counter += 1
                used_lower.add(xmp_name.lower())

                status = r.get("decision_status") or "undecided"
                stars = int(r.get("star_rating") or 0)
                color = str(r.get("color_label") or "none")
                eff_cat = r.get("overridden_category") or r.get("primary_category") or "bagus"
                xmp_xml = _build_xmp_sidecar(base_name, status, stars, color, eff_cat)
                zf.writestr(xmp_name, xmp_xml.encode("utf-8"))

        background_tasks.add_task(_cleanup_temp_file, tmp_zip_path)
        return FileResponse(
            tmp_zip_path,
            media_type="application/zip",
            filename=f"picksel_lightroom_xmp_{session_id}.zip",
        )

    return api


app = create_app()
