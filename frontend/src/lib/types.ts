export type DefectCategory =
  | "blur"
  | "off_center"
  | "poor_quality"
  | "overexposed"
  | "underexposed";

export type GroupKey = "all" | "bagus" | DefectCategory;
export type DecisionStatus = "keep" | "reject" | "undecided";
export type CompositionMode = "center" | "thirds" | "free";
export type EngineMode = "browser" | "fastapi";
export type ColorLabel = "none" | "red" | "yellow" | "green" | "blue" | "purple";
export type ShootPreset =
  | "custom"
  | "wedding"
  | "portrait"
  | "event_lowlight"
  | "sports"
  | "architecture";
export type CullingMode = "automated" | "assisted";
export type StrictnessLevel = "lenient" | "balanced" | "strict";
export type SortMode = "filename" | "time" | "sharpness" | "score" | "stars" | "cluster";

export interface FaceBox {
  x: number;
  y: number;
  w: number;
  h: number;
  blinkScore: number;
  smileScore: number;
  eyesClosed: boolean;
  eyeSharpness: number;
}

export interface ThresholdSettings {
  blur: number;
  off_center: number;
  poor_quality: number;
  overexposed: number;
  underexposed: number;
}

export interface SessionSettings {
  thresholds: ThresholdSettings;
  compositionMode: CompositionMode;
  shootPreset?: ShootPreset;
  cullingMode?: CullingMode;
  strictness?: StrictnessLevel;
  duplicateThreshold?: number;
}

export interface SessionRecord {
  id: string;
  name?: string;
  createdAt: string;
  settings: SessionSettings;
  status: "idle" | "running" | "completed" | "failed";
  totalPhotos: number;
  processedPhotos: number;
  errorMessage: string | null;
  engine?: EngineMode;
  usesFolderHandles?: boolean;
}

export interface PhotoDecision {
  status: DecisionStatus;
  overriddenCategory: Exclude<GroupKey, "all"> | null;
  starRating?: number;
  colorLabel?: ColorLabel;
  updatedAt?: string | null;
}

export interface PhotoCardItem {
  id: string;
  sessionId: string;
  filename: string;
  width: number;
  height: number;
  fileSize?: number;
  exifSummary?: string;
  capturedAt?: string | null;
  dhash?: string | null;
  clusterId?: string | null;
  clusterSize?: number;
  isClusterPick?: boolean;
  qualityScore?: number;
  faces?: FaceBox[];
  eyesClosed?: boolean;
  analysisError?: string | null;
  hasThumb: boolean;
  thumbUrl: string | null;
  probabilities: Partial<Record<DefectCategory, number>>;
  flags: Partial<Record<DefectCategory, boolean>>;
  primaryCategory: Exclude<GroupKey, "all"> | null;
  effectiveCategory: string;
  modelVersion: string | null;
  decision: PhotoDecision;
}

export interface PhotoDetail extends PhotoCardItem {
  originalPath: string;
  thumbPath: string | null;
  fileSize: number;
  originalUrl: string;
  features: Record<string, number>;
  reasons: Record<string, string>;
  histogram: number[];
  analyzedAt: string | null;
}

export interface GroupCountsResponse {
  sessionId: string;
  total: number;
  analyzed: number;
  groups: Record<GroupKey, number>;
  decisions: Record<DecisionStatus, number>;
  extras?: {
    clustersCount: number;
    duplicatesCount: number;
    eyesClosedCount: number;
    starredCount: number;
  };
}

export interface PaginatedPhotosResponse {
  items: PhotoCardItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProgressResponse {
  sessionId: string;
  status: "idle" | "running" | "completed" | "failed";
  total: number;
  processed: number;
  percent: number;
  errorMessage: string | null;
  modelVersion: string;
  recentThumbs: Array<{
    id: string;
    filename: string;
    thumbUrl: string | null;
    primaryCategory: string;
    flags: Partial<Record<DefectCategory, boolean>>;
    decisionStatus: DecisionStatus;
  }>;
}

export interface UploadBatchResult {
  sessionId: string;
  acceptedCount: number;
  rejectedCount: number;
  accepted: Array<{
    id: string;
    filename: string;
    width: number;
    height: number;
    fileSize: number;
  }>;
  rejected: Array<{
    filename: string;
    reason: string;
  }>;
}

export const DEFAULT_THRESHOLDS: ThresholdSettings = {
  blur: 0.62,          // v4: tightened from 0.68 — catch genuinely soft shots
  off_center: 0.55,
  poor_quality: 0.60,
  overexposed: 0.72,   // kept from v3 — outdoor/flash photography is bright
  underexposed: 0.58,  // v4: tightened from 0.62 — flag dark photos more reliably
};

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  thresholds: { ...DEFAULT_THRESHOLDS },
  compositionMode: "center",
  shootPreset: "wedding",
  cullingMode: "automated",
  strictness: "balanced",
  duplicateThreshold: 10,
};

