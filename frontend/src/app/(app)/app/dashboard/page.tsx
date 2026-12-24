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
  const [sessions,       setSessions]       = useState<Session[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [backendOnline,  setBackendOnline]  = useState(false);

  useEffect(() => {
    fetch("http://localhost:8000/sessions", { signal: AbortSignal.timeout(2000) })
      .then((r) => r.json())
      .then((d) => { setSessions(d.sessions ?? []); setBackendOnline(true); })
      .catch(() => setBackendOnline(false))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-[calc(100vh-56px)] bg-[var(--ivory)]">

      {/* ── Page header / instrument panel ── */}
      <div className="bg-[var(--charcoal)] border-b-2 border-[var(--brass-deep)]">
        <div className="max-w-4xl mx-auto px-5 py-8">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="stencil text-[var(--brass)] mb-2">Control Room</p>
              <h1 className="font-display text-4xl text-[var(--ivory)]">Session Log</h1>
            </div>

            {/* Status indicators panel */}
            <div className="panel-dark px-5 py-4 rounded flex items-center gap-5 shrink-0">
              <div className="text-center">
                <span className={`indicator block mx-auto mb-1.5 ${backendOnline ? "" : ""}`}
                  data-on={backendOnline ? "teal" : "off"} />
                <span className="font-mono text-[9px] uppercase tracking-widest"
                  style={{ color: backendOnline ? "var(--teal)" : "#666" }}>
                  {backendOnline ? "FASTAPI" : "OFFLINE"}
                </span>
              </div>
              <div className="w-px h-10 bg-[var(--brass-deep)]/30" />
              <div className="text-center">
                <span className="indicator block mx-auto mb-1.5" data-on="brass" />
                <span className="font-mono text-[9px] uppercase tracking-widest text-[var(--brass)]">
                  BROWSER
                </span>
              </div>
              <div className="w-px h-10 bg-[var(--brass-deep)]/30" />
              <div className="text-center">
                <span className="indicator block mx-auto mb-1.5" data-on="teal" />
                <span className="font-mono text-[9px] uppercase tracking-widest text-[var(--teal)]">
                  MODEL OK
                </span>
              </div>
            </div>
          </div>

          {/* Status text */}
          <p className="font-mono text-xs mt-4" style={{ color: backendOnline ? "var(--teal)" : "var(--brass)" }}>
            {loading
              ? "⟳ Connecting to backend..."
              : backendOnline
                ? "✓ FastAPI backend online · sessions persisted in SQLite"
                : "⚠ FastAPI offline · browser inference available · start backend for session history"}
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-5 py-10">

        {/* New session CTA */}
        <div className="flex justify-end mb-8">
          <Link href="/workspace" className="btn-primary">
            New Session
          </Link>
        </div>

        {/* Loading */}
        {loading && (
          <div className="panel-lab p-8 text-center">
            <span className="font-mono text-xs text-[var(--walnut)] opacity-60 animate-pulse">
              SCANNING BACKEND...
            </span>
          </div>
        )}

        {/* Backend offline */}
        {!loading && !backendOnline && (
          <div className="panel-lab p-8">
            <div className="flex items-center gap-3 mb-5">
              <span className="indicator" data-on="rust" />
              <span className="stencil text-[var(--rust)] text-[11px]">Backend Offline</span>
            </div>
            <p className="text-sm text-[var(--ink-muted)] mb-4 max-w-md">
              Session history requires the local FastAPI backend. You can still cull photos
              in the workspace using browser-based inference.
            </p>
            <code className="block bg-[var(--charcoal)] text-[var(--teal)] px-4 py-3 rounded font-mono text-xs mb-5 leading-relaxed border border-[var(--brass-deep)]/30">
              cd backend && uvicorn app.main:app --reload
            </code>
            <Link href="/workspace" className="btn-ghost inline-flex">
              Go to Workspace (browser engine)
            </Link>
          </div>
        )}

        {/* Empty state */}
        {!loading && backendOnline && sessions.length === 0 && (
          <div className="panel-lab p-10 text-center">
            <div className="font-display text-5xl text-[var(--brass)] opacity-30 mb-4">∅</div>
            <p className="font-mono text-sm text-[var(--walnut)] mb-6">No sessions on record.</p>
            <Link href="/workspace" className="btn-primary">Start your first session</Link>
          </div>
        )}

        {/* Session list */}
        {!loading && backendOnline && sessions.length > 0 && (
          <div className="space-y-2">
            {sessions.map((s) => (
              <Link
                key={s.id}
                href={`/workspace?session=${s.id}`}
                className="panel-lab block p-5 hover:border-[var(--walnut)] transition-colors card-lift"
              >
                <div className="flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <span className="block font-mono text-sm font-bold text-[var(--charcoal)] truncate uppercase tracking-wide">
                      {s.name ?? `SESSION ${s.id.slice(0, 8).toUpperCase()}`}
                    </span>
                    <span className="block font-mono text-xs text-[var(--ink-muted)] mt-0.5">
                      {new Date(s.created_at).toLocaleString()} · {s.photo_count ?? "—"} photos
                    </span>
                  </div>
                  <span
                    className="font-mono text-xs px-3 py-1 rounded"
                    style={{
                      background: s.status === "done" ? "var(--olive)" : "var(--walnut)",
                      color: "var(--ivory)",
                    }}
                  >
                    {s.status.toUpperCase()}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Model info instrument */}
        <div className="mt-12 panel-dark rounded p-6">
          <div className="flex items-center gap-2 mb-5 pb-4 border-b border-[var(--brass-deep)]/20">
            <span className="indicator" data-on="brass" />
            <span className="stencil text-[var(--brass)] text-[11px]">Active Inference Engine</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { label: "Architecture",  value: "EnsembleMultiLabel",        color: "var(--brass)" },
              { label: "Test Accuracy", value: "96.98%",                    color: "var(--teal)" },
              { label: "Training Data", value: "KonIQ-10k · 10,073 photos", color: "var(--ivory)" },
            ].map((m) => (
              <div key={m.label}>
                <span className="block stencil text-[var(--brass-deep)] mb-1 text-[9px]">{m.label}</span>
                <span className="block font-mono text-sm" style={{ color: m.color }}>{m.value}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 pt-4 border-t border-[var(--brass-deep)]/20 flex items-center gap-3">
            <span className="indicator" data-on="brass" />
            <span className="font-mono text-[10px] text-[var(--brass-deep)]">
              Browser engine: JSON weights · no server required
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
