"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Session {
  id: string;
  name: string | null;
  created_at: string;
  status: string;
  photo_count: number;
}

export default function DashboardPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading]   = useState(true);
  const [backendOnline, setBackendOnline] = useState(false);

  useEffect(() => {
    fetch("http://localhost:8000/sessions", { signal: AbortSignal.timeout(2000) })
      .then((r) => r.json())
      .then((d) => {
        setSessions(d.sessions ?? []);
        setBackendOnline(true);
      })
      .catch(() => {
        setBackendOnline(false);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-[calc(100vh-56px)] bg-[var(--ivory)]">
      <div className="max-w-4xl mx-auto px-5 py-16">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h1 className="font-display text-4xl text-[var(--charcoal)]">Sessions</h1>
            <p className="text-sm text-[var(--ink-muted)] mt-1">
              {backendOnline
                ? "Connected to FastAPI backend · sessions persisted in SQLite"
                : "FastAPI offline · start the backend to view persisted sessions"}
            </p>
          </div>
          <Link href="/workspace" className="btn-primary">New session</Link>
        </div>

        {loading && (
          <div className="text-sm text-[var(--ink-muted)] animate-pulse">Loading sessions…</div>
        )}

        {!loading && !backendOnline && (
          <div className="bg-white border border-[var(--border-warm)] rounded-sm p-8 text-center">
            <p className="text-sm text-[var(--ink-muted)] mb-4">
              The FastAPI backend is not running. Session history requires the local Python server.
            </p>
            <code className="block bg-[var(--ivory)] px-4 py-3 rounded text-xs font-mono text-[var(--charcoal)] mb-4 text-left">
              cd backend && uvicorn app.main:app --reload
            </code>
            <p className="text-xs text-[var(--ink-muted)]">
              You can still cull photos in <Link href="/workspace" className="underline">the workspace</Link> using the browser engine.
            </p>
          </div>
        )}

        {!loading && backendOnline && sessions.length === 0 && (
          <div className="bg-white border border-[var(--border-warm)] rounded-sm p-8 text-center">
            <p className="text-sm text-[var(--ink-muted)] mb-4">No sessions yet.</p>
            <Link href="/workspace" className="btn-primary">Start your first session</Link>
          </div>
        )}

        {!loading && backendOnline && sessions.length > 0 && (
          <div className="space-y-3">
            {sessions.map((s) => (
              <Link
                key={s.id}
                href={`/workspace?session=${s.id}`}
                className="block bg-white border border-[var(--border-warm)] rounded-sm p-5
                           hover:border-[var(--charcoal)]/30 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-[var(--charcoal)] truncate">
                      {s.name ?? `Session ${s.id.slice(0, 8)}`}
                    </span>
                    <span className="block text-xs text-[var(--ink-muted)] font-mono mt-0.5">
                      {new Date(s.created_at).toLocaleString()} · {s.photo_count ?? "—"} photos
                    </span>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded font-mono ${
                    s.status === "done" ? "bg-green-50 text-green-700" : "bg-[var(--ivory)] text-[var(--ink-muted)]"
                  }`}>
                    {s.status}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Model info card */}
        <div className="mt-12 bg-[var(--charcoal)] rounded-sm p-6">
          <p className="text-xs font-mono text-white/50 mb-3">Active model</p>
          <div className="grid grid-cols-3 gap-6">
            {[
              { label: "Architecture",   value: "EnsembleMultiLabel" },
              { label: "Test accuracy",  value: "96.98%" },
              { label: "Training data",  value: "KonIQ-10k · 10,073 photos" },
            ].map((m) => (
              <div key={m.label}>
                <span className="block text-xs text-white/40 mb-0.5">{m.label}</span>
                <span className="block text-sm text-white font-mono">{m.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
