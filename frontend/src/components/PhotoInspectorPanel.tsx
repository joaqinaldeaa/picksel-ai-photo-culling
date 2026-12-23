"use client";

import {
  Check,
  Eye,
  EyeOff,
  Layers,
  RotateCcw,
  Smile,
  Star,
  X,
} from "lucide-react";
import {
  COLOR_LABELS,
  DEFECT_CATEGORIES,
  GROUP_LABELS,
  GROUP_ORDER,
  type ColorLabel,
  type DecisionStatus,
  type GroupKey,
  type PhotoDetail,
} from "@/lib/types";
import { HistogramChart } from "./HistogramChart";

const MOVABLE_GROUPS = GROUP_ORDER.filter((g): g is Exclude<GroupKey, "all"> => g !== "all");

interface PhotoInspectorPanelProps {
  detail: PhotoDetail;
  saving?: boolean;
  onDecide: (patch: {
    status?: DecisionStatus;
    overriddenCategory?: Exclude<GroupKey, "all"> | null;
    clearOverride?: boolean;
    starRating?: number;
    colorLabel?: ColorLabel;
  }) => void;
  onOpenSurvey?: (clusterId: string) => void;
}

/**
 * Unified Photo Inspector shared across ReviewWorkspace Right Rail & PhotoDetailModal Loupe.
 * Eliminates ~120 lines of duplicated JSX while surfacing professional culling metadata:
 * Star Ratings, Color Labels, Key-Face Crops (Blink/Smile), Burst Cluster jump, Histogram, and AI Notes.
 */
