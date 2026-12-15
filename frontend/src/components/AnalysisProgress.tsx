"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import {
  CATEGORY_TEXT_COLORS,
  GROUP_LABELS,
  type EngineMode,
  type GroupKey,
  type ProgressResponse,
} from "@/lib/types";
import { getProgress } from "@/lib/engine/unifiedClient";

interface AnalysisProgressProps {
  engineMode: EngineMode;
  sessionId: string;
  onComplete: () => void;
  onOpenReviewNow: () => void;
}

export function AnalysisProgress({
  engineMode,
  sessionId,
  onComplete,
  onOpenReviewNow,
}: AnalysisProgressProps) {
  const [progress, setProgress] = useState<ProgressResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let consecutiveErrors = 0;

    setProgress(null);
    setError(null);

    const poll = async () => {
      try {
        const res = await getProgress(engineMode, sessionId);
        if (!active) return;
        consecutiveErrors = 0;
        setError(null);
        setProgress(res);
        if (res.status === "completed") {
          timer = setTimeout(() => {
            if (active) onComplete();
          }, 550);
          return;
        }
        if (res.status === "failed") {
          setError(res.errorMessage || "Analisis sesi gagal.");
          return;
        }
        timer = setTimeout(poll, 450);
      } catch (err) {
        if (!active) return;
        consecutiveErrors++;
        if (consecutiveErrors <= 3) {
          timer = setTimeout(poll, 1000 * consecutiveErrors);
        } else {
          setError(err instanceof Error ? err.message : "Gagal membaca progres analisis.");
        }
      }
    };

    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [engineMode, sessionId, onComplete, retryNonce]);

  const pct = progress?.percent ?? 0;

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 text-darkroom-ink">
      <div className="rounded-[3px] border border-darkroom-border bg-darkroom-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {progress?.status === "completed" ? (
              <CheckCircle2 className="h-5 w-5 text-sage-400" />
            ) : (
              <Loader2 className="h-5 w-5 animate-spin text-vermilion-500" />
            )}
            <div>
              <h2 className="text-base font-medium">
                {progress?.status === "completed"
                  ? "Analisis AI & Pengelompokan Burst Selesai"
                  : "Menganalisis Ketajaman 1:1, Wajah/Kedip, & Grup Burst..."}
              </h2>
              <p className="mt-0.5 font-mono text-[11px] text-darkroom-muted">
                {progress
                  ? `${progress.processed} / ${progress.total} foto (${pct.toFixed(1)}%) · Model: ${progress.modelVersion}`
                  : "Menyiapkan mesin lokal..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenReviewNow}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-darkroom-border bg-darkroom-elevated px-3.5 py-2 text-xs font-medium text-darkroom-ink hover:border-vermilion-500"
          >
            Buka Contact Sheet <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-darkroom-elevated">
          <div
            className="h-full bg-vermilion-500 transition-all duration-300"
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>

        {error && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-[3px] border border-vermilion-500/60 bg-vermilion-500/10 px-3.5 py-2.5 text-xs text-vermilion-500">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-vermilion-500 px-2 py-1 font-mono text-[10px] hover:bg-vermilion-500 hover:text-white"
            >
              <RefreshCw className="h-3 w-3" /> Coba Lagi
            </button>
          </div>
        )}

        {/* Live Analyzed Thumbnails Feed */}
        {progress && progress.recentThumbs.length > 0 && (
          <div className="mt-6">
            <div className="mb-2.5 font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
              Stream Thumbnail Terbaru ({progress.recentThumbs.length})
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
              {progress.recentThumbs.map((t) => (
                <div
                  key={t.id}
                  className="overflow-hidden rounded-[2px] border border-darkroom-border bg-darkroom-canvas"
                >
                  <div className="aspect-[4/3] w-full bg-darkroom-elevated">
                    {t.thumbUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={t.thumbUrl} alt={t.filename} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="px-2 py-1">
                    <p className="truncate font-mono text-[9px] text-darkroom-ink">{t.filename}</p>
                    <p
                      className={`truncate font-mono text-[9px] ${
                        CATEGORY_TEXT_COLORS[t.primaryCategory] ?? "text-darkroom-muted"
                      }`}
                    >
                      {GROUP_LABELS[t.primaryCategory as GroupKey] ?? t.primaryCategory}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
