"""SQLite database access layer for Picksel.

Fixes applied from senior audit:
  - Uses explicit ``BEGIN IMMEDIATE`` write transactions (eliminates SQLITE_BUSY DEFERRED deadlocks).
  - Pushes filtering, pagination, and ``GROUP BY`` counting into SQL (eliminates O(N) full-table JSON parsing).
  - Supports Aftershoot metadata: session names, EXIF summary, capture timestamps, 64-bit dHash
    duplicate clusters, star ratings (0-5), color labels, and explicit per-photo analysis error tracking.
  - Auto-migrates existing SQLite databases cleanly without data loss.
"""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from ml import config as ml_config


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def default_session_settings() -> dict[str, Any]:
    return {
        "thresholds": dict(ml_config.DEFAULT_THRESHOLDS),
        "compositionMode": "center",
        "shootPreset": "custom",
        "cullingMode": "automated",
        "duplicateThreshold": 10,
    }


SCHEMA_SQL = """
PRAGMA journal_mode=WAL;
PRAGMA synchronous=NORMAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    name TEXT,
    created_at TEXT NOT NULL,
    settings_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'idle',
    total_photos INTEGER NOT NULL DEFAULT 0,
    processed_photos INTEGER NOT NULL DEFAULT 0,
    error_message TEXT
);

CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    original_path TEXT NOT NULL,
    thumb_path TEXT,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    file_size INTEGER NOT NULL DEFAULT 0,
    exif_summary TEXT DEFAULT '',
    captured_at TEXT,
    dhash TEXT,
    cluster_id TEXT,
    is_cluster_pick INTEGER NOT NULL DEFAULT 0,
    analysis_error TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_photos_session ON photos(session_id);

CREATE TABLE IF NOT EXISTS analyses (
    photo_id TEXT PRIMARY KEY,
    probabilities_json TEXT NOT NULL,
    flags_json TEXT NOT NULL,
    primary_category TEXT NOT NULL,
    model_version TEXT NOT NULL,
    features_json TEXT NOT NULL,
    reasons_json TEXT NOT NULL,
    histogram_json TEXT NOT NULL,
    analyzed_at TEXT NOT NULL,
    FOREIGN KEY (photo_id) REFERENCES photos(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_analyses_analyzed_at ON analyses(analyzed_at DESC);

CREATE TABLE IF NOT EXISTS decisions (
    photo_id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'undecided',
    overridden_category TEXT,
    star_rating INTEGER NOT NULL DEFAULT 0,
    color_label TEXT NOT NULL DEFAULT 'none',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (photo_id) REFERENCES photos(id) ON DELETE CASCADE
);
"""


def _safe_json_dumps(obj: Any, ensure_ascii: bool = True) -> str:
    """Serialize JSON strictly rejecting NaN/Infinity so browser JSON.parse never fails."""
    def _clean(val: Any) -> Any:
        if isinstance(val, float):
            if val != val or val in (float("inf"), float("-inf")):
                return 0.0
            return val
        if isinstance(val, dict):
            return {k: _clean(v) for k, v in val.items()}
        if isinstance(val, list):
            return [_clean(v) for v in val]
        return val

    return json.dumps(_clean(obj), ensure_ascii=ensure_ascii, allow_nan=False)


