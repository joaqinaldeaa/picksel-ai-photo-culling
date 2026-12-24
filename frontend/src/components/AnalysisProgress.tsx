"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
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
          timer = setTimeout(() => { if (active) onComplete(); }, 550);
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
  const isDone = progress?.status === "completed";

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="panel-dark rounded p-6">

        {/* Header row */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            {/* Status indicator */}
            <span
              className={`indicator ${isDone ? "" : "pulse-light"}`}
              data-on={isDone ? "teal" : "brass"}
            />
            <div>
              <h2 className="font-mono text-sm font-bold text-[var(--ivory)] uppercase tracking-widest">
                {isDone
                  ? "✓ Analysis Complete"
                  : "⟳ Analyzing Frames..."}
              </h2>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--brass)]">
                {progress
                  ? `${progress.processed} / ${progress.total} frames (${pct.toFixed(1)}%) · ${progress.modelVersion}`
                  : "Preparing local inference engine..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenReviewNow}
            className="btn-dark text-[11px] py-1.5 px-3"
          >
            Open Contact Sheet →
          </button>
        </div>

        {/* Progress bar — retro instrument style */}
        <div className="relative h-4 w-full overflow-hidden rounded-sm bg-[var(--charcoal)] border border-[var(--brass-deep)]/30">
          {/* tick marks */}
          {[0,10,20,30,40,50,60,70,80,90,100].map((tick) => (
            <div
              key={tick}
              className="absolute top-0 bottom-0 w-px opacity-20"
              style={{ left: `${tick}%`, background: "var(--brass)" }}
            />
          ))}
          {/* fill */}
          <div
            className="h-full transition-all duration-300 relative"
            style={{
              width: `${Math.min(100, pct)}%`,
              background: isDone
                ? "var(--olive)"
                : "linear-gradient(90deg, var(--teal-deep) 0%, var(--teal) 100%)",
            }}
          >
            {/* shimmer sweep */}
            {!isDone && (
              <div className="absolute inset-y-0 right-0 w-8 bg-gradient-to-r from-transparent to-white/15" />
            )}
          </div>
        </div>
        <div className="mt-1 flex justify-between font-mono text-[9px] text-[var(--brass-deep)] uppercase tracking-widest">
          <span>0%</span>
          <span className="text-[var(--brass)]">{pct.toFixed(0)}%</span>
          <span>100%</span>
        </div>

        {/* Error state */}
        {error && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded border border-[var(--rust)]/60 bg-[var(--rust)]/10 px-3.5 py-2.5 text-xs font-mono text-[var(--rust)]">
            <div className="flex items-center gap-2">
              <span className="indicator" data-on="rust" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--rust)] px-2 py-1 font-mono text-[10px] uppercase hover:bg-[var(--rust)] hover:text-white transition-colors"
            >
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          </div>
        )}

        {/* Thumbnail stream */}
        {progress && progress.recentThumbs.length > 0 && (
          <div className="mt-6">
            <div className="mb-2.5 stencil text-[var(--brass)] text-[9px]">
              Recent frames ({progress.recentThumbs.length})
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
              {progress.recentThumbs.map((t) => (
                <div
                  key={t.id}
                  className="overflow-hidden rounded-sm border border-[var(--brass-deep)]/30 bg-[var(--charcoal)]"
                >
                  <div className="aspect-[4/3] w-full bg-[var(--charcoal)]">
                    {t.thumbUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.thumbUrl}
                        alt={t.filename}
                        className="h-full w-full object-cover opacity-80"
                      />
                    )}
                  </div>
                  <div className="px-2 py-1">
                    <p className="truncate font-mono text-[9px] text-[var(--ivory-deep)] opacity-70">
                      {t.filename}
                    </p>
                    <p className={`truncate font-mono text-[9px] ${CATEGORY_TEXT_COLORS[t.primaryCategory] ?? "text-[var(--brass)]"}`}>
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
