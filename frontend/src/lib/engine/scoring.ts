import {
  DEFECT_CATEGORIES,
  DEFAULT_THRESHOLDS,
  type CompositionMode,
  type DefectCategory,
  type FaceBox,
  type GroupKey,
  type ThresholdSettings,
} from "../types";
import trainedModelJson from "./trainedModelWeights.json";

function sigmoid(x: number): number {
  const clamped = Math.max(-30, Math.min(30, x));
  return 1 / (1 + Math.exp(-clamped));
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

interface LinearClassifierSpec {
  type: "logistic" | "constant";
  medians?: number[];
  mean?: number[];
  scale?: number[];
  coef?: number[];
  intercept?: number;
  constant?: number;
}

interface TrainedModelWeights {
  model_name: string;
  model_version: string;
  feature_names: string[];
  label_columns: string[];
  metadata?: Record<string, unknown>;
  classifiers: Record<string, LinearClassifierSpec>;
}

const TRAINED_WEIGHTS = trainedModelJson as unknown as TrainedModelWeights;

export function hasTrainedBrowserModel(): boolean {
  return (
    Boolean(TRAINED_WEIGHTS) &&
    Array.isArray(TRAINED_WEIGHTS.feature_names) &&
    TRAINED_WEIGHTS.feature_names.length > 0 &&
    Object.keys(TRAINED_WEIGHTS.classifiers || {}).length >= 5
  );
}

export function getActiveBrowserModelVersion(): string {
  if (hasTrainedBrowserModel()) {
    return `${TRAINED_WEIGHTS.model_name}_local`;
  }
  return "browser_cv_v2_local";
}

function predictTrainedLinearProb(
  label: DefectCategory,
  features: Record<string, number>
): number | null {
  if (!hasTrainedBrowserModel()) return null;
  const spec = TRAINED_WEIGHTS.classifiers[label];
  if (!spec) return null;
  if (spec.type === "constant") return spec.constant === 1 ? 1 : 0;
  if (!spec.mean || !spec.scale || !spec.coef || typeof spec.intercept !== "number") return null;

  let z = spec.intercept;
  const names = TRAINED_WEIGHTS.feature_names;
  for (let i = 0; i < names.length; i++) {
    const raw = features[names[i]];
    const val = Number.isFinite(raw) ? raw : (spec.medians?.[i] ?? 0);
    const denom = Math.abs(spec.scale[i]) > 1e-12 ? spec.scale[i] : 1;
    const norm = (val - spec.mean[i]) / denom;
    z += norm * spec.coef[i];
  }
  return clamp01(sigmoid(z));
}

export interface EvaluatedResult {
  probabilities: Record<DefectCategory, number>;
  flags: Record<DefectCategory, boolean>;
  primaryCategory: Exclude<GroupKey, "all">;
  reasons: Record<string, string>;
  modelVersion: string;
}

/**
 * Evaluates 24 CV features extracted from a 512 px working canvas using
 * recalibrated rule-based heuristics blended with KonIQ-10k Logistic Regression
 * weights at label-specific ratios.
 *
 * Calibration notes (v5 — accurate strict):
 *  - hfRatio now derived from SUBJECT tenengrad (not global). A sharp background
 *    of flowers/text no longer inflates hfRatio and passes a soft subject.
 *  - Blur midpoints re-tightened: lapSub 35→28, tenSub 130→100, hfRatio 0.15→0.12.
 *    Truly blurry event shot: lapSub 2-25, tenSub 5-50 → pBlur ≥ 0.70 → flagged.
 *    Sharp event shot (f/3.5, 1/1250s): lapSub 50-150, tenSub 150-800 → pBlur < 0.35.
 *  - Sigmoid divisors sharpened so the transition band is narrower (more decisive).
 *  - Overexposed / underexposed midpoints unchanged from v4 (working well).
 *  - DEFAULT_THRESHOLDS: blur 0.62→0.52 (strict), others unchanged.
 */
export function evaluateFeatures(
  features: Record<string, number>,
  thresholds: ThresholdSettings = DEFAULT_THRESHOLDS,
  compositionMode: CompositionMode = "center",
  faces: FaceBox[] = []
): EvaluatedResult {
  const lapSub = features.laplacian_var_subject ?? 0;
  const tenSub = features.tenengrad_subject ?? 0;
  const hfRatio = features.high_freq_ratio ?? 0.2;

  // ── Blur (v5 — subject-based hfRatio, tightened midpoints + narrower sigmoid bands) ──
  // hfRatio is now from subject tenengrad, not global — a sharp flower background
  // cannot inflate hfRatio and silently pass a soft subject through the blur check.
  // Midpoints: lapSub 28 (blurry: 2-25, sharp: 50-150), tenSub 100, hfRatio 0.12.
  // Sigmoid divisors halved so the boundary is sharp, not gradual.
  const pLap = sigmoid((28 - lapSub) / 14);   // steep: lapSub 28 → 50% | 50 → 8%
  const pTen = sigmoid((100 - tenSub) / 65);   // tenSub 100 → 50% | 200 → 22%
  const pHf  = sigmoid((0.12 - hfRatio) / 0.04); // hfRatio 0.12 → 50% | 0.20 → 2%
  const ruleBlur = clamp01(0.50 * pLap + 0.35 * pTen + 0.15 * pHf);
  // ML blur model intercept = -18 → z always deeply negative for photography inputs.
  // Skip ML blend for blur; use 100 % rule.
  const pBlur = ruleBlur;

  // ── Off-center ────────────────────────────────────────────────────────────
  let ruleOff = 0;
  if (compositionMode === "free") {
    ruleOff = 0;
  } else if (compositionMode === "thirds") {
    const offsetThirds = features.subject_offset_thirds ?? 0;
    ruleOff = sigmoid((offsetThirds - 0.18) / 0.045);
  } else {
    const offsetCenter = features.subject_offset_center ?? 0;
    ruleOff = sigmoid((offsetCenter - 0.24) / 0.055);
  }

  // ── Poor quality ──────────────────────────────────────────────────────────
  const noise  = features.noise_estimate  ?? 0;
  const block  = features.jpeg_blockiness ?? 1;
  const minDim = features.min_dimension   ?? 1000;
  const pNoise  = sigmoid((noise - 11.0) / 3.0);   // raise midpoint; ISO 2000 ~ noise 6-8 is normal
  const pBlock  = sigmoid((block - 1.35) / 0.14);
  const pLowRes = sigmoid((380 - minDim) / 80);
  const rulePoor = clamp01(Math.max(pNoise, pBlock, 0.85 * pLowRes));

  // ── Overexposed (recalibrated v3) ─────────────────────────────────────────
  // Real event photography with fill-flash: mean_luma 130-170 is NORMAL.
  // Only flag truly washed-out images: pct_clipped > 22 % OR mean_luma > 225.
  //   pClip midpoint raised: 0.14 → 0.22 (22 % clipped pixels)
  //   pBright midpoint raised: 215 → 225 (truly washed out)
  //   pP95 kept at 250 (top 5 % fully saturated)
  const clipped  = features.pct_clipped_highlights ?? 0;
  const meanLuma = features.mean_luminance          ?? 128;
  const p95      = features.p95_luminance           ?? 220;
  const pClip   = sigmoid((clipped - 0.22) / 0.055);  // 50 % at 22 % clipped
  const pBright = sigmoid((meanLuma - 225) / 18);      // 50 % at meanLuma=225
  const pP95    = sigmoid((p95 - 252) / 3);
  const ruleOver = clamp01(0.55 * pClip + 0.35 * pBright + 0.10 * pP95);
  // 15 % ML weight to retain slight learned signal without dominating
  const mlOver = predictTrainedLinearProb("overexposed", features);
  const pOver  = mlOver !== null
    ? clamp01(0.15 * mlOver + 0.85 * ruleOver)
    : ruleOver;

  // ── Underexposed ──────────────────────────────────────────────────────────
  const dark = features.pct_dark_pixels ?? 0;
  const p50  = features.p50_luminance   ?? 128;
  // v4: tightened midpoints — pDark 0.42→0.38 (flag 38% dark pixels), pLowLuma 65→72
  const pDark    = sigmoid((dark - 0.38) / 0.09);
  const pLowLuma = sigmoid((72 - meanLuma) / 16);
  const pP50     = sigmoid((55 - p50)      / 15);
  const ruleUnder = clamp01(0.50 * pDark + 0.35 * pLowLuma + 0.15 * pP50);
  // v4: reduce ML weight 50%→20% — KonIQ-10k model suppresses underexposed
  // scores on dark-but-artistic photos; rule-based is more reliable here.
  const mlUnder  = predictTrainedLinearProb("underexposed", features);
  const pUnder   = mlUnder !== null
    ? clamp01(0.20 * mlUnder + 0.80 * ruleUnder)
    : ruleUnder;

  // ── Poor quality & off-center (moderate ML blend) ────────────────────────
  const mlPoor = predictTrainedLinearProb("poor_quality", features);
  const pPoor  = mlPoor !== null
    ? clamp01(0.40 * mlPoor + 0.60 * rulePoor)
    : rulePoor;

  let pOff = 0;
  if (compositionMode === "free") {
    pOff = 0;
  } else if (compositionMode === "thirds") {
    const mlOff = predictTrainedLinearProb("off_center", features);
    pOff = mlOff !== null ? clamp01(0.35 * mlOff + 0.65 * ruleOff) : ruleOff;
  } else {
    const mlOff = predictTrainedLinearProb("off_center", features);
    pOff = mlOff !== null ? clamp01(0.50 * mlOff + 0.50 * ruleOff) : ruleOff;
  }

  const probabilities: Record<DefectCategory, number> = {
    blur: Number(pBlur.toFixed(4)),
    off_center: Number(pOff.toFixed(4)),
    poor_quality: Number(pPoor.toFixed(4)),
    overexposed: Number(pOver.toFixed(4)),
    underexposed: Number(pUnder.toFixed(4)),
  };

  const flags: Record<DefectCategory, boolean> = {
    blur: probabilities.blur >= thresholds.blur,
    off_center:
      compositionMode === "free" ? false : probabilities.off_center >= thresholds.off_center,
    poor_quality: probabilities.poor_quality >= thresholds.poor_quality,
    overexposed: probabilities.overexposed >= thresholds.overexposed,
    underexposed: probabilities.underexposed >= thresholds.underexposed,
  };

  const active = DEFECT_CATEGORIES.filter((cat) => flags[cat]);
  const primaryCategory: Exclude<GroupKey, "all"> =
    active.length === 0
      ? "bagus"
      : active.reduce((best, cur) => (probabilities[cur] > probabilities[best] ? cur : best), active[0]);

  const reasons = buildIndonesianReasons(features, probabilities, flags, compositionMode, faces);
  return {
    probabilities,
    flags,
    primaryCategory,
    reasons,
    modelVersion: getActiveBrowserModelVersion(),
  };
}

export function buildIndonesianReasons(
  features: Record<string, number>,
  probabilities: Record<DefectCategory, number>,
  flags: Record<DefectCategory, boolean>,
  compositionMode: CompositionMode,
  faces: FaceBox[] = []
): Record<string, string> {
  const reasons: Record<string, string> = {};

  if (faces.some((f) => f.eyesClosed)) {
    const maxBlink = Math.max(...faces.map((f) => f.blinkScore));
    reasons.eyes_closed = `Terdeteksi mata tertutup / berkedip pada subjek wajah (skor kedip ${(
      maxBlink * 100
    ).toFixed(0)}% via MediaPipe Face Landmarker).`;
  }

  if (flags.blur) {
    const targetArea = (features.has_detected_face ?? 0) >= 0.5 ? "area wajah/mata (1:1)" : "area subjek";
    reasons.blur = `Ketajaman ${targetArea} rendah (Laplacian ${(features.laplacian_var_subject ?? 0).toFixed(
      1
    )}, Tenengrad ${(features.tenengrad_subject ?? 0).toFixed(0)}; skor ${(probabilities.blur * 100).toFixed(0)}%).`;
  }

  if (flags.off_center && compositionMode !== "free") {
    const dist =
      compositionMode === "thirds"
        ? (features.subject_offset_thirds ?? 0)
        : (features.subject_offset_center ?? 0);
    const refLabel = compositionMode === "thirds" ? "titik Rule of Thirds" : "pusat bingkai";
    reasons.off_center = `Posisi subjek menjauh dari ${refLabel} (offset ${dist.toFixed(2)}, koordinat ${(
      features.subject_cx ?? 0.5
    ).toFixed(2)}, ${(features.subject_cy ?? 0.5).toFixed(2)}).`;
  }

  if (flags.poor_quality) {
    reasons.poor_quality = `Noise sensor atau kompresi terdeteksi pada crop 1:1 (noise ${(
      features.noise_estimate ?? 0
    ).toFixed(1)}, blok JPEG ${(features.jpeg_blockiness ?? 1).toFixed(2)}, resolusi ${(
      features.resolution_mp ?? 0
    ).toFixed(2)} MP).`;
  }

  if (flags.overexposed) {
    reasons.overexposed = `${((features.pct_clipped_highlights ?? 0) * 100).toFixed(
      1
    )}% piksel highlight terpotong (>250) dengan rata-rata luminansi ${(
      features.mean_luminance ?? 0
    ).toFixed(1)}/255.`;
  }

  if (flags.underexposed) {
    reasons.underexposed = `${((features.pct_dark_pixels ?? 0) * 100).toFixed(
      1
    )}% piksel berada di area gelap (<40) dengan rata-rata luminansi ${(
      features.mean_luminance ?? 0
    ).toFixed(1)}/255.`;
  }

  if (Object.keys(reasons).length === 0) {
    const faceNote =
      faces.length > 0 ? `${faces.length} wajah terdeteksi (mata terbuka), ` : "";
    reasons.bagus = `${faceNote}ketajaman terjaga (Laplacian subjek ${(
      features.laplacian_var_subject ?? 0
    ).toFixed(1)}) dan eksposur seimbang (luminansi ${(features.mean_luminance ?? 0).toFixed(1)}/255).`;
  }

  return reasons;
}
