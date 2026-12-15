"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  EyeOff,
  Layers,
  Sparkles,
  Star,
  User,
  X,
} from "lucide-react";
import {
  CATEGORY_TEXT_COLORS,
  COLOR_LABELS,
  GROUP_LABELS,
  type ColorLabel,
  type DecisionStatus,
  type EngineMode,
  type GroupKey,
  type PhotoCardItem,
} from "@/lib/types";
import { listClusterPhotos, patchDecision, swapClusterPick } from "@/lib/engine/unifiedClient";

interface SurveyModalProps {
  engineMode: EngineMode;
  sessionId: string;
  clusterId: string;
  onClose: () => void;
  onChanged: () => void;
}

/**
 * Aftershoot-style Survey Mode (Hotkey `N`):
 * Displays 2–16 similar frames from a duplicate/burst stack side-by-side with
 * Key-Face Zoom toggle, blink badges, sharpness scores, and single-key Swap AI Pick (`S`).
 */
export function SurveyModal({
  engineMode,
  sessionId,
  clusterId,
  onClose,
  onChanged,
}: SurveyModalProps) {
  const [photos, setPhotos] = useState<PhotoCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [focusedIdx, setFocusedIdx] = useState(0);
  const [faceZoom, setFaceZoom] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadCluster = async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await listClusterPhotos(engineMode, sessionId, clusterId);
      setPhotos(items);
      setFocusedIdx((prev) => Math.min(prev, Math.max(0, items.length - 1)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat grup burst.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCluster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineMode, sessionId, clusterId]);

  const focusedPhoto = photos[focusedIdx] ?? null;

  const handleDecide = async (
    photoId: string,
    patch: { status?: DecisionStatus; starRating?: number; colorLabel?: ColorLabel }
  ) => {
    if (saving) return;
    setSaving(true);
    try {
      await patchDecision(engineMode, photoId, patch);
      await loadCluster();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan keputusan.");
    } finally {
      setSaving(false);
    }
  };

  const handleSwapPick = async (photoId: string) => {
    if (saving) return;
    setSaving(true);
    try {
      await swapClusterPick(engineMode, sessionId, clusterId, photoId);
      await loadCluster();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menukar AI Pick.");
    } finally {
      setSaving(false);
    }
  };

  const handlersRef = useRef({ handleDecide, handleSwapPick, onClose, focusedPhoto, photos });
  handlersRef.current = { handleDecide, handleSwapPick, onClose, focusedPhoto, photos };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const { focusedPhoto: fp, photos: list } = handlersRef.current;
      const k = e.key.toLowerCase();
      if (e.key === "Escape" || k === "n") {
        e.preventDefault();
        handlersRef.current.onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusedIdx((i) => Math.min(list.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusedIdx((i) => Math.max(0, i - 1));
      } else if (k === "f") {
        e.preventDefault();
        setFaceZoom((v) => !v);
      } else if (fp && k === "s") {
        e.preventDefault();
        void handlersRef.current.handleSwapPick(fp.id);
      } else if (fp && (k === "k" || k === "p")) {
        e.preventDefault();
        void handlersRef.current.handleDecide(fp.id, { status: "keep" });
      } else if (fp && (k === "r" || k === "x")) {
        e.preventDefault();
        void handlersRef.current.handleDecide(fp.id, { status: "reject" });
      } else if (fp && ["1", "2", "3", "4", "5"].includes(e.key)) {
        e.preventDefault();
        void handlersRef.current.handleDecide(fp.id, { starRating: Number(e.key) });
      } else if (fp && e.key === "0") {
        e.preventDefault();
        void handlersRef.current.handleDecide(fp.id, { starRating: 0 });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const gridCols =
    photos.length <= 2
      ? "grid-cols-1 md:grid-cols-2"
      : photos.length <= 4
        ? "grid-cols-2"
        : photos.length <= 9
          ? "grid-cols-2 lg:grid-cols-3"
          : "grid-cols-2 lg:grid-cols-4";

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-darkroom-canvas/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-darkroom-border bg-darkroom-surface px-5 py-3">
        <div className="flex items-center gap-2.5">
          <Layers className="h-4 w-4 text-vermilion-500" />
          <div>
            <h3 className="text-sm font-medium text-darkroom-ink">
              Survey Mode — Grup Burst {clusterId} ({photos.length} foto)
            </h3>
            <p className="font-mono text-[10px] text-darkroom-muted">
              [←/→] Pilih · [S] Jadikan AI Pick · [F] Zoom Wajah · [K] Simpan · [R] Tolak · [1–5] Bintang · [Esc] Tutup
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFaceZoom((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-1.5 font-mono text-[11px] transition ${
              faceZoom
                ? "border-vermilion-500 bg-vermilion-500 text-white"
                : "border-darkroom-border bg-darkroom-elevated text-darkroom-ink hover:border-darkroom-muted"
            }`}
          >
            <User className="h-3.5 w-3.5" />
            {faceZoom ? "Zoom Wajah: AKTIF (F)" : "Zoom Wajah (F)"}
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

      {/* Body Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {error && (
          <div className="mb-3 rounded-[3px] border border-vermilion-500/50 bg-vermilion-500/10 px-3 py-2 text-xs text-vermilion-500">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex h-full items-center justify-center font-mono text-xs text-darkroom-muted">
            MEMUAT GRUP DUPLIKAT...
          </div>
        ) : (
          <div className={`grid gap-3 ${gridCols}`}>
            {photos.map((photo, idx) => {
              const isFocused = idx === focusedIdx;
              const face = photo.faces?.[0] ?? null;
              const cxPct = face ? Math.max(0, Math.min(100, (face.x + face.w / 2) * 100)) : 50;
              const cyPct = face ? Math.max(0, Math.min(100, (face.y + face.h / 2) * 100)) : 40;
              const zoomScale = face ? Math.max(2.0, Math.min(4.5, 0.7 / Math.max(face.w, face.h, 0.16))) : 1.9;
              const colorObj = COLOR_LABELS.find((c) => c.id === photo.decision.colorLabel);
              const stars = photo.decision.starRating ?? 0;

              return (
                <div
                  key={photo.id}
                  onClick={() => setFocusedIdx(idx)}
                  className={`flex flex-col overflow-hidden rounded-[3px] border bg-darkroom-surface transition ${
                    isFocused
                      ? "border-vermilion-500 ring-1 ring-vermilion-500/60"
                      : photo.isClusterPick
                        ? "border-sage-500/60"
                        : "border-darkroom-border"
                  }`}
                >
                  {/* Image Slot */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-darkroom-canvas">
                    {photo.thumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photo.thumbUrl}
                        alt={photo.filename}
                        style={
                          faceZoom
                            ? {
                                objectPosition: `${cxPct}% ${cyPct}%`,
                                transform: `scale(${zoomScale})`,
                                transformOrigin: `${cxPct}% ${cyPct}%`,
                              }
                            : undefined
                        }
                        className="h-full w-full object-cover transition-transform duration-150"
                      />
                    ) : null}

                    {/* Top badges */}
                    <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                      {photo.isClusterPick && (
                        <span className="inline-flex items-center gap-1 rounded-[2px] bg-sage-600 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                          <Sparkles className="h-2.5 w-2.5" /> AI PICK
                        </span>
                      )}
                      {photo.eyesClosed && (
                        <span className="inline-flex items-center gap-1 rounded-[2px] bg-vermilion-500 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                          <EyeOff className="h-2.5 w-2.5" /> MATA TERTUTUP
                        </span>
                      )}
                    </div>

                    {/* Score & Decision pill */}
                    <div className="absolute right-2 top-2 flex items-center gap-1">
                      {typeof photo.qualityScore === "number" && (
                        <span className="rounded-[2px] bg-darkroom-canvas/85 px-1.5 py-0.5 font-mono text-[9px] text-darkroom-ink">
                          Skor {photo.qualityScore.toFixed(0)}
                        </span>
                      )}
                      {photo.decision.status === "keep" && (
                        <span className="rounded-[2px] bg-sage-600 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                          SIMPAN
                        </span>
                      )}
                      {photo.decision.status === "reject" && (
                        <span className="rounded-[2px] bg-vermilion-500 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                          TOLAK
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex flex-col gap-2 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[11px] font-medium text-darkroom-ink">
                          {photo.filename}
                        </p>
                        <p className="truncate font-mono text-[9px] text-darkroom-muted">
                          <span className={CATEGORY_TEXT_COLORS[photo.effectiveCategory] ?? "text-darkroom-muted"}>
                            {GROUP_LABELS[photo.effectiveCategory as GroupKey] ?? photo.effectiveCategory}
                          </span>
                          {photo.exifSummary ? ` · ${photo.exifSummary}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {colorObj && (
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: colorObj.hex }}
                          />
                        )}
                        {stars > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#D9A14A]">
                            <Star className="h-2.5 w-2.5 fill-[#D9A14A]" /> {stars}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleSwapPick(photo.id);
                        }}
                        className={`rounded-[2px] border py-1 font-mono text-[10px] transition ${
                          photo.isClusterPick
                            ? "border-sage-500/60 bg-sage-600/20 text-sage-400"
                            : "border-darkroom-border bg-darkroom-elevated text-darkroom-ink hover:border-vermilion-500"
                        }`}
                      >
                        {photo.isClusterPick ? "Pick Aktif" : "Pilih (S)"}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDecide(photo.id, { status: "keep" });
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-[2px] border border-darkroom-border bg-darkroom-elevated py-1 font-mono text-[10px] text-sage-400 hover:border-sage-500"
                      >
                        <Check className="h-3 w-3" /> Simpan
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDecide(photo.id, { status: "reject" });
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-[2px] border border-darkroom-border bg-darkroom-elevated py-1 font-mono text-[10px] text-vermilion-500 hover:border-vermilion-500"
                      >
                        <X className="h-3 w-3" /> Tolak
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
