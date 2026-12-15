"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import type {
  ColorLabel,
  DecisionStatus,
  EngineMode,
  GroupKey,
  PhotoCardItem,
  PhotoDetail,
} from "@/lib/types";
import { getPhotoDetail, patchDecision } from "@/lib/engine/unifiedClient";
import { PhotoInspectorPanel } from "./PhotoInspectorPanel";
import { ZoomableImage, type ZoomPanState } from "./ZoomableImage";

interface PhotoDetailModalProps {
  engineMode: EngineMode;
  photoId: string;
  filmstripItems: PhotoCardItem[];
  onClose: () => void;
  onSelectPhoto: (photoId: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  onDecisionChanged: (updated: PhotoDetail) => void;
  onOpenSurvey?: (clusterId: string) => void;
}

export function PhotoDetailModal({
  engineMode,
  photoId,
  filmstripItems,
  onClose,
  onSelectPhoto,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  onDecisionChanged,
  onOpenSurvey,
}: PhotoDetailModalProps) {
  const [detail, setDetail] = useState<PhotoDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [zoomState, setZoomState] = useState<ZoomPanState>({ zoom: 1, panX: 0, panY: 0 });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setDetail(null);
    setZoomState({ zoom: 1, panX: 0, panY: 0 });

    getPhotoDetail(engineMode, photoId)
      .then((res) => {
        if (active) {
          setDetail(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Gagal memuat detail foto.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [engineMode, photoId]);

  const handleDecide = async (patch: {
    status?: DecisionStatus;
    overriddenCategory?: Exclude<GroupKey, "all"> | null;
    clearOverride?: boolean;
    starRating?: number;
    colorLabel?: ColorLabel;
  }) => {
    if (!detail || saving) return;
    setSaving(true);
    try {
      const updated = await patchDecision(engineMode, detail.id, patch);
      setDetail(updated);
      onDecisionChanged(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan keputusan.");
    } finally {
      setSaving(false);
    }
  };

  const stateRef = useRef({ handleDecide, onClose, onPrev, onNext, hasPrev, hasNext, detail, onOpenSurvey });
  stateRef.current = { handleDecide, onClose, onPrev, onNext, hasPrev, hasNext, detail, onOpenSurvey };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const cur = stateRef.current;
      const k = e.key.toLowerCase();
      if (e.key === "Escape") {
        e.preventDefault();
        cur.onClose();
      } else if (e.key === "ArrowLeft" && cur.hasPrev && cur.onPrev) {
        e.preventDefault();
        cur.onPrev();
      } else if (e.key === "ArrowRight" && cur.hasNext && cur.onNext) {
        e.preventDefault();
        cur.onNext();
      } else if (e.key === " ") {
        e.preventDefault();
        setZoomState((z) => (z.zoom > 1.05 ? { zoom: 1, panX: 0, panY: 0 } : { zoom: 2.25, panX: 0, panY: 0 }));
      } else if (k === "k" || k === "p") {
        e.preventDefault();
        void cur.handleDecide({ status: "keep" });
      } else if (k === "r" || k === "x") {
        e.preventDefault();
        void cur.handleDecide({ status: "reject" });
      } else if (k === "u") {
        e.preventDefault();
        void cur.handleDecide({ status: "undecided" });
      } else if (["1", "2", "3", "4", "5"].includes(e.key)) {
        e.preventDefault();
        void cur.handleDecide({ starRating: Number(e.key) });
      } else if (e.key === "0") {
        e.preventDefault();
        void cur.handleDecide({ starRating: 0 });
      } else if (k === "n" && cur.detail?.clusterId && cur.onOpenSurvey) {
        e.preventDefault();
        cur.onOpenSurvey(cur.detail.clusterId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-darkroom-canvas/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Loupe Bar */}
      <div className="flex items-center justify-between border-b border-darkroom-border bg-darkroom-surface px-5 py-2.5">
        <div className="min-w-0">
          <h3 className="truncate font-mono text-xs font-medium text-darkroom-ink">
            {detail?.filename ?? "Memuat foto..."}
          </h3>
          {detail && (
            <p className="font-mono text-[10px] text-darkroom-muted">
              {detail.width}×{detail.height} · {(detail.fileSize / 1_048_576).toFixed(2)} MB
              {detail.exifSummary ? ` · ${detail.exifSummary}` : ""}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setZoomState((z) =>
                z.zoom > 1.05 ? { zoom: 1, panX: 0, panY: 0 } : { zoom: 2.25, panX: 0, panY: 0 }
              )
            }
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-darkroom-border bg-darkroom-elevated px-2.5 py-1.5 font-mono text-[11px] text-darkroom-ink hover:border-darkroom-muted"
          >
            {zoomState.zoom > 1.05 ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
            {zoomState.zoom > 1.05 ? `Fit (${Math.round(zoomState.zoom * 100)}%)` : "Zoom 1:1 (Space)"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-[3px] border border-darkroom-border px-2.5 py-1.5 font-mono text-[11px] text-darkroom-muted hover:text-darkroom-ink"
          >
            <X className="h-3.5 w-3.5" /> Esc
          </button>
        </div>
      </div>

      {/* Main Split: Zoomable Canvas + Shared Inspector */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_340px]">
        <div className="relative flex min-h-0 flex-col bg-[#0E0D0C]">
          {/* Fixed Nav Buttons (outside zoom transform so they never scroll away) */}
          {hasPrev && onPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Foto sebelumnya"
              className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full border border-darkroom-border bg-darkroom-surface/85 p-2 text-darkroom-ink hover:border-vermilion-500"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          {hasNext && onNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Foto berikutnya"
              className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full border border-darkroom-border bg-darkroom-surface/85 p-2 text-darkroom-ink hover:border-vermilion-500"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}

          <div className="min-h-0 flex-1">
            {loading ? (
              <div className="flex h-full items-center justify-center font-mono text-xs text-darkroom-muted">
                MEMUAT RESOLUSI PENUH...
              </div>
            ) : error ? (
              <div className="flex h-full items-center justify-center px-6 text-center text-xs text-vermilion-500">
                {error}
              </div>
            ) : detail?.originalUrl ? (
              <ZoomableImage
                src={detail.originalUrl}
                alt={detail.filename}
                state={zoomState}
                onChange={setZoomState}
              />
            ) : null}
          </div>

          {/* Bottom Loupe Filmstrip */}
          {filmstripItems.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto border-t border-darkroom-border bg-darkroom-surface px-3 py-2">
              {filmstripItems.map((item) => {
                const active = item.id === photoId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPhoto(item.id)}
                    className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-[2px] border transition ${
                      active
                        ? "border-vermilion-500 ring-1 ring-vermilion-500"
                        : item.decision.status === "keep"
                          ? "border-sage-500/70 opacity-85 hover:opacity-100"
                          : item.decision.status === "reject"
                            ? "border-vermilion-500/40 opacity-45 hover:opacity-80"
                            : "border-darkroom-border opacity-75 hover:opacity-100"
                    }`}
                  >
                    {item.thumbUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.thumbUrl} alt={item.filename} className="h-full w-full object-cover" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Shared Right Inspector */}
        <aside className="overflow-y-auto border-l border-darkroom-border bg-darkroom-surface p-4">
          {detail ? (
            <PhotoInspectorPanel
              detail={detail}
              saving={saving}
              onDecide={handleDecide}
              onOpenSurvey={onOpenSurvey}
            />
          ) : (
            <div className="font-mono text-xs text-darkroom-muted">Menunggu data foto...</div>
          )}
        </aside>
      </div>
    </div>
  );
}
