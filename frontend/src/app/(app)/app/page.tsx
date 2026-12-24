"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function AppPage() {
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("http://localhost:8000/health", { signal: AbortSignal.timeout(2000) })
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));
  }, []);

  return (
    <div className="min-h-[calc(100vh-56px)] bg-[var(--ivory)] flex flex-col items-center justify-center px-5 py-20">
      <div className="max-w-lg w-full text-center">
        <p className="section-label justify-center mb-6">Application</p>
        <h1 className="font-display text-5xl text-[var(--charcoal)] mb-5 leading-tight">
          Start a culling session.
        </h1>
        <p className="text-[var(--ink-muted)] mb-8 leading-relaxed">
          Drop your photos into the workspace. Picksel runs every technical quality check
          before you begin reviewing — locally on your machine.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/workspace" className="btn-primary">
            Open Workspace
          </Link>
          <Link href="/app/dashboard" className="btn-ghost">
            View sessions
          </Link>
        </div>

        {/* Backend status */}
        <div className="mt-10 inline-flex items-center gap-2 text-xs font-mono text-[var(--ink-muted)]">
          <span
            className={`w-2 h-2 rounded-full ${
              backendOnline === null
                ? "bg-gray-300"
                : backendOnline
                ? "bg-[var(--sage)]"
                : "bg-[var(--border-warm)]"
            }`}
          />
          {backendOnline === null
            ? "Checking backend…"
            : backendOnline
            ? "FastAPI backend online (ensemble mode)"
            : "FastAPI offline — using browser engine (LR model)"}
        </div>
      </div>
    </div>
  );
}
