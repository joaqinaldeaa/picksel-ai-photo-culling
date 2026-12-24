"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Session {
  id: string;
  name: string | null;
  created_at: string;
  updated_at: string;
  status: string;
  photo_count: number;
  kept_count: number;
}

export default function ProjectsPage() {
  const [sessions, setSessions]     = useState<Session[]>([]);
  const [loading, setLoading]       = useState(true);
  const [backendOnline, setBackend] = useState(false);
  const [deleting, setDeleting]     = useState<string | null>(null);

  const loadSessions = () => {
    setLoading(true);
    fetch("http://localhost:8000/sessions", { signal: AbortSignal.timeout(3000) })
      .then((r) => r.json())
      .then((d) => { setSessions(d.sessions ?? []); setBackend(true); })
      .catch(() => setBackend(false))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadSessions(); }, []);

  const handleDelete = async (id: string) => {
    if (!confirm(`Delete session ${id}? This cannot be undone.`)) return;
    setDeleting(id);
    await fetch(`http://localhost:8000/sessions/${id}`, { method: "DELETE" }).catch(() => {});
    setDeleting(null);
    loadSessions();
  };

  return (
    <div className="min-h-[calc(100vh-56px)] bg-[var(--ivory)]">
      <div className="max-w-4xl mx-auto px-5 py-16">
        <div className="flex items-center justify-between mb-10">
          <h1 className="font-display text-4xl text-[var(--charcoal)]">Session library</h1>
          <div className="flex gap-3">
            <button onClick={loadSessions} className="btn-ghost text-sm py-1.5">Refresh</button>
            <Link href="/workspace" className="btn-primary">New session</Link>
          </div>
        </div>

        {!backendOnline && !loading && (
          <div className="bg-white border border-[var(--border-warm)] rounded-sm p-8 text-center">
            <p className="text-sm text-[var(--ink-muted)] mb-3">
              FastAPI backend not running — session history requires the local Python server.
            </p>
            <code className="block bg-[var(--ivory)] px-4 py-3 rounded text-xs font-mono mb-3 text-left">
              uvicorn backend.app.main:app --reload
            </code>
          </div>
        )}

        {loading && <p className="text-sm text-[var(--ink-muted)] animate-pulse">Loading…</p>}

        {!loading && backendOnline && sessions.length === 0 && (
          <div className="bg-white border border-[var(--border-warm)] rounded-sm p-8 text-center">
            <p className="text-sm text-[var(--ink-muted)] mb-4">No sessions found.</p>
            <Link href="/workspace" className="btn-primary">Start culling</Link>
          </div>
        )}

        {!loading && sessions.length > 0 && (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-4 bg-white border border-[var(--border-warm)] rounded-sm px-5 py-4"
              >
                <div className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-[var(--charcoal)] truncate">
                    {s.name ?? `Session ${s.id.slice(0, 8)}`}
                  </span>
                  <span className="block text-xs text-[var(--ink-muted)] font-mono mt-0.5">
                    {new Date(s.created_at).toLocaleDateString()} · {s.photo_count ?? "—"} photos
                    {typeof s.kept_count === "number" ? ` · ${s.kept_count} kept` : ""}
                  </span>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Link
                    href={`/workspace?session=${s.id}`}
                    className="text-xs font-medium px-3 py-1.5 bg-[var(--ivory)] border border-[var(--border-warm)] rounded hover:border-[var(--charcoal)]/30 transition-colors"
                  >
                    Open
                  </Link>
                  <button
                    onClick={() => handleDelete(s.id)}
                    disabled={deleting === s.id}
                    className="text-xs text-[var(--ink-muted)] px-2 py-1.5 hover:text-red-600 transition-colors"
                  >
                    {deleting === s.id ? "…" : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