export function PhotoInspectorPanel({
  detail,
  saving = false,
  onDecide,
  onOpenSurvey,
}: PhotoInspectorPanelProps) {
  const stars = detail.decision.starRating ?? 0;
  const colorLabel = detail.decision.colorLabel ?? "none";
  const previewSrc = detail.thumbUrl ?? detail.originalUrl;

  return (
    <div className="space-y-4">
      {/* Keep / Reject */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => onDecide({ status: "keep" })}
          className={`flex items-center justify-center gap-1.5 rounded-[3px] border py-2 text-xs font-medium transition ${
            detail.decision.status === "keep"
              ? "border-sage-500 bg-sage-600 text-white"
              : "border-darkroom-border bg-darkroom-elevated text-darkroom-ink hover:border-sage-500/70"
          }`}
        >
          <Check className="h-3.5 w-3.5" />
          Simpan (K)
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => onDecide({ status: "reject" })}
          className={`flex items-center justify-center gap-1.5 rounded-[3px] border py-2 text-xs font-medium transition ${
            detail.decision.status === "reject"
              ? "border-vermilion-500 bg-vermilion-500 text-white"
              : "border-darkroom-border bg-darkroom-elevated text-darkroom-ink hover:border-vermilion-500/70"
          }`}
        >
          <X className="h-3.5 w-3.5" />
          Tolak (R)
        </button>
      </div>

      {/* Star Rating (1-5) & Color Labels (6-9) */}
      <div className="grid grid-cols-2 gap-2 rounded-[3px] border border-darkroom-border bg-darkroom-canvas p-2.5">
        <div>
          <span className="block font-mono text-[9px] uppercase tracking-wider text-darkroom-muted">
            Bintang (1–5)
          </span>
          <div className="mt-1 flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                disabled={saving}
                onClick={() => onDecide({ starRating: stars === n ? 0 : n })}
                title={`${n} Bintang`}
                className="p-0.5 text-darkroom-muted hover:text-[#D9A14A]"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    n <= stars ? "fill-[#D9A14A] text-[#D9A14A]" : "text-darkroom-muted/50"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="block font-mono text-[9px] uppercase tracking-wider text-darkroom-muted">
            Label Warna (6–9)
          </span>
          <div className="mt-1.5 flex items-center gap-1.5">
            {COLOR_LABELS.map((c) => {
              const active = colorLabel === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={saving}
                  onClick={() => onDecide({ colorLabel: active ? "none" : c.id })}
                  title={`${c.name} (${c.key})`}
                  style={{ backgroundColor: c.hex }}
                  className={`h-3.5 w-3.5 rounded-full transition ${
                    active ? "ring-2 ring-white ring-offset-1 ring-offset-darkroom-canvas" : "opacity-65 hover:opacity-100"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Duplicate / Burst Cluster Badge + Survey Mode Jump */}
      {detail.clusterId && (detail.clusterSize ?? 1) > 1 && (
        <div className="flex items-center justify-between rounded-[3px] border border-darkroom-border bg-darkroom-elevated px-2.5 py-2">
          <div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-darkroom-ink">
              <Layers className="h-3 w-3 text-vermilion-500" />
              <span>
                Burst {detail.clusterId} ({detail.clusterSize} foto)
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[9px] text-darkroom-muted">
              {detail.isClusterPick ? "Pilihan AI terbaik di grup ini" : "Duplikat dalam grup burst"}
              {detail.qualityScore ? ` · Skor ${detail.qualityScore.toFixed(0)}` : ""}
            </p>
          </div>
          {onOpenSurvey && (
            <button
              type="button"
              onClick={() => onOpenSurvey(detail.clusterId!)}
              className="rounded-[2px] border border-vermilion-500/60 bg-vermilion-500/15 px-2 py-1 font-mono text-[10px] text-vermilion-500 hover:bg-vermilion-500/25"
            >
              Survey (N)
            </button>
          )}
        </div>
      )}

      {/* Key-Face Detection Strip (Eyes Open/Closed + Smile) */}
      {detail.faces && detail.faces.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
            <span>Deteksi Wajah ({detail.faces.length})</span>
            {detail.eyesClosed ? (
              <span className="inline-flex items-center gap-1 text-[#E05A34]">
                <EyeOff className="h-3 w-3" /> Mata Tertutup
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-sage-400">
                <Eye className="h-3 w-3" /> Mata Terbuka
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {detail.faces.slice(0, 3).map((face, idx) => {
              const cxPct = Math.max(0, Math.min(100, (face.x + face.w / 2) * 100));
              const cyPct = Math.max(0, Math.min(100, (face.y + face.h / 2) * 100));
              const scale = Math.max(1.8, Math.min(5, 0.72 / Math.max(face.w, face.h, 0.15)));
              return (
                <div
                  key={idx}
                  className={`overflow-hidden rounded-[2px] border ${
                    face.eyesClosed ? "border-vermilion-500" : "border-darkroom-border"
                  } bg-darkroom-canvas`}
                >
                  <div className="relative aspect-square overflow-hidden">
                    {previewSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={previewSrc}
                        alt={`Wajah ${idx + 1}`}
                        style={{
                          objectPosition: `${cxPct}% ${cyPct}%`,
                          transform: `scale(${scale})`,
                          transformOrigin: `${cxPct}% ${cyPct}%`,
                        }}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span
                      className={`absolute bottom-0.5 right-0.5 rounded-[2px] px-1 font-mono text-[8px] ${
                        face.eyesClosed
                          ? "bg-vermilion-500 text-white"
                          : "bg-darkroom-canvas/85 text-sage-400"
                      }`}
                    >
                      {face.eyesClosed ? "KEDIP" : `L:${face.eyeSharpness.toFixed(0)}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-1 py-0.5 font-mono text-[8px] text-darkroom-muted">
                    <span>Wajah #{idx + 1}</span>
                    {face.smileScore >= 0.45 && (
                      <Smile className="h-2.5 w-2.5 text-sage-400" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual Category Override */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
            Override Grup Manual
          </label>
          {detail.decision.overriddenCategory && (
            <button
              type="button"
              disabled={saving}
              onClick={() => onDecide({ clearOverride: true })}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-vermilion-500 hover:underline"
            >
              <RotateCcw className="h-2.5 w-2.5" /> Reset AI
            </button>
          )}
        </div>
        <select
          disabled={saving}
          value={detail.decision.overriddenCategory ?? detail.primaryCategory ?? "bagus"}
          onChange={(e) => onDecide({ overriddenCategory: e.target.value as Exclude<GroupKey, "all"> })}
          className="w-full rounded-[3px] border border-darkroom-border bg-darkroom-elevated px-2.5 py-1.5 text-xs text-darkroom-ink outline-none focus:border-vermilion-500"
        >
          {MOVABLE_GROUPS.map((g) => (
            <option key={g} value={g}>
              {GROUP_LABELS[g]}
            </option>
          ))}
        </select>
      </div>

      {/* 64-bin Luminance Histogram */}
      <HistogramChart
        bins={detail.histogram ?? []}
        clippedHighlightsPct={detail.features?.pct_clipped_highlights}
        darkPixelsPct={detail.features?.pct_dark_pixels}
      />

      {/* AI Category Probabilities */}
      <div className="space-y-2">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
          <span>Probabilitas AI</span>
          <span>{detail.modelVersion || "local"}</span>
        </div>
        {DEFECT_CATEGORIES.map((cat) => {
          const prob = detail.probabilities?.[cat] ?? 0;
          const active = Boolean(detail.flags?.[cat]);
          return (
            <div key={cat} className="space-y-0.5">
              <div className="flex justify-between font-mono text-[10px]">
                <span className={active ? "text-darkroom-ink font-medium" : "text-darkroom-muted"}>
                  {GROUP_LABELS[cat]}
                </span>
                <span className={active ? "text-vermilion-500" : "text-darkroom-muted"}>
                  {Math.round(prob * 100)}%
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-darkroom-elevated">
                <div
                  className={`h-full ${active ? "bg-vermilion-500" : "bg-darkroom-muted/40"}`}
                  style={{ width: `${Math.min(100, Math.round(prob * 100))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Diagnostic Reasons */}
      {detail.reasons && Object.keys(detail.reasons).length > 0 && (
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
            Catatan Diagnostik
          </div>
          {Object.entries(detail.reasons).map(([k, txt]) => (
            <p
              key={k}
              className={`rounded-[3px] border p-2 text-[11px] leading-relaxed text-darkroom-ink ${
                k === "eyes_closed"
                  ? "border-vermilion-500/60 bg-vermilion-500/10"
                  : "border-darkroom-border bg-darkroom-canvas"
              }`}
            >
              {txt}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
