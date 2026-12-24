"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const PickselBot = dynamic(() => import("@/components/PickselBot"), {
  ssr: false,
  loading: () => <div className="w-48 h-48" />,
});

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

        {/* Mascot */}
        <div className="flex justify-center mb-4">
          <PickselBot size={180} state="idle" />
        </div>

        {/* Lab designation */}
        <p className="stencil text-[var(--rust)] opacity-70 mb-3">
          PICKSEL PHOTOGRAPHY LAB
        </p>

        <h1 className="font-display text-5xl text-[var(--charcoal)] mb-5 leading-tight">
          Start a culling session.
        </h1>
        <p className="text-[var(--ink-muted)] mb-8 leading-relaxed">
          Drop your photos into the workspace. Picksel runs every technical quality
          check before you begin reviewing — entirely on your machine.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/workspace" className="btn-primary">
            Open Workspace
          </Link>
          <Link href="/app/dashboard" className="btn-ghost">
            Session Log
          </Link>
        </div>

        {/* Backend status panel */}
        <div className="mt-10 panel-lab inline-flex items-center gap-3 px-4 py-3 text-xs font-mono">
          <span
            className="indicator"
            data-on={
              backendOnline === null ? "off" :
              backendOnline ? "teal" : "brass"
            }
          />
          <span className="text-[var(--walnut)]">
            {backendOnline === null
              ? "Checking backend..."
              : backendOnline
              ? "FastAPI backend online — ensemble mode"
              : "FastAPI offline — browser engine (LR model)"}
          </span>
        </div>

        {/* Nav links */}
        <div className="mt-8 flex justify-center gap-6">
          {[
            { label: "Dashboard",  href: "/app/dashboard" },
            { label: "Settings",   href: "/app/settings" },
            { label: "New Session",href: "/workspace" },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="font-mono text-[11px] uppercase tracking-widest text-[var(--ink-muted)] hover:text-[var(--walnut)] transition-colors"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
