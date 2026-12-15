"use client";

import { useEffect, useRef, useState } from "react";
import { Cpu, RefreshCw, RotateCcw, Server, Sliders, X } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import {
  applyStrictnessOffset,
  DEFECT_CATEGORIES,
  DEFAULT_SESSION_SETTINGS,
  GROUP_LABELS,
  SHOOT_PRESETS,
  type CompositionMode,
  type CullingMode,
  type EngineMode,
  type SessionRecord,
  type SessionSettings,
  type ShootPreset,
  type StrictnessLevel,
} from "@/lib/types";
import { applySettingsAndReanalyze } from "@/lib/engine/unifiedClient";

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  engineMode: EngineMode;
  onEngineModeChange: (mode: EngineMode) => void;
  fastapiOnline: boolean;
  session: SessionRecord | null;
  onApplied: (updatedSession: SessionRecord) => void;
}

export function SettingsDrawer({
  open,
  onClose,
  engineMode,
  onEngineModeChange,
  fastapiOnline,
  session,
  onApplied,
}: SettingsDrawerProps) {
  const [draft, setDraft] = useState<SessionSettings>(DEFAULT_SESSION_SETTINGS);
  const [applying, setApplying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const prevOpenRef = useRef(false);
  const prevSessionIdRef = useRef<string | null>(null);

  // Sync draft ONLY when drawer opens or session ID actually changes (Fixes Audit Bug #10!)
  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    const sessionChanged = (session?.id ?? null) !== prevSessionIdRef.current;
    prevOpenRef.current = open;
    prevSessionIdRef.current = session?.id ?? null;

    if (justOpened || (open && sessionChanged)) {
      if (session?.settings) {
        setDraft({
          ...DEFAULT_SESSION_SETTINGS,
          ...session.settings,
          thresholds: { ...DEFAULT_SESSION_SETTINGS.thresholds, ...session.settings.thresholds },
        });
      } else {
        setDraft({ ...DEFAULT_SESSION_SETTINGS, thresholds: { ...DEFAULT_SESSION_SETTINGS.thresholds } });
      }
      setFeedback(null);
    }
  }, [open, session]);

  // Escape key closes drawer cleanly
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const applyPreset = (presetId: Exclude<ShootPreset, "custom">) => {
    const p = SHOOT_PRESETS[presetId];
    const strictness = draft.strictness ?? "balanced";
    setDraft((prev) => ({
      ...prev,
      shootPreset: presetId,
      compositionMode: p.compositionMode,
      duplicateThreshold: p.duplicateThreshold,
      thresholds: applyStrictnessOffset(p.thresholds, strictness),
    }));
  };

  const applyStrictness = (strictness: StrictnessLevel) => {
    const presetKey = draft.shootPreset && draft.shootPreset !== "custom" ? draft.shootPreset : null;
    const base = presetKey ? SHOOT_PRESETS[presetKey].thresholds : DEFAULT_SESSION_SETTINGS.thresholds;
    setDraft((prev) => ({
      ...prev,
      strictness,
      thresholds: applyStrictnessOffset(base, strictness),
    }));
  };

  const handleApply = async () => {
    if (!session) return;
    setApplying(true);
    setFeedback(null);
    try {
      const res = await applySettingsAndReanalyze(engineMode, session.id, draft);
      onApplied(res.session);
      setFeedback({
        type: "success",
        text: `Berhasil menganalisis ulang & mengelompokkan burst ${res.reanalyzedCount} foto secara instan.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menerapkan pengaturan.",
      });
    } finally {
      setApplying(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-darkroom-border bg-darkroom-surface text-darkroom-ink shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-darkroom-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-vermilion-500" />
            <h3 className="text-sm font-medium">Pengaturan AI, Preset & Mesin</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[3px] border border-darkroom-border p-1 text-darkroom-muted hover:text-darkroom-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-4">
          {/* Shoot Preset */}
          <section className="space-y-2">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
              Preset Jenis Pemotretan (Ala Aftershoot)
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(SHOOT_PRESETS) as Array<Exclude<ShootPreset, "custom">>).map((key) => {
                const preset = SHOOT_PRESETS[key];
                const active = draft.shootPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPreset(key)}
                    className={`rounded-[3px] border px-2.5 py-2 text-left text-xs transition ${
                      active
                        ? "border-vermilion-500 bg-vermilion-500/15 text-darkroom-ink"
                        : "border-darkroom-border bg-darkroom-canvas text-darkroom-muted hover:text-darkroom-ink"
                    }`}
                  >
                    <div className="font-medium">{preset.label}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Culling Mode & Strictness */}
          <section className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="block font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
                Mode Culling
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-[3px] border border-darkroom-border bg-darkroom-canvas p-1">
                {(
                  [
                    ["automated", "AI Auto"],
                    ["assisted", "Bantu"],
                  ] as Array<[CullingMode, string]>
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, cullingMode: m }))}
                    className={`rounded-[2px] py-1 font-mono text-[10px] transition ${
                      (draft.cullingMode ?? "automated") === m
                        ? "bg-darkroom-elevated text-darkroom-ink"
                        : "text-darkroom-muted hover:text-darkroom-ink"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="block font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
                Keketatan AI
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-[3px] border border-darkroom-border bg-darkroom-canvas p-1">
                {(
                  [
                    ["lenient", "Longgar"],
                    ["balanced", "Normal"],
                    ["strict", "Ketat"],
                  ] as Array<[StrictnessLevel, string]>
                ).map(([lvl, lbl]) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => applyStrictness(lvl)}
                    className={`rounded-[2px] py-1 font-mono text-[9px] transition ${
                      (draft.strictness ?? "balanced") === lvl
                        ? "bg-darkroom-elevated text-darkroom-ink"
                        : "text-darkroom-muted hover:text-darkroom-ink"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Composition Mode */}
          <section className="space-y-2">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
              Mode Komposisi
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["center", "Center"],
                  ["thirds", "Rule of 1/3"],
                  ["free", "Bebas"],
                ] as Array<[CompositionMode, string]>
              ).map(([modeKey, label]) => (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, compositionMode: modeKey }))}
                  className={`rounded-[3px] border py-1.5 font-mono text-[11px] transition ${
                    draft.compositionMode === modeKey
                      ? "border-vermilion-500 bg-vermilion-500/15 text-darkroom-ink"
                      : "border-darkroom-border bg-darkroom-canvas text-darkroom-muted hover:text-darkroom-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* Burst Duplicate Grouping Sensitivity */}
          <section className="space-y-1.5">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="text-darkroom-muted">Sensitivitas Grup Burst (Hamming dHash)</span>
              <span className="text-darkroom-ink">{draft.duplicateThreshold ?? 10} bit</span>
            </div>
            <input
              type="range"
              min={4}
              max={18}
              step={1}
              value={draft.duplicateThreshold ?? 10}
              onChange={(e) =>
                setDraft((d) => ({ ...d, duplicateThreshold: Number(e.target.value) }))
              }
              className="w-full accent-vermilion-500"
            />
          </section>

          {/* Per-Category Threshold Sliders */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
                Ambang Batas Probabilitas (5 Kategori)
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...DEFAULT_SESSION_SETTINGS,
                    thresholds: { ...DEFAULT_SESSION_SETTINGS.thresholds },
                  })
                }
                className="inline-flex items-center gap-1 font-mono text-[10px] text-darkroom-muted hover:text-darkroom-ink"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
            {DEFECT_CATEGORIES.map((cat) => (
              <div key={cat} className="space-y-1">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-darkroom-muted">{GROUP_LABELS[cat]}</span>
                  <span className="text-darkroom-ink">
                    {Math.round(draft.thresholds[cat] * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  value={draft.thresholds[cat]}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      shootPreset: "custom",
                      thresholds: { ...d.thresholds, [cat]: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-vermilion-500"
                />
              </div>
            ))}
          </section>

          {/* Dual Engine Selector */}
          <section className="space-y-2 border-t border-darkroom-border pt-4">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
              Mesin Analisis Lokal
            </span>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => onEngineModeChange("browser")}
                className={`flex items-start gap-2.5 rounded-[3px] border p-3 text-left transition ${
                  engineMode === "browser"
                    ? "border-vermilion-500 bg-vermilion-500/10"
                    : "border-darkroom-border bg-darkroom-canvas hover:border-darkroom-muted"
                }`}
              >
                <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-vermilion-500" />
                <div>
                  <div className="text-xs font-medium text-darkroom-ink">
                    Browser Local ML + MediaPipe (Default Vercel)
                  </div>
                  <p className="mt-0.5 text-[11px] text-darkroom-muted">
                    100% di browser: KonIQ-10k trained model + MediaPipe Face/Blink + RAW preview + XMP.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onEngineModeChange("fastapi")}
                className={`flex items-start gap-2.5 rounded-[3px] border p-3 text-left transition ${
                  engineMode === "fastapi"
                    ? "border-vermilion-500 bg-vermilion-500/10"
                    : "border-darkroom-border bg-darkroom-canvas hover:border-darkroom-muted"
                }`}
              >
                <Server className="mt-0.5 h-4 w-4 shrink-0 text-sage-400" />
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-darkroom-ink">
                    <span>Python FastAPI Lokal ({API_BASE_URL})</span>
                    <span
                      className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] ${
                        fastapiOnline
                          ? "bg-sage-600/20 text-sage-400"
                          : "bg-darkroom-elevated text-darkroom-muted"
                      }`}
                    >
                      {fastapiOnline ? "ONLINE" : "OFFLINE"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-darkroom-muted">
                    Multiprocessing Random Forest / SVM / HistGB + dukungan penuh HEIC & RAW.
                  </p>
                </div>
              </button>
            </div>
          </section>

          {!session && (
            <p className="rounded-[3px] border border-darkroom-border bg-darkroom-canvas p-2.5 text-[11px] text-darkroom-muted">
              Buka atau buat sesi foto terlebih dahulu untuk menjalankan analisis ulang.
            </p>
          )}

          {feedback && (
            <div
              className={`rounded-[3px] border px-3 py-2 text-xs ${
                feedback.type === "error"
                  ? "border-vermilion-500/60 bg-vermilion-500/10 text-vermilion-500"
                  : "border-sage-500/60 bg-sage-600/15 text-sage-400"
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="border-t border-darkroom-border p-4">
          <button
            type="button"
            disabled={!session || applying}
            onClick={() => void handleApply()}
            className="flex w-full items-center justify-center gap-2 rounded-[3px] bg-vermilion-500 py-2.5 text-xs font-medium text-white transition hover:bg-vermilion-600 disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${applying ? "animate-spin" : ""}`} />
            {applying ? "Menganalisis ulang..." : "Terapkan & Analisis Ulang Instan"}
          </button>
        </div>
      </aside>
    </div>
  );
}