class Database:
    """SQLite persistence layer with concurrency-safe BEGIN IMMEDIATE writes."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(
            str(self.db_path),
            timeout=30.0,
            isolation_level=None,  # Explicit transaction control
            check_same_thread=False,
        )
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON;")
        conn.execute("PRAGMA busy_timeout=30000;")
        return conn

    @contextmanager
    def read_connection(self) -> Iterator[sqlite3.Connection]:
        conn = self._connect()
        try:
            yield conn
        finally:
            conn.close()

    @contextmanager
    def connection(self) -> Iterator[sqlite3.Connection]:
        """Write-safe transaction using BEGIN IMMEDIATE to prevent WAL upgrade deadlocks."""
        conn = self._connect()
        try:
            conn.execute("BEGIN IMMEDIATE;")
            yield conn
            conn.execute("COMMIT;")
        except Exception:
            try:
                conn.execute("ROLLBACK;")
            except sqlite3.Error:
                pass
            raise
        finally:
            conn.close()

    def _init_schema(self) -> None:
        conn = self._connect()
        try:
            conn.executescript(SCHEMA_SQL)
            # Safe additive migrations for pre-existing Picksel DBs
            self._ensure_column(conn, "sessions", "name", "TEXT")
            self._ensure_column(conn, "photos", "exif_summary", "TEXT DEFAULT ''")
            self._ensure_column(conn, "photos", "captured_at", "TEXT")
            self._ensure_column(conn, "photos", "dhash", "TEXT")
            self._ensure_column(conn, "photos", "cluster_id", "TEXT")
            self._ensure_column(conn, "photos", "is_cluster_pick", "INTEGER NOT NULL DEFAULT 0")
            self._ensure_column(conn, "photos", "analysis_error", "TEXT")
            self._ensure_column(conn, "decisions", "star_rating", "INTEGER NOT NULL DEFAULT 0")
            self._ensure_column(conn, "decisions", "color_label", "TEXT NOT NULL DEFAULT 'none'")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_photos_session_cluster ON photos(session_id, cluster_id)")
            # Recover any sessions left stuck in 'running' after an abrupt server restart
            conn.execute(
                "UPDATE sessions SET status = 'idle' WHERE status = 'running'"
            )
        finally:
            conn.close()

    @staticmethod
    def _ensure_column(conn: sqlite3.Connection, table: str, column: str, col_def: str) -> None:
        cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
        if column not in cols:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_def}")

    # ------------------------------------------------------------------
    # Sessions
    # ------------------------------------------------------------------
    def create_session(
        self,
        session_id: str,
        settings: dict[str, Any] | None = None,
        name: str | None = None,
    ) -> dict[str, Any]:
        now = utc_now_iso()
        cfg = {**default_session_settings(), **(settings or {})}
        session_name = name or cfg.pop("name", None) or f"Sesi {session_id[:6]}"
        with self.connection() as conn:
            conn.execute(
                """
                INSERT INTO sessions (id, name, created_at, settings_json, status, total_photos, processed_photos)
                VALUES (?, ?, ?, ?, 'idle', 0, 0)
                """,
                (session_id, session_name, now, _safe_json_dumps(cfg)),
            )
        return self.get_session(session_id)  # type: ignore[return-value]

    def get_session(self, session_id: str) -> dict[str, Any] | None:
        with self.read_connection() as conn:
            row = conn.execute("SELECT * FROM sessions WHERE id = ?", (session_id,)).fetchone()
            return self._row_to_session(row) if row is not None else None

    def list_sessions(self, limit: int = 25) -> list[dict[str, Any]]:
        with self.read_connection() as conn:
            rows = conn.execute(
                "SELECT * FROM sessions ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
            return [self._row_to_session(r) for r in rows]

    def delete_session(self, session_id: str) -> bool:
        with self.connection() as conn:
            cur = conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
            return cur.rowcount > 0

    def update_session_status(
        self,
        session_id: str,
        status: str,
        total_photos: int | None = None,
        processed_photos: int | None = None,
        error_message: str | None = None,
    ) -> None:
        with self.connection() as conn:
            conn.execute(
                """
                UPDATE sessions
                SET status = ?,
                    total_photos = COALESCE(?, total_photos),
                    processed_photos = COALESCE(?, processed_photos),
                    error_message = ?
                WHERE id = ?
                """,
                (status, total_photos, processed_photos, error_message, session_id),
            )

    def sync_session_totals(self, session_id: str, status: str | None = None, error_message: str | None = None) -> None:
        """Recompute exact total_photos & processed_photos directly from SQLite tables."""
        with self.connection() as conn:
            row = conn.execute(
                """
                SELECT COUNT(p.id) AS total,
                       SUM(CASE WHEN a.photo_id IS NOT NULL OR p.analysis_error IS NOT NULL THEN 1 ELSE 0 END) AS done
                FROM photos p
                LEFT JOIN analyses a ON a.photo_id = p.id
                WHERE p.session_id = ?
                """,
                (session_id,),
            ).fetchone()
            total = int(row["total"] or 0) if row else 0
            done = int(row["done"] or 0) if row else 0
            if status is not None:
                conn.execute(
                    """
                    UPDATE sessions
                    SET status = ?, total_photos = ?, processed_photos = ?, error_message = ?
                    WHERE id = ?
                    """,
                    (status, total, done, error_message, session_id),
                )
            else:
                conn.execute(
                    "UPDATE sessions SET total_photos = ?, processed_photos = ? WHERE id = ?",
                    (total, done, session_id),
                )

    def increment_session_processed(self, session_id: str, delta: int = 1) -> None:
        with self.connection() as conn:
            conn.execute(
                "UPDATE sessions SET processed_photos = processed_photos + ? WHERE id = ?",
                (delta, session_id),
            )

    def update_session_settings(self, session_id: str, settings: dict[str, Any]) -> dict[str, Any] | None:
        clean = dict(settings)
        name = clean.pop("name", None)
        with self.connection() as conn:
            if name:
                conn.execute(
                    "UPDATE sessions SET settings_json = ?, name = ? WHERE id = ?",
                    (_safe_json_dumps(clean), name, session_id),
                )
            else:
                conn.execute(
                    "UPDATE sessions SET settings_json = ? WHERE id = ?",
                    (_safe_json_dumps(clean), session_id),
                )
        return self.get_session(session_id)

    @staticmethod
    def _row_to_session(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"] or f"Sesi {row['id'][:6]}",
            "createdAt": row["created_at"],
            "settings": {**default_session_settings(), **json.loads(row["settings_json"])},
            "status": row["status"],
            "totalPhotos": row["total_photos"],
            "processedPhotos": row["processed_photos"],
            "errorMessage": row["error_message"],
        }

    # ------------------------------------------------------------------
    # Photos & Analyses
    # ------------------------------------------------------------------
    def insert_photos_batch(self, session_id: str, records: list[dict[str, Any]]) -> None:
        """Insert a chunk of uploaded photos inside one atomic transaction."""
        if not records:
            return
        now = utc_now_iso()
        with self.connection() as conn:
            conn.executemany(
                """
                INSERT INTO photos (
                    id, session_id, filename, original_path, thumb_path,
                    width, height, file_size, exif_summary, captured_at, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        r["photo_id"],
                        session_id,
                        r["filename"],
                        r["original_path"],
                        r.get("thumb_path"),
                        int(r.get("width", 0)),
                        int(r.get("height", 0)),
                        int(r.get("file_size", 0)),
                        str(r.get("exif_summary", "") or ""),
                        r.get("captured_at"),
                        now,
                    )
                    for r in records
                ],
            )
            conn.executemany(
                """
                INSERT INTO decisions (photo_id, status, overridden_category, star_rating, color_label, updated_at)
                VALUES (?, 'undecided', NULL, 0, 'none', ?)
                """,
                [(r["photo_id"], now) for r in records],
            )
            conn.execute(
                "UPDATE sessions SET total_photos = (SELECT COUNT(*) FROM photos WHERE session_id = ?) WHERE id = ?",
                (session_id, session_id),
            )

    def insert_photo(
        self,
        photo_id: str,
        session_id: str,
        filename: str,
        original_path: str,
        width: int,
        height: int,
        file_size: int,
        thumb_path: str | None = None,
        exif_summary: str = "",
        captured_at: str | None = None,
    ) -> None:
        self.insert_photos_batch(
            session_id,
            [
                {
                    "photo_id": photo_id,
                    "filename": filename,
                    "original_path": original_path,
                    "thumb_path": thumb_path,
                    "width": width,
                    "height": height,
                    "file_size": file_size,
                    "exif_summary": exif_summary,
                    "captured_at": captured_at,
                }
            ],
        )

    def save_analysis(
        self,
        photo_id: str,
        thumb_path: str | None,
        width: int,
        height: int,
        probabilities: dict[str, float],
        flags: dict[str, bool],
        primary_category: str,
        model_version: str,
        features: dict[str, float],
        reasons: dict[str, str],
        histogram: list[int],
        dhash: str | None = None,
        exif_summary: str | None = None,
        captured_at: str | None = None,
        session_id_for_inc: str | None = None,
    ) -> None:
        now = utc_now_iso()
        with self.connection() as conn:
            conn.execute(
                """
                UPDATE photos
                SET thumb_path = COALESCE(?, thumb_path),
                    width = ?,
                    height = ?,
                    dhash = COALESCE(?, dhash),
                    exif_summary = CASE WHEN ? IS NOT NULL AND ? != '' THEN ? ELSE exif_summary END,
                    captured_at = COALESCE(?, captured_at),
                    analysis_error = NULL
                WHERE id = ?
                """,
                (
                    thumb_path,
                    width,
                    height,
                    dhash,
                    exif_summary,
                    exif_summary,
                    exif_summary,
                    captured_at,
                    photo_id,
                ),
            )
            conn.execute(
                """
                INSERT INTO analyses (
                    photo_id, probabilities_json, flags_json, primary_category,
                    model_version, features_json, reasons_json, histogram_json, analyzed_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(photo_id) DO UPDATE SET
                    probabilities_json = excluded.probabilities_json,
                    flags_json = excluded.flags_json,
                    primary_category = excluded.primary_category,
                    model_version = excluded.model_version,
                    features_json = excluded.features_json,
                    reasons_json = excluded.reasons_json,
                    histogram_json = excluded.histogram_json,
                    analyzed_at = excluded.analyzed_at
                """,
                (
                    photo_id,
                    _safe_json_dumps(probabilities),
                    _safe_json_dumps(flags),
                    primary_category,
                    model_version,
                    _safe_json_dumps(features),
                    _safe_json_dumps(reasons, ensure_ascii=False),
                    _safe_json_dumps(histogram),
                    now,
                ),
            )
            if session_id_for_inc:
                conn.execute(
                    "UPDATE sessions SET processed_photos = processed_photos + 1 WHERE id = ?",
                    (session_id_for_inc,),
                )

    def save_analyses_batch(self, items: list[dict[str, Any]]) -> None:
        """Batch-write re-analyzed scores in a single atomic transaction."""
        if not items:
            return
        now = utc_now_iso()
        with self.connection() as conn:
            conn.executemany(
                """
                INSERT INTO analyses (
                    photo_id, probabilities_json, flags_json, primary_category,
                    model_version, features_json, reasons_json, histogram_json, analyzed_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(photo_id) DO UPDATE SET
                    probabilities_json = excluded.probabilities_json,
                    flags_json = excluded.flags_json,
                    primary_category = excluded.primary_category,
                    model_version = excluded.model_version,
                    features_json = excluded.features_json,
                    reasons_json = excluded.reasons_json,
                    histogram_json = excluded.histogram_json,
                    analyzed_at = excluded.analyzed_at
                """,
                [
                    (
                        it["photo_id"],
                        _safe_json_dumps(it["probabilities"]),
                        _safe_json_dumps(it["flags"]),
                        it["primary_category"],
                        it["model_version"],
                        _safe_json_dumps(it["features"]),
                        _safe_json_dumps(it["reasons"], ensure_ascii=False),
                        _safe_json_dumps(it["histogram"]),
                        now,
                    )
                    for it in items
                ],
            )

    def save_analysis_error(self, photo_id: str, error_msg: str, session_id_for_inc: str | None = None) -> None:
        with self.connection() as conn:
            conn.execute(
                "UPDATE photos SET analysis_error = ? WHERE id = ?",
                (error_msg[:400], photo_id),
            )
            if session_id_for_inc:
                conn.execute(
                    "UPDATE sessions SET processed_photos = processed_photos + 1 WHERE id = ?",
                    (session_id_for_inc,),
                )

    def save_clusters_batch(self, assignments: list[tuple[str | None, int, str]]) -> None:
        """Persist duplicate/burst cluster assignments ``(cluster_id, is_cluster_pick, photo_id)``."""
        if not assignments:
            return
        with self.connection() as conn:
            conn.executemany(
                "UPDATE photos SET cluster_id = ?, is_cluster_pick = ? WHERE id = ?",
                assignments,
            )

    def get_session_photos_raw(self, session_id: str) -> list[dict[str, Any]]:
        """Fetch full photo + analysis + decision records (for analyzer & export)."""
        with self.read_connection() as conn:
            rows = conn.execute(
                """
                SELECT p.*, a.probabilities_json, a.flags_json, a.primary_category,
                       a.model_version, a.features_json, a.reasons_json, a.histogram_json,
                       d.status AS decision_status, d.overridden_category,
                       d.star_rating, d.color_label
                FROM photos p
                LEFT JOIN analyses a ON a.photo_id = p.id
                LEFT JOIN decisions d ON d.photo_id = p.id
                WHERE p.session_id = ?
                ORDER BY COALESCE(p.captured_at, p.created_at) ASC, p.filename ASC
                """,
                (session_id,),
            ).fetchall()
            return [dict(r) for r in rows]

    def get_group_counts(self, session_id: str) -> dict[str, Any]:
        """Compute counts via SQL GROUP BY (O(1) memory, no JSON deserialization)."""
        groups: dict[str, int] = {
            "all": 0,
            "bagus": 0,
            "blur": 0,
            "off_center": 0,
            "poor_quality": 0,
            "overexposed": 0,
            "underexposed": 0,
        }
        decisions: dict[str, int] = {"keep": 0, "reject": 0, "undecided": 0}

        with self.read_connection() as conn:
            totals_row = conn.execute(
                """
                SELECT COUNT(p.id) AS total,
                       SUM(CASE WHEN a.primary_category IS NOT NULL THEN 1 ELSE 0 END) AS analyzed
                FROM photos p
                LEFT JOIN analyses a ON a.photo_id = p.id
                WHERE p.session_id = ?
                """,
                (session_id,),
            ).fetchone()
            total = int(totals_row["total"] or 0) if totals_row else 0
            analyzed = int(totals_row["analyzed"] or 0) if totals_row else 0
            groups["all"] = total

            for row in conn.execute(
                """
                SELECT COALESCE(d.overridden_category, a.primary_category) AS eff, COUNT(*) AS cnt
                FROM photos p
                LEFT JOIN analyses a ON a.photo_id = p.id
                LEFT JOIN decisions d ON d.photo_id = p.id
                WHERE p.session_id = ?
                GROUP BY eff
                """,
                (session_id,),
            ).fetchall():
                eff = row["eff"]
                if eff in groups:
                    groups[eff] = int(row["cnt"])

            for row in conn.execute(
                """
                SELECT COALESCE(d.status, 'undecided') AS st, COUNT(*) AS cnt
                FROM photos p
                LEFT JOIN decisions d ON d.photo_id = p.id
                WHERE p.session_id = ?
                GROUP BY st
                """,
                (session_id,),
            ).fetchall():
                st = row["st"]
                if st in decisions:
                    decisions[st] = int(row["cnt"])

        return {
            "sessionId": session_id,
            "total": total,
            "analyzed": analyzed,
            "groups": groups,
            "decisions": decisions,
        }

    def list_photos_paginated(
        self,
        session_id: str,
        group: str = "all",
        decision: str | None = None,
        page: int = 1,
        page_size: int = 60,
        min_stars: int = 0,
        color_label: str | None = None,
        search: str | None = None,
        sort_by: str = "filename",
    ) -> dict[str, Any]:
        """Return paginated lightweight photo cards using SQL WHERE + LIMIT/OFFSET."""
        where_clauses = ["p.session_id = ?"]
        params: list[Any] = [session_id]

        if group and group != "all":
            where_clauses.append("COALESCE(d.overridden_category, a.primary_category, 'pending') = ?")
            params.append(group)
        if decision and decision != "all":
            where_clauses.append("COALESCE(d.status, 'undecided') = ?")
            params.append(decision)
        if min_stars > 0:
            where_clauses.append("COALESCE(d.star_rating, 0) >= ?")
            params.append(min_stars)
        if color_label and color_label != "all":
            where_clauses.append("COALESCE(d.color_label, 'none') = ?")
            params.append(color_label)
        if search and search.strip():
            where_clauses.append("(LOWER(p.filename) LIKE ? OR LOWER(COALESCE(p.exif_summary, '')) LIKE ?)")
            term = f"%{search.strip().lower()}%"
            params.extend([term, term])

        where_sql = " AND ".join(where_clauses)

        order_sql = {
            "filename": "p.filename ASC",
            "time": "COALESCE(p.captured_at, p.created_at) ASC, p.filename ASC",
            "stars": "COALESCE(d.star_rating, 0) DESC, p.filename ASC",
            "cluster": "COALESCE(p.cluster_id, 'zzz') ASC, p.is_cluster_pick DESC, p.filename ASC",
        }.get(sort_by, "p.filename ASC")

        with self.read_connection() as conn:
            total_row = conn.execute(
                f"""
                SELECT COUNT(*) AS cnt
                FROM photos p
                LEFT JOIN analyses a ON a.photo_id = p.id
                LEFT JOIN decisions d ON d.photo_id = p.id
                WHERE {where_sql}
                """,
                params,
            ).fetchone()
            total = int(total_row["cnt"] or 0) if total_row else 0
            total_pages = max(1, (total + page_size - 1) // page_size)
            safe_page = max(1, min(page, total_pages))
            offset = (safe_page - 1) * page_size

            rows = conn.execute(
                f"""
                SELECT p.id, p.session_id, p.filename, p.thumb_path, p.width, p.height,
                       p.file_size, p.exif_summary, p.captured_at, p.dhash,
                       p.cluster_id, p.is_cluster_pick, p.analysis_error,
                       a.probabilities_json, a.flags_json, a.primary_category, a.model_version,
                       d.status AS decision_status, d.overridden_category,
                       d.star_rating, d.color_label, d.updated_at AS decision_updated_at
                FROM photos p
                LEFT JOIN analyses a ON a.photo_id = p.id
                LEFT JOIN decisions d ON d.photo_id = p.id
                WHERE {where_sql}
                ORDER BY {order_sql}
                LIMIT ? OFFSET ?
                """,
                [*params, page_size, offset],
            ).fetchall()

        items: list[dict[str, Any]] = []
        for r in rows:
            effective_group = r["overridden_category"] or r["primary_category"] or (
                "error" if r["analysis_error"] else "pending"
            )
            items.append(
                {
                    "id": r["id"],
                    "sessionId": r["session_id"],
                    "filename": r["filename"],
                    "width": r["width"],
                    "height": r["height"],
                    "fileSize": r["file_size"],
                    "exifSummary": r["exif_summary"] or "",
                    "capturedAt": r["captured_at"],
                    "dhash": r["dhash"],
                    "clusterId": r["cluster_id"],
                    "isClusterPick": bool(r["is_cluster_pick"]),
                    "analysisError": r["analysis_error"],
                    "hasThumb": bool(r["thumb_path"]),
                    "thumbUrl": f"/photos/{r['id']}/thumb" if r["thumb_path"] else None,
                    "probabilities": json.loads(r["probabilities_json"]) if r["probabilities_json"] else {},
                    "flags": json.loads(r["flags_json"]) if r["flags_json"] else {},
                    "primaryCategory": r["primary_category"],
                    "effectiveCategory": effective_group,
                    "modelVersion": r["model_version"],
                    "decision": {
                        "status": r["decision_status"] or "undecided",
                        "overriddenCategory": r["overridden_category"],
                        "starRating": int(r["star_rating"] or 0),
                        "colorLabel": r["color_label"] or "none",
                        "updatedAt": r["decision_updated_at"],
                    },
                }
            )

        return {
            "items": items,
            "total": total,
            "page": safe_page,
            "pageSize": page_size,
            "totalPages": total_pages,
        }

    def list_recent_analyzed_thumbs(self, session_id: str, limit: int = 24) -> list[dict[str, Any]]:
        with self.read_connection() as conn:
            rows = conn.execute(
                """
                SELECT p.id, p.filename, p.thumb_path, a.primary_category, a.flags_json,
                       d.overridden_category, d.status AS decision_status
                FROM photos p
                JOIN analyses a ON a.photo_id = p.id
                LEFT JOIN decisions d ON d.photo_id = p.id
                WHERE p.session_id = ?
                ORDER BY a.analyzed_at DESC
                LIMIT ?
                """,
                (session_id, limit),
            ).fetchall()
            return [
                {
                    "id": r["id"],
                    "filename": r["filename"],
                    "thumbUrl": f"/photos/{r['id']}/thumb" if r["thumb_path"] else None,
                    "primaryCategory": r["overridden_category"] or r["primary_category"],
                    "flags": json.loads(r["flags_json"]),
                    "decisionStatus": r["decision_status"] or "undecided",
                }
                for r in rows
            ]

    def get_photo_detail(self, photo_id: str) -> dict[str, Any] | None:
        with self.read_connection() as conn:
            r = conn.execute(
                """
                SELECT p.*, a.probabilities_json, a.flags_json, a.primary_category,
                       a.model_version, a.features_json, a.reasons_json, a.histogram_json, a.analyzed_at,
                       d.status AS decision_status, d.overridden_category,
                       d.star_rating, d.color_label, d.updated_at AS decision_updated_at
                FROM photos p
                LEFT JOIN analyses a ON a.photo_id = p.id
                LEFT JOIN decisions d ON d.photo_id = p.id
                WHERE p.id = ?
                """,
                (photo_id,),
            ).fetchone()
            if r is None:
                return None

            ai_cat = r["primary_category"]
            overridden = r["overridden_category"]
            return {
                "id": r["id"],
                "sessionId": r["session_id"],
                "filename": r["filename"],
                "originalPath": r["original_path"],
                "thumbPath": r["thumb_path"],
                "width": r["width"],
                "height": r["height"],
                "fileSize": r["file_size"],
                "exifSummary": r["exif_summary"] or "",
                "capturedAt": r["captured_at"],
                "dhash": r["dhash"],
                "clusterId": r["cluster_id"],
                "isClusterPick": bool(r["is_cluster_pick"]),
                "analysisError": r["analysis_error"],
                "hasThumb": bool(r["thumb_path"]),
                "thumbUrl": f"/photos/{r['id']}/thumb" if r["thumb_path"] else None,
                "originalUrl": f"/photos/{r['id']}/original",
                "probabilities": json.loads(r["probabilities_json"]) if r["probabilities_json"] else {},
                "flags": json.loads(r["flags_json"]) if r["flags_json"] else {},
                "primaryCategory": ai_cat,
                "effectiveCategory": overridden or ai_cat or ("error" if r["analysis_error"] else "pending"),
                "modelVersion": r["model_version"],
                "features": json.loads(r["features_json"]) if r["features_json"] else {},
                "reasons": json.loads(r["reasons_json"]) if r["reasons_json"] else {},
                "histogram": json.loads(r["histogram_json"]) if r["histogram_json"] else [],
                "analyzedAt": r["analyzed_at"],
                "decision": {
                    "status": r["decision_status"] or "undecided",
                    "overriddenCategory": overridden,
                    "starRating": int(r["star_rating"] or 0),
                    "colorLabel": r["color_label"] or "none",
                    "updatedAt": r["decision_updated_at"],
                },
            }

    # ------------------------------------------------------------------
    # Decisions (User ALWAYS overrides AI)
    # ------------------------------------------------------------------
    def update_decision(
        self,
        photo_id: str,
        status: str | None = None,
        overridden_category: str | None = None,
        update_override: bool = False,
        star_rating: int | None = None,
        color_label: str | None = None,
    ) -> dict[str, Any] | None:
        now = utc_now_iso()
        with self.connection() as conn:
            exists = conn.execute("SELECT id FROM photos WHERE id = ?", (photo_id,)).fetchone()
            if exists is None:
                return None
            current = conn.execute("SELECT * FROM decisions WHERE photo_id = ?", (photo_id,)).fetchone()
            cur_status = current["status"] if current else "undecided"
            cur_override = current["overridden_category"] if current else None
            cur_stars = int(current["star_rating"] or 0) if current else 0
            cur_color = (current["color_label"] or "none") if current else "none"

            new_status = status if status is not None else cur_status
            new_override = overridden_category if update_override else cur_override
            new_stars = star_rating if star_rating is not None else cur_stars
            new_color = color_label if color_label is not None else cur_color

            conn.execute(
                """
                INSERT INTO decisions (photo_id, status, overridden_category, star_rating, color_label, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(photo_id) DO UPDATE SET
                    status = excluded.status,
                    overridden_category = excluded.overridden_category,
                    star_rating = excluded.star_rating,
                    color_label = excluded.color_label,
                    updated_at = excluded.updated_at
                """,
                (photo_id, new_status, new_override, new_stars, new_color, now),
            )
        return self.get_photo_detail(photo_id)

    def bulk_update_decisions(
        self,
        session_id: str,
        photo_ids: list[str] | None,
        group: str | None,
        status: str | None = None,
        overridden_category: str | None = None,
        update_override: bool = False,
        star_rating: int | None = None,
        color_label: str | None = None,
    ) -> int:
        """Apply a bulk decision atomically in SQL without N+1 queries or empty-list fallthrough."""
        now = utc_now_iso()
        with self.connection() as conn:
            if photo_ids is not None:
                if len(photo_ids) == 0:
                    return 0
                placeholders = ",".join("?" for _ in photo_ids)
                target_rows = conn.execute(
                    f"SELECT id FROM photos WHERE session_id = ? AND id IN ({placeholders})",
                    [session_id, *photo_ids],
                ).fetchall()
                target_ids = [r["id"] for r in target_rows]
            elif group:
                if group == "all":
                    target_rows = conn.execute(
                        "SELECT id FROM photos WHERE session_id = ?",
                        (session_id,),
                    ).fetchall()
                else:
                    target_rows = conn.execute(
                        """
                        SELECT p.id
                        FROM photos p
                        LEFT JOIN analyses a ON a.photo_id = p.id
                        LEFT JOIN decisions d ON d.photo_id = p.id
                        WHERE p.session_id = ?
                          AND COALESCE(d.overridden_category, a.primary_category, 'pending') = ?
                        """,
                        (session_id, group),
                    ).fetchall()
                target_ids = [r["id"] for r in target_rows]
            else:
                return 0

            if not target_ids:
                return 0

            placeholders = ",".join("?" for _ in target_ids)
            conn.execute(
                f"""
                INSERT INTO decisions (photo_id, status, overridden_category, star_rating, color_label, updated_at)
                SELECT p.id,
                       COALESCE(?, COALESCE(d.status, 'undecided')),
                       CASE WHEN ? THEN ? ELSE d.overridden_category END,
                       COALESCE(?, COALESCE(d.star_rating, 0)),
                       COALESCE(?, COALESCE(d.color_label, 'none')),
                       ?
                FROM photos p
                LEFT JOIN decisions d ON d.photo_id = p.id
                WHERE p.id IN ({placeholders})
                ON CONFLICT(photo_id) DO UPDATE SET
                    status = excluded.status,
                    overridden_category = excluded.overridden_category,
                    star_rating = excluded.star_rating,
                    color_label = excluded.color_label,
                    updated_at = excluded.updated_at
                """,
                [
                    status,
                    1 if update_override else 0,
                    overridden_category,
                    star_rating,
                    color_label,
                    now,
                    *target_ids,
                ],
            )
            return len(target_ids)