export interface ShootPresetConfig {
  id: ShootPreset;
  label: string;
  shortDesc: string;
  compositionMode: CompositionMode;
  duplicateThreshold: number;
  thresholds: ThresholdSettings;
}

export const SHOOT_PRESETS: Record<Exclude<ShootPreset, "custom">, ShootPresetConfig> = {
  wedding: {
    id: "wedding",
    label: "Wedding & Resepsi",
    shortDesc: "Ketat pada mata tertutup & burst pose; longgar pada komposisi kreatif.",
    compositionMode: "free",
    duplicateThreshold: 11,
    // Tolerant on overexposed (outdoor ceremonies are bright), strict on blur (eyes/expressions)
    thresholds: { blur: 0.62, off_center: 0.72, poor_quality: 0.65, overexposed: 0.78, underexposed: 0.65 },
  },
  portrait: {
    id: "portrait",
    label: "Portrait & Studio",
    shortDesc: "Prioritas fokus mata 1:1, highlight kulit, dan Rule of Thirds.",
    compositionMode: "thirds",
    duplicateThreshold: 10,
    // Studio lighting is controlled so overexposed threshold can be moderate
    thresholds: { blur: 0.60, off_center: 0.55, poor_quality: 0.60, overexposed: 0.70, underexposed: 0.62 },
  },
  event_lowlight: {
    id: "event_lowlight",
    label: "Event & Low-Light",
    shortDesc: "Toleransi ISO tinggi & shadow panggung agar foto konser/malam tidak ditolak.",
    compositionMode: "free",
    duplicateThreshold: 10,
    // Very lenient on overexposed/underexposed for mixed lighting; moderate on blur
    thresholds: { blur: 0.65, off_center: 0.78, poor_quality: 0.75, overexposed: 0.84, underexposed: 0.82 },
  },
  sports: {
    id: "sports",
    label: "Sports & Action",
    shortDesc: "Pengelompokan burst ketat untuk memilih 1 frame paling tajam dari tembakan cepat.",
    compositionMode: "free",
    duplicateThreshold: 13,
    // Strict on blur (action must be frozen), lenient on exposure (harsh outdoor light)
    thresholds: { blur: 0.58, off_center: 0.78, poor_quality: 0.68, overexposed: 0.76, underexposed: 0.68 },
  },
  architecture: {
    id: "architecture",
    label: "Arsitektur & Katalog",
    shortDesc: "Ketat pada ketajaman penuh, eksposur merata, dan keseimbangan pusat.",
    compositionMode: "center",
    duplicateThreshold: 9,
    // Strictest on sharpness and composition; moderate overexposed tolerance for exteriors
    thresholds: { blur: 0.58, off_center: 0.52, poor_quality: 0.55, overexposed: 0.70, underexposed: 0.58 },
  },
};

export function applyStrictnessOffset(
  base: ThresholdSettings,
  strictness: StrictnessLevel
): ThresholdSettings {
  const delta = strictness === "strict" ? -0.08 : strictness === "lenient" ? 0.08 : 0;
  const clamp = (v: number) => Math.max(0.15, Math.min(0.88, Number((v + delta).toFixed(2))));
  return {
    blur: clamp(base.blur),
    off_center: clamp(base.off_center),
    poor_quality: clamp(base.poor_quality),
    overexposed: clamp(base.overexposed),
    underexposed: clamp(base.underexposed),
  };
}

export const DEFECT_CATEGORIES: DefectCategory[] = [
  "blur",
  "off_center",
  "poor_quality",
  "overexposed",
  "underexposed",
];

export const GROUP_ORDER: GroupKey[] = [
  "all",
  "bagus",
  "blur",
  "off_center",
  "poor_quality",
  "overexposed",
  "underexposed",
];

export const GROUP_LABELS: Record<GroupKey, string> = {
  all: "Semua Foto",
  bagus: "Bagus",
  blur: "Blur",
  off_center: "Tidak Center",
  poor_quality: "Kualitas Buruk",
  overexposed: "Overexposed",
  underexposed: "Underexposed",
};

export const COLOR_LABELS: Array<{ id: ColorLabel; name: string; hex: string; key: string }> = [
  { id: "red", name: "Merah", hex: "#D94B4B", key: "6" },
  { id: "yellow", name: "Kuning", hex: "#D9A14A", key: "7" },
  { id: "green", name: "Hijau", hex: "#3D8B68", key: "8" },
  { id: "blue", name: "Biru", hex: "#4D88B8", key: "9" },
  { id: "purple", name: "Ungu", hex: "#9E78B8", key: "0" },
];

export const CATEGORY_TEXT_COLORS: Record<string, string> = {
  bagus: "text-[#6CC39B]",
  blur: "text-[#D9A14A]",
  off_center: "text-[#8EB8C9]",
  poor_quality: "text-[#C594B8]",
  overexposed: "text-[#E05A34]",
  underexposed: "text-[#9A95B8]",
  pending: "text-[#8E8880]",
  error: "text-[#E05A34]",
};
