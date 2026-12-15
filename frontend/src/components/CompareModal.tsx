"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Check, X, ZoomIn, ZoomOut } from "lucide-react";
import {
  GROUP_LABELS,
  type DecisionStatus,
  type EngineMode,
  type GroupKey,
  type PhotoDetail,
} from "@/lib/types";
import { getPhotoDetail, patchDecision } from "@/lib/engine/unifiedClient";
import { ZoomableImage, type ZoomPanState } from "./ZoomableImage";

interface CompareModalProps {
  engineMode: EngineMode;
  photoIds: [string, string];
  onClose: () => void;
  onDecisionChanged: (updated: PhotoDetail) => void;
}

export function CompareModal({
  engineMode,
  photoIds,
  onClose,
  onDecisionChanged,
}: CompareModalProps) {
  const [pair, setPair] = useState<[PhotoDetail | null, PhotoDetail | null]>([null, null]);
  const [swapped, setSwapped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncedZoom, setSyncedZoom] = useState<ZoomPanState>({ zoom: 1, panX: 0, panY: 0 });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPair([null, null]);
    setSwapped(false);
    setSyncedZoom({ zoom: 1, panX: 0, panY: 0 });

    Promise.all([getPhotoDetail(engineMode, photoIds[0]), getPhotoDetail(engineMode, photoIds[1])])
      .then(([a, b]) => {
        if (active) {
          setPair([a, b]);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Gagal memuat pasangan foto.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [engineMode, photoIds[0], photoIds[1]]);

  const ordered: [PhotoDetail | null, PhotoDetail | null] = swapped
    ? [pair[1], pair[0]]
    : [pair[0], pair[1]];

  const decide = async (slot: 0 | 1, status: DecisionStatus) => {
    const target = ordered[slot];
    if (!target || saving) return;
    setSaving(true);
    try {
      const updated = await patchDecision(engineMode, target.id, { status });
      setPair((prev) => [
        prev[0]?.id === updated.id ? updated : prev[0],
        prev[1]?.id === updated.id ? updated : prev[1],
      ]);
      onDecisionChanged(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan keputusan.");
    } finally {
      setSaving(false);
    }
  };

  const refState = useRef({ decide, onClose });
  refState.current = { decide, onClose };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "Escape") {
        e.preventDefault();
        refState.current.onClose();
      } else if (e.key === "1") {
        e.preventDefault();
        void refState.current.decide(0, "keep");
      } else if (e.key === "2") {
        e.preventDefault();
        void refState.current.decide(1, "keep");
      } else if (e.key === " ") {
        e.preventDefault();
        setSyncedZoom((z) =>
          z.zoom > 1.05 ? { zoom: 1, panX: 0, panY: 0 } : { zoom: 2.25, panX: 0, panY: 0 }
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lapA = ordered[0]?.features?.laplacian_var_subject ?? 0;
  const lapB = ordered[1]?.features?.laplacian_var_subject ?? 0;
  const sharperSlot: 0 | 1 | null =
    lapA > 0 && lapB > 0 && Math.abs(lapA - lapB) > 5 ? (lapA > lapB ? 0 : 1) : null;
  const deltaPct =
    lapA > 0 && lapB > 0
      ? Math.round((Math.abs(lapA - lapB) / Math.max(1, Math.min(lapA, lapB))) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-darkroom-canvas/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-darkroom-border bg-darkroom-surface px-5 py-3">
        <div>
          <h3 className="text-sm font-medium text-darkroom-ink">
            Mode Bandingkan A / B — Sinkron Pan & Zoom 1:1
          </h3>
          <p className="font-mono text-[10px] text-darkroom-muted">
            [1] Simpan Kiri · [2] Simpan Kanan · [Space / Klik Mata] Sync Zoom 1:1 · [Esc] Tutup
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setSyncedZoom((z) =>
                z.zoom > 1.05 ? { zoom: 1, panX: 0, panY: 0 } : { zoom: 2.25, panX: 0, panY: 0 }
              )
            }
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-darkroom-border bg-darkroom-elevated px-2.5 py-1.5 font-mono text-[11px] text-darkroom-ink hover:border-vermilion-500"
          >
            {syncedZoom.zoom > 1.05 ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
            {syncedZoom.zoom > 1.05
              ? `Reset Zoom (${Math.round(syncedZoom.zoom * 100)}%)`
              : "Sync Zoom 1:1"}
          </button>
          <button
            type="button"
            onClick={() => setSwapped((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-darkroom-border bg-darkroom-elevated px-2.5 py-1.5 font-mono text-[11px] text-darkroom-ink hover:border-darkroom-muted"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Tukar Posisi
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-[3px] border border-darkroom-border px-2.5 py-1.5 font-mono text-[11px] text-darkroom-muted hover:text-darkroom-ink"
          >
            <X className="h-3.5 w-3.5" /> Tutup
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 md:grid-cols-2">
        {error ? (
          <div className="col-span-full flex items-center justify-center text-xs text-vermilion-500">
            {error}
          </div>
        ) : loading ? (
          <div className="col-span-full flex items-center justify-center font-mono text-xs text-darkroom-muted">
            MEMUAT FOTO RESOLUSI PENUH...
          </div>
        ) : (
          ([0, 1] as const).map((slot) => {
            const p = ordered[slot];
            if (!p) return null;
            const isSharper = sharperSlot === slot;
            return (
              <div
                key={p.id}
                className={`flex min-h-0 flex-col overflow-hidden rounded-[3px] border bg-darkroom-surface ${
                  isSharper ? "border-sage-500/80" : "border-darkroom-border"
                }`}
              >
                <div className="flex items-center justify-between border-b border-darkroom-border px-3.5 py-2">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-medium text-darkroom-ink">
                      {slot === 0 ? "A" : "B"} · {p.filename}
                    </span>
                    <span className="ml-2 font-mono text-[10px] text-darkroom-muted">
                      {GROUP_LABELS[p.effectiveCategory as GroupKey] ?? p.effectiveCategory}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isSharper && deltaPct > 0 && (
                      <span className="rounded-[2px] bg-sage-600/20 px-1.5 py-0.5 font-mono text-[10px] text-sage-400">
                        +{deltaPct}% Lebih Tajam
                      </span>
                    )}
                    {p.eyesClosed && (
                      <span className="rounded-[2px] bg-vermilion-500/20 px-1.5 py-0.5 font-mono text-[10px] text-vermilion-500">
                        Mata Tertutup
                      </span>
                    )}
                  </div>
                </div>

                {/* Synchronized Zoom & Pan Canvas */}
                <div className="min-h-0 flex-1">
                  <ZoomableImage
                    src={p.originalUrl}
                    alt={p.filename}
                    state={syncedZoom}
                    onChange={setSyncedZoom}
                  />
                </div>

                {/* Metrics & Actions */}
                <div className="border-t border-darkroom-border bg-darkroom-surface p-3">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-darkroom-muted">
                    <span>
                      Laplacian {(p.features?.laplacian_var_subject ?? 0).toFixed(1)} · Tenengrad{" "}
                      {(p.features?.tenengrad_subject ?? 0).toFixed(0)}
                    </span>
                    <span>{p.exifSummary || `${p.width}×${p.height}`}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void decide(slot, "keep")}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-[3px] border py-2 text-xs font-medium transition ${
                        p.decision.status === "keep"
                          ? "border-sage-500 bg-sage-600 text-white"
                          : "border-darkroom-border bg-darkroom-elevated text-darkroom-ink hover:border-sage-500"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      [{slot + 1}] Simpan Foto {slot === 0 ? "Kiri" : "Kanan"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void decide(slot, "reject")}
                      className={`flex items-center justify-center gap-1 rounded-[3px] border px-3.5 py-2 text-xs font-medium transition ${
                        p.decision.status === "reject"
                          ? "border-vermilion-500 bg-vermilion-500 text-white"
                          : "border-darkroom-border bg-darkroom-elevated text-darkroom-muted hover:border-vermilion-500 hover:text-darkroom-ink"
                      }`}
                    >
                      <X className="h-3.5 w-3.5" /> Tolak
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
