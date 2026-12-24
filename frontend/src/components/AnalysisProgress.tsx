"use client";

import { useEffect, useRef, useState } from "react";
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

/** Oscilloscope-style animated canvas */
function OsciCanvas({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const tRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    const draw = () => {
      tRef.current += active ? 0.022 : 0.006;
      const t = tRef.current;

      ctx.clearRect(0, 0, W, H);

      // CRT scanlines
      for (let y = 0; y < H; y += 3) {
        ctx.fillStyle = "rgba(0,0,0,0.12)";
        ctx.fillRect(0, y, W, 1);
      }

      // Waveform
      ctx.beginPath();
      ctx.strokeStyle = active ? "#E5B95E" : "#5A5240";
      ctx.lineWidth = 1.5;
      ctx.shadowColor = active ? "rgba(229,185,94,0.65)" : "transparent";
      ctx.shadowBlur = active ? 7 : 0;

      for (let x = 0; x < W; x++) {
        const freq1 = active ? 0.065 : 0.03;
        const freq2 = active ? 0.023 : 0.01;
        const amp1  = active ? H * 0.28 : H * 0.1;
        const amp2  = active ? H * 0.1  : H * 0.04;
        const y =
          H / 2 +
          amp1 * Math.sin(x * freq1 + t * 3.1) +
          amp2 * Math.sin(x * freq2 + t * 1.7 + 1.2) +
          amp1 * 0.12 * Math.sin(x * 0.14 + t * 5.5);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Cursor beam
      if (active) {
        const cx = ((t * 30) % W);
        ctx.beginPath();
        ctx.strokeStyle = "rgba(229,185,94,0.9)";
        ctx.lineWidth = 1;
        ctx.shadowBlur = 10;
        ctx.shadowColor = "#E5B95E";
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, H);
        ctx.stroke();
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafRef.current);
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      width={560}
      height={56}
      className="w-full h-14 opacity-90"
      style={{ imageRendering: "pixelated" }}
    />
  );
}

/** VU meter bar — 20 segments */
function VuMeter({ value }: { value: number }) {
  const segments = 20;
  const filled = Math.round((value / 100) * segments);
  return (
    <div className="flex gap-[2px] items-end h-5">
      {Array.from({ length: segments }).map((_, i) => {
        const lit = i < filled;
        const isHot = i >= 16;
        const isWarm = i >= 12;
        return (
          <div
            key={i}
            className="w-[11px] rounded-sm transition-all duration-75"
            style={{
              height: `${60 + (i / segments) * 40}%`,
              background: lit
                ? isHot
                  ? "var(--rust)"
                  : isWarm
                  ? "var(--brass)"
                  : "var(--teal)"
                : "rgba(255,255,255,0.07)",
              boxShadow: lit && !isHot
                ? "0 0 4px rgba(77,129,126,0.6)"
                : lit && isHot
                ? "0 0 4px rgba(185,99,60,0.7)"
                : "none",
            }}
          />
        );
      })}
    </div>
  );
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
  const [tick, setTick] = useState(0);

  // Blinking cursor tick for CRT text effect
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 530);
    return () => clearInterval(id);
  }, []);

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
  const isRunning = !isDone && !error;

  // Animated dots for "ANALYZING..."
  const dots = ".".repeat((tick % 4));

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="panel-dark rounded overflow-hidden">

        {/* ── CRT Header bar ─────────────────────────────────────────────── */}
        <div
          className="relative overflow-hidden px-5 pt-5 pb-3"
          style={{ background: "linear-gradient(180deg,#262822 0%,#1E201A 100%)" }}
        >
          {/* sprocket holes top */}
          <div className="absolute top-0 left-0 right-0 flex justify-between px-2 pointer-events-none" aria-hidden>
            {Array.from({ length: 24 }).map((_, i) => (
              <div key={i} className="w-3 h-2.5 rounded-sm mt-[-1px]"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.09)" }} />
            ))}
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4 mt-3">
            {/* Left: CRT status */}
            <div className="flex items-center gap-3">
              <span
                className={`indicator ${isDone ? "" : isRunning ? "pulse-light" : ""}`}
                data-on={isDone ? "teal" : error ? "rust" : "brass"}
              />
              <div>
                <h2
                  className="font-display text-lg uppercase tracking-widest leading-none"
                  style={{
                    color: isDone ? "#7FD6A3" : error ? "var(--rust)" : "#E5B95E",
                    textShadow: isDone
                      ? "0 0 12px rgba(127,214,163,0.6)"
                      : error
                      ? "0 0 10px rgba(185,99,60,0.6)"
                      : "0 0 10px rgba(229,185,94,0.5)",
                  }}
                >
                  {isDone
                    ? "✓ Analysis Complete"
                    : error
                    ? "✗ Error"
                    : `Analyzing Frames${dots}`}
                </h2>
                <p className="mt-1 font-mono text-[11px]" style={{ color: "var(--brass)" }}>
                  {progress
                    ? `${progress.processed} / ${progress.total} frames · ${pct.toFixed(1)}% · ${progress.modelVersion}`
                    : "Preparing local inference engine" + dots}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenReviewNow}
              className="btn-dark text-[11px] py-1.5 px-3 shrink-0"
            >
              Open Contact Sheet →
            </button>
          </div>

          {/* Oscilloscope */}
          <div className="mt-3 rounded overflow-hidden border border-[var(--brass-deep)]/20"
            style={{ background: "rgba(0,0,0,0.5)" }}>
            <OsciCanvas active={isRunning} />
          </div>
        </div>

        {/* ── Progress instrument panel ──────────────────────────────────── */}
        <div className="px-5 py-4" style={{ background: "#1A1C17" }}>
          {/* Percentage readout + VU meter */}
          <div className="flex items-end justify-between gap-4 mb-2">
            <VuMeter value={pct} />
            <div className="font-display text-3xl leading-none tabular-nums"
              style={{
                color: isDone ? "#7FD6A3" : "#E5B95E",
                textShadow: isDone ? "0 0 18px rgba(127,214,163,0.5)" : "0 0 14px rgba(229,185,94,0.45)",
              }}>
              {pct.toFixed(0)}<span className="text-base opacity-50">%</span>
            </div>
          </div>

          {/* Progress bar — instrument gauge style */}
          <div className="relative h-3 w-full overflow-hidden rounded-sm"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(180,154,98,0.2)" }}>
            {/* tick marks */}
            {[0,10,20,30,40,50,60,70,80,90,100].map((tick) => (
              <div key={tick} className="absolute top-0 bottom-0 w-px opacity-30"
                style={{ left: `${tick}%`, background: "var(--brass)" }} />
            ))}
            {/* fill */}
            <div
              className="h-full relative transition-[width] duration-150 ease-out"
              style={{
                width: `${Math.min(100, pct)}%`,
                background: isDone
                  ? "linear-gradient(90deg,#4D817E,#7FD6A3)"
                  : "linear-gradient(90deg,#8C7544 0%,#E5B95E 60%,#CDB683 100%)",
                boxShadow: isDone
                  ? "0 0 10px rgba(127,214,163,0.5)"
                  : "0 0 10px rgba(229,185,94,0.4)",
              }}
            >
              {!isDone && pct > 2 && (
                <div className="absolute inset-y-0 right-0 w-10 bg-gradient-to-r from-transparent to-white/20" />
              )}
            </div>
          </div>

          <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-widest"
            style={{ color: "var(--brass-deep)" }}>
            <span>0%</span>
            <span style={{ color: "var(--brass)" }}>Progress</span>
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
        </div>

        {/* ── Thumbnail film strip ───────────────────────────────────────── */}
        {progress && progress.recentThumbs.length > 0 && (
          <div className="border-t border-[var(--brass-deep)]/20" style={{ background: "#16181380" }}>
            {/* film strip header */}
            <div className="flex items-center gap-3 px-5 pt-3 pb-2">
              <span className="stencil text-[var(--brass)] text-[9px]">
                Recent Frames
              </span>
              <span className="font-mono text-[9px] text-[var(--brass-deep)]">
                {progress.recentThumbs.length} processed
              </span>
              {/* Animated sprocket strip */}
              <div className="flex-1 overflow-hidden h-3 ml-2">
                <div
                  className="flex gap-[6px] h-full"
                  style={{ animation: "ticker 6s linear infinite", width: "200%" }}
                >
                  {Array.from({ length: 32 }).map((_, i) => (
                    <div key={i} className="w-3 h-3 rounded-sm shrink-0"
                      style={{ background: "rgba(180,154,98,0.15)", border: "1px solid rgba(180,154,98,0.2)" }} />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 px-5 pb-5 sm:grid-cols-4 md:grid-cols-6">
              {progress.recentThumbs.map((t, idx) => (
                <div
                  key={t.id}
                  className="film-frame overflow-hidden rounded-sm"
                  style={{
                    animationDelay: `${idx * 0.06}s`,
                    animation: "frame-in 0.4s cubic-bezier(0.22,0.61,0.36,1) both",
                  }}
                >
                  <div className="aspect-[4/3] w-full"
                    style={{ background: "rgba(255,255,255,0.04)" }}>
                    {t.thumbUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.thumbUrl}
                        alt={t.filename}
                        className="h-full w-full object-cover opacity-80"
                      />
                    )}
                  </div>
                  <div className="px-1.5 py-1" style={{ background: "#11100F" }}>
                    <p className="truncate font-mono text-[9px] opacity-50"
                      style={{ color: "var(--ivory-deep)" }}>
                      {t.filename}
                    </p>
                    <p className={`truncate font-mono text-[9px] font-bold ${CATEGORY_TEXT_COLORS[t.primaryCategory] ?? "text-[var(--brass)]"}`}>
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
