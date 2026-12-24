"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

const DEFAULT_THRESHOLDS = {
  blur:         0.52,
  off_center:   0.46,
  poor_quality: 0.50,
  overexposed:  0.54,
  underexposed: 0.52,
};

export default function SettingsPage() {
  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);
  const [saved, setSaved]           = useState(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  useEffect(() => {
    // Load from localStorage (workspace stores thresholds there)
    try {
      const stored = localStorage.getItem("picksel_thresholds");
      if (stored) setThresholds(JSON.parse(stored));
    } catch {}
    // Check backend
    fetch("http://localhost:8000/health", { signal: AbortSignal.timeout(2000) })
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));
  }, []);

  const handleSave = () => {
    localStorage.setItem("picksel_thresholds", JSON.stringify(thresholds));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    setThresholds(DEFAULT_THRESHOLDS);
    localStorage.removeItem("picksel_thresholds");
  };

  const labels = Object.keys(DEFAULT_THRESHOLDS) as (keyof typeof DEFAULT_THRESHOLDS)[];

  return (
    <div className="min-h-[calc(100vh-56px)] bg-[var(--ivory)]">
      <div className="max-w-2xl mx-auto px-5 py-16">
        <h1 className="font-display text-4xl text-[var(--charcoal)] mb-2">Settings</h1>
        <p className="text-sm text-[var(--ink-muted)] mb-10">
          Threshold and engine configuration. Changes apply to new analysis runs in the workspace.
        </p>

        {/* Engine status */}
        <div className="bg-white border border-[var(--border-warm)] rounded-sm p-6 mb-8">
          <h2 className="text-sm font-semibold text-[var(--charcoal)] mb-4">Analysis engine</h2>
          <div className="flex items-center gap-3">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                backendOnline === null
                  ? "bg-gray-300"
                  : backendOnline
                  ? "bg-green-400"
                  : "bg-[var(--border-warm)]"
              }`}
            />
            <div>
              <span className="text-sm text-[var(--charcoal)]">
                {backendOnline === null ? "Checking…" : backendOnline ? "FastAPI backend (full ensemble)" : "Browser engine (Logistic Regression)"}
              </span>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                {backendOnline
                  ? "EnsembleMultiLabel · 4-model soft vote · LR + RF + GBM + SVM RBF"
                  : "JSON-weight LR model runs in-browser · FastAPI not running on localhost:8000"}
              </p>
            </div>
          </div>
          {!backendOnline && backendOnline !== null && (
            <div className="mt-4 bg-[var(--ivory)] rounded-sm p-3">
              <code className="text-xs font-mono text-[var(--charcoal)]">
                cd backend && uvicorn app.main:app --reload
              </code>
            </div>
          )}
        </div>

        {/* Thresholds */}
        <div className="bg-white border border-[var(--border-warm)] rounded-sm p-6 mb-6">
          <h2 className="text-sm font-semibold text-[var(--charcoal)] mb-1">Defect thresholds</h2>
          <p className="text-xs text-[var(--ink-muted)] mb-6">
            Probability threshold (0–1) for each label. Lower = more sensitive (more flagged).
            Higher = more precise (fewer flagged).
          </p>
          <div className="space-y-5">
            {labels.map((label) => (
              <div key={label}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-[var(--charcoal)] capitalize">
                    {label.replace("_", " ")}
                  </span>
                  <span className="text-xs font-mono text-[var(--ink-muted)]">
                    {thresholds[label].toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.9}
                  step={0.01}
                  value={thresholds[label]}
                  onChange={(e) =>
                    setThresholds((prev) => ({ ...prev, [label]: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3 justify-between">
          <button onClick={handleReset} className="btn-ghost text-sm py-1.5">
            Reset to defaults
          </button>
          <button
            onClick={handleSave}
            className={`btn-primary text-sm py-1.5 ${saved ? "opacity-80" : ""}`}
          >
            {saved ? "Saved" : "Save settings"}
          </button>
        </div>

        <p className="mt-6 text-xs text-[var(--ink-muted)] opacity-60 font-mono">
          Thresholds are stored in localStorage and read by the workspace on page load.
        </p>
      </div>
    </div>
  );
}
