import * as remoteApi from "../api";
import {
  DEFAULT_SESSION_SETTINGS,
  type ColorLabel,
  type DecisionStatus,
  type EngineMode,
  type GroupCountsResponse,
  type GroupKey,
  type PaginatedPhotosResponse,
  type PhotoCardItem,
  type PhotoDetail,
  type ProgressResponse,
  type SessionRecord,
  type SessionSettings,
  type SortMode,
  type UploadBatchResult,
} from "../types";
import { clusterDuplicatesAndAutoPick } from "./clustering";
import { analyzeImageInBrowser } from "./cvAnalyzer";
import { fetchDemoShootFiles } from "./demoShoot";
import {
  copyKeptPhotosToLocalFolder,
  exportKeptPhotosLocally,
  exportXmpSidecarsZipLocally,
  writeXmpSidecarsToLocalFolder,
} from "./exporter";
import {
  generatePhotoId,
  idbCreateSession,
  idbDeleteSession,
  idbGetPhotoBlobs,
  idbGetPhotoMeta,
  idbGetSession,
  idbListSessionPhotoMetas,
  idbListSessions,
  idbPutPhotoBlobsBatch,
  idbPutPhotoMeta,
  idbPutPhotoMetasBatch,
  idbPutPhotoThumb,
  idbPutSession,
  idbResolveOriginalBlob,
  idbUpdatePhotoDecision,
  idbUpdateSessionSettings,
  type StoredLocalPhotoBlobs,
  type StoredLocalPhotoMeta,
} from "./idbStore";
import { extractRawPreviewBlob, isRawExtension, RAW_EXTENSIONS } from "./rawPreview";
import { evaluateFeatures, getActiveBrowserModelVersion } from "./scoring";

const ENGINE_STORAGE_KEY = "picksel_engine_mode";
const STANDARD_BROWSER_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const MAX_ORIG_URL_CACHE = 14;
const MAX_THUMB_URL_CACHE = 400;

// Bounded LRU Object URL caches (Fixes Audit Bug #3 — prevents multi-GB browser RAM leaks)
const thumbUrlCache = new Map<string, string>();
const origUrlCache = new Map<string, string>();

const activeJobs = new Map<
  string,
  {
    status: "idle" | "running" | "completed" | "failed";
    total: number;
    processed: number;
    errorMessage: string | null;
  }
>();

function cacheUrlWithLru(cache: Map<string, string>, key: string, blob: Blob, maxSize: number): string {
  const existing = cache.get(key);
  if (existing) {
    // Refresh LRU recency
    cache.delete(key);
    cache.set(key, existing);
    return existing;
  }
  const url = URL.createObjectURL(blob);
  cache.set(key, url);
  while (cache.size > maxSize) {
    const oldestKey = cache.keys().next().value;
    if (!oldestKey) break;
    const oldUrl = cache.get(oldestKey);
    cache.delete(oldestKey);
    if (oldUrl) URL.revokeObjectURL(oldUrl);
  }
  return url;
}

export function revokeAllObjectUrls(): void {
  for (const url of thumbUrlCache.values()) URL.revokeObjectURL(url);
  for (const url of origUrlCache.values()) URL.revokeObjectURL(url);
  thumbUrlCache.clear();
  origUrlCache.clear();
}

export async function resolveThumbUrl(photoId: string, hasThumb: boolean): Promise<string | null> {
  if (!hasThumb) return null;
  const cached = thumbUrlCache.get(photoId);
  if (cached) return cached;
  const blobs = await idbGetPhotoBlobs(photoId);
  if (!blobs?.thumbBlob) return null;
  return cacheUrlWithLru(thumbUrlCache, photoId, blobs.thumbBlob, MAX_THUMB_URL_CACHE);
}

async function resolveOriginalUrl(photo: StoredLocalPhotoMeta): Promise<string> {
  const cached = origUrlCache.get(photo.id);
  if (cached) {
    origUrlCache.delete(photo.id);
    origUrlCache.set(photo.id, cached);
    return cached;
  }
  const blobs = await idbGetPhotoBlobs(photo.id);
  const orig = await idbResolveOriginalBlob(blobs);
  if (!orig) {
    const thumb = await resolveThumbUrl(photo.id, photo.hasThumb);
    return thumb ?? "";
  }
  // For RAW files, serve extracted high-res JPEG preview for 1:1 Loupe viewing
  if (isRawExtension(photo.filename)) {
    const preview = await extractRawPreviewBlob(orig);
    if (preview) {
      return cacheUrlWithLru(origUrlCache, photo.id, preview, MAX_ORIG_URL_CACHE);
    }
  }
  return cacheUrlWithLru(origUrlCache, photo.id, orig, MAX_ORIG_URL_CACHE);
}

export function getSavedEngineMode(): EngineMode {
  if (typeof window === "undefined") return "browser";
  const saved = window.localStorage.getItem(ENGINE_STORAGE_KEY);
  return saved === "fastapi" ? "fastapi" : "browser";
}

export function setSavedEngineMode(mode: EngineMode): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ENGINE_STORAGE_KEY, mode);
}

async function toCardItem(p: StoredLocalPhotoMeta): Promise<PhotoCardItem> {
  const effectiveCategory =
    p.decision.overriddenCategory || p.primaryCategory || (p.analysisError ? "error" : "pending");
  const thumbUrl = await resolveThumbUrl(p.id, p.hasThumb);
  return {
    id: p.id,
    sessionId: p.sessionId,
    filename: p.filename,
    width: p.width,
    height: p.height,
    fileSize: p.fileSize,
    exifSummary: p.exifSummary,
    capturedAt: p.capturedAt,
    dhash: p.dhash,
    clusterId: p.clusterId,
    clusterSize: p.clusterSize,
    isClusterPick: p.isClusterPick,
    qualityScore: p.qualityScore,
    faces: p.faces,
    eyesClosed: p.eyesClosed,
    analysisError: p.analysisError,
    hasThumb: p.hasThumb,
    thumbUrl,
    probabilities: p.probabilities,
    flags: p.flags,
    primaryCategory: p.primaryCategory,
    effectiveCategory,
    modelVersion: p.modelVersion,
    decision: {
      status: p.decision.status,
      overriddenCategory: p.decision.overriddenCategory,
      starRating: p.decision.starRating ?? 0,
      colorLabel: p.decision.colorLabel ?? "none",
      updatedAt: p.decision.updatedAt ?? null,
    },
  };
}

async function toDetailItem(p: StoredLocalPhotoMeta): Promise<PhotoDetail> {
  const [card, originalUrl] = await Promise.all([toCardItem(p), resolveOriginalUrl(p)]);
  return {
    ...card,
    originalPath: p.filename,
    thumbPath: null,
    fileSize: p.fileSize,
    originalUrl,
    features: p.features,
    reasons: p.reasons,
    histogram: p.histogram,
    analyzedAt: p.analyzedAt,
  };
}

function computeGroupCounts(sessionId: string, photos: StoredLocalPhotoMeta[]): GroupCountsResponse {
  const groups: Record<GroupKey, number> = {
    all: photos.length,
    bagus: 0,
    blur: 0,
    off_center: 0,
    poor_quality: 0,
    overexposed: 0,
    underexposed: 0,
  };
  const decisions: Record<DecisionStatus, number> = {
    keep: 0,
    reject: 0,
    undecided: 0,
  };
  let analyzed = 0;
  const clusterSet = new Set<string>();
  let duplicatesCount = 0;
  let eyesClosedCount = 0;
  let starredCount = 0;

  for (const p of photos) {
    decisions[p.decision.status] = (decisions[p.decision.status] ?? 0) + 1;
    if (p.primaryCategory) analyzed++;
    const eff = (p.decision.overriddenCategory || p.primaryCategory) as GroupKey | null;
    if (eff && eff in groups) groups[eff]++;
    if (p.clusterId) {
      clusterSet.add(p.clusterId);
      if (!p.isClusterPick) duplicatesCount++;
    }
    if (p.eyesClosed) eyesClosedCount++;
    if ((p.decision.starRating ?? 0) > 0) starredCount++;
  }

  return {
    sessionId,
    total: photos.length,
    analyzed,
    groups,
    decisions,
    extras: {
      clustersCount: clusterSet.size,
      duplicatesCount,
      eyesClosedCount,
      starredCount,
    },
  };
}

function fileExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

export function isSupportedBrowserFile(filename: string): boolean {
  const ext = fileExtension(filename);
  return STANDARD_BROWSER_EXTS.has(ext) || RAW_EXTENSIONS.has(ext);
}

export async function checkEngineHealth(
  mode: EngineMode
): Promise<{ online: boolean; modelVersion: string; localOnly: boolean }> {
  if (mode === "browser") {
    return {
      online: true,
      modelVersion: getActiveBrowserModelVersion(),
      localOnly: true,
    };
  }
  try {
    const h = await remoteApi.getHealth();
    return { online: true, modelVersion: h.modelVersion, localOnly: h.localOnly };
  } catch {
    return { online: false, modelVersion: "offline", localOnly: true };
  }
}

export async function listSessions(mode: EngineMode): Promise<SessionRecord[]> {
  if (mode === "fastapi") {
    const res = await remoteApi.listSessions();
    return res.sessions.map((s) => ({ ...s, engine: "fastapi" }));
  }
  return idbListSessions();
}

export async function createSession(
  mode: EngineMode,
  name?: string,
  initialSettings?: Partial<SessionSettings>,
  usesFolderHandles = false
): Promise<SessionRecord> {
  if (mode === "fastapi") {
    const s = await remoteApi.createSession(initialSettings, name);
    return { ...s, engine: "fastapi" };
  }
  return idbCreateSession(name, initialSettings, usesFolderHandles);
}

export async function getSession(mode: EngineMode, sessionId: string): Promise<SessionRecord | null> {
  if (mode === "fastapi") {
    try {
      const s = await remoteApi.getSession(sessionId);
      return { ...s, engine: "fastapi" };
    } catch {
      return null;
    }
  }
  return idbGetSession(sessionId);
}

export async function deleteSession(mode: EngineMode, sessionId: string): Promise<void> {
  revokeAllObjectUrls();
  if (mode === "fastapi") {
    await remoteApi.deleteSession(sessionId);
    return;
  }
  await idbDeleteSession(sessionId);
}

export async function ingestFiles(
  mode: EngineMode,
  sessionId: string,
  files: File[],
  exifHints?: Map<string, string>
): Promise<UploadBatchResult> {
  if (mode === "fastapi") {
    return remoteApi.uploadPhotosChunk(sessionId, files);
  }

  const session = await idbGetSession(sessionId);
  if (!session) throw new Error("Sesi tidak ditemukan.");

  const accepted: UploadBatchResult["accepted"] = [];
  const rejected: UploadBatchResult["rejected"] = [];
  const metasToInsert: StoredLocalPhotoMeta[] = [];
  const blobsToInsert: StoredLocalPhotoBlobs[] = [];
  const now = new Date().toISOString();

  // Single-decode architecture: validate extension & non-empty here; decode ONCE during analysis!
  for (const file of files) {
    const ext = fileExtension(file.name);
    if (ext === ".heic") {
      rejected.push({
        filename: file.name,
        reason: "Format HEIC membutuhkan Mode Python FastAPI (pillow-heif) atau konversi ke JPG/RAW.",
      });
      continue;
    }
    if (!isSupportedBrowserFile(file.name)) {
      rejected.push({
        filename: file.name,
        reason: `Format '${ext || "tanpa ekstensi"}' tidak didukung. Gunakan JPG, PNG, WebP, atau RAW (CR2/CR3/NEF/ARW/DNG/RAF).`,
      });
      continue;
    }
    if (file.size === 0) {
      rejected.push({ filename: file.name, reason: "File kosong (0 byte)." });
      continue;
    }

    const photoId = generatePhotoId();
    metasToInsert.push({
      id: photoId,
      sessionId,
      filename: file.name,
      width: 0,
      height: 0,
      fileSize: file.size,
      exifSummary: exifHints?.get(file.name) ?? "",
      capturedAt: file.lastModified ? new Date(file.lastModified).toISOString() : null,
      dhash: null,
      clusterId: null,
      clusterSize: 1,
      isClusterPick: true,
      qualityScore: 0,
      faces: [],
      eyesClosed: false,
      analysisError: null,
      hasThumb: false,
      probabilities: {},
      flags: {},
      primaryCategory: null,
      modelVersion: null,
      features: {},
      reasons: {},
      histogram: [],
      analyzedAt: null,
      createdAt: now,
      decision: {
        status: "undecided",
        overriddenCategory: null,
        starRating: 0,
        colorLabel: "none",
        updatedAt: null,
      },
    });
    blobsToInsert.push({
      id: photoId,
      sessionId,
      originalBlob: file,
      fileHandle: null,
      thumbBlob: null,
    });
    accepted.push({ id: photoId, filename: file.name, width: 0, height: 0, fileSize: file.size });
  }

  await Promise.all([idbPutPhotoMetasBatch(metasToInsert), idbPutPhotoBlobsBatch(blobsToInsert)]);
  await idbPutSession({ ...session, totalPhotos: session.totalPhotos + accepted.length });

  return {
    sessionId,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    accepted,
    rejected,
  };
}

/**
 * Zero-copy local folder ingest via File System Access API (Chrome/Edge desktop).
 * Stores lightweight FileSystemFileHandles instead of duplicating gigabytes into IndexedDB!
 */
export async function ingestFolderHandles(
  sessionId: string,
  entries: Array<{ handle: FileSystemFileHandle; filename: string; size: number; lastModified: number }>
): Promise<UploadBatchResult> {
  const session = await idbGetSession(sessionId);
  if (!session) throw new Error("Sesi tidak ditemukan.");

  const accepted: UploadBatchResult["accepted"] = [];
  const rejected: UploadBatchResult["rejected"] = [];
  const metasToInsert: StoredLocalPhotoMeta[] = [];
  const blobsToInsert: StoredLocalPhotoBlobs[] = [];
  const now = new Date().toISOString();

  for (const item of entries) {
    if (!isSupportedBrowserFile(item.filename)) {
      rejected.push({
        filename: item.filename,
        reason: "Format file tidak didukung untuk culling browser.",
      });
      continue;
    }
    if (item.size === 0) {
      rejected.push({ filename: item.filename, reason: "File kosong (0 byte)." });
      continue;
    }

    const photoId = generatePhotoId();
    metasToInsert.push({
      id: photoId,
      sessionId,
      filename: item.filename,
      width: 0,
      height: 0,
      fileSize: item.size,
      exifSummary: "",
      capturedAt: item.lastModified ? new Date(item.lastModified).toISOString() : null,
      dhash: null,
      clusterId: null,
      clusterSize: 1,
      isClusterPick: true,
      qualityScore: 0,
      faces: [],
      eyesClosed: false,
      analysisError: null,
      hasThumb: false,
      probabilities: {},
      flags: {},
      primaryCategory: null,
      modelVersion: null,
      features: {},
      reasons: {},
      histogram: [],
      analyzedAt: null,
      createdAt: now,
      decision: {
        status: "undecided",
        overriddenCategory: null,
        starRating: 0,
        colorLabel: "none",
        updatedAt: null,
      },
    });
    blobsToInsert.push({
      id: photoId,
      sessionId,
      originalBlob: null,
      fileHandle: item.handle,
      thumbBlob: null,
    });
    accepted.push({ id: photoId, filename: item.filename, width: 0, height: 0, fileSize: item.size });
  }

  await Promise.all([idbPutPhotoMetasBatch(metasToInsert), idbPutPhotoBlobsBatch(blobsToInsert)]);
  await idbPutSession({
    ...session,
    usesFolderHandles: true,
    totalPhotos: session.totalPhotos + accepted.length,
  });

  return {
    sessionId,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    accepted,
    rejected,
  };
}

async function runBrowserDuplicateClustering(
  sessionId: string,
  settings: SessionSettings,
  applyAutoPickDecisions: boolean
): Promise<void> {
  const metas = await idbListSessionPhotoMetas(sessionId);
  const validMetas = metas.filter((m) => Boolean(m.primaryCategory) && !m.analysisError);
  if (validMetas.length === 0) return;

  const dupThreshold = settings.duplicateThreshold ?? 10;
  const assignments = clusterDuplicatesAndAutoPick(validMetas, dupThreshold);
  const isAutomated = (settings.cullingMode ?? "automated") === "automated";
  const now = new Date().toISOString();

  const updated: StoredLocalPhotoMeta[] = [];
  for (const m of validMetas) {
    const asgn = assignments.get(m.id);
    if (!asgn) continue;

    let nextDecision = m.decision;
    // In AI Automated mode, auto-select/reject cluster members ONLY on undecided photos
    // (never overwrites photographer's manual Keep/Reject choices!)
    if (applyAutoPickDecisions && isAutomated && m.decision.status === "undecided") {
      if (asgn.clusterId) {
        // This photo is part of a burst/duplicate cluster
        if (asgn.isClusterPick && !m.eyesClosed) {
          // Best-scoring frame in the cluster → Keep (even if defect category, let photographer decide final)
          nextDecision = {
            ...m.decision,
            status: "keep",
            starRating: m.decision.starRating || (asgn.qualityScore >= 78 ? 4 : 3),
            colorLabel: m.decision.colorLabel === "none" ? "green" : m.decision.colorLabel,
            updatedAt: now,
          };
        } else {
          // Non-winning duplicate → always Reject to surface only the best pick
          nextDecision = {
            ...m.decision,
            status: "reject",
            colorLabel: m.decision.colorLabel === "none" ? "red" : m.decision.colorLabel,
            updatedAt: now,
          };
        }
      } else {
        // Singleton photo (no cluster) — apply normal quality-based auto decisions
        const isCleanSingle =
          m.primaryCategory === "bagus" &&
          !m.eyesClosed;
        if (isCleanSingle) {
          nextDecision = {
            ...m.decision,
            status: "keep",
            starRating: m.decision.starRating || (asgn.qualityScore >= 78 ? 4 : 3),
            colorLabel: m.decision.colorLabel === "none" ? "green" : m.decision.colorLabel,
            updatedAt: now,
          };
        } else if (m.eyesClosed || (m.probabilities.blur ?? 0) >= (settings.thresholds.blur + 0.12)) {
          nextDecision = {
            ...m.decision,
            status: "reject",
            colorLabel: m.decision.colorLabel === "none" ? "red" : m.decision.colorLabel,
            updatedAt: now,
          };
        }
      }
    }

    updated.push({
      ...m,
      clusterId: asgn.clusterId,
      clusterSize: asgn.clusterSize,
      isClusterPick: asgn.isClusterPick,
      qualityScore: asgn.qualityScore,
      decision: nextDecision,
    });
  }

  await idbPutPhotoMetasBatch(updated);
}

export async function startAnalysis(mode: EngineMode, sessionId: string): Promise<void> {
  if (mode === "fastapi") {
    await remoteApi.triggerAnalysis(sessionId, false);
    return;
  }

  const session = await idbGetSession(sessionId);
  if (!session) throw new Error("Sesi tidak ditemukan.");

  const metas = await idbListSessionPhotoMetas(sessionId);
  const pending = metas.filter((p) => !p.primaryCategory && !p.analysisError);
  const alreadyDone = metas.length - pending.length;

  activeJobs.set(sessionId, {
    status: "running",
    total: metas.length,
    processed: alreadyDone,
    errorMessage: null,
  });
  await idbPutSession({
    ...session,
    status: "running",
    totalPhotos: metas.length,
    processedPhotos: alreadyDone,
    errorMessage: null,
  });

  void (async () => {
    let processed = alreadyDone;
    try {
      for (const photo of pending) {
        try {
          const blobs = await idbGetPhotoBlobs(photo.id);
          const origBlob = await idbResolveOriginalBlob(blobs);
          if (!origBlob) throw new Error("File sumber tidak dapat diakses.");

          const res = await analyzeImageInBrowser(origBlob, session.settings, photo.filename);
          await idbPutPhotoThumb(photo.id, res.thumbBlob);
          // Warm thumb cache immediately so progress feed renders cleanly
          cacheUrlWithLru(thumbUrlCache, photo.id, res.thumbBlob, MAX_THUMB_URL_CACHE);

          const updated: StoredLocalPhotoMeta = {
            ...photo,
            width: res.width,
            height: res.height,
            exifSummary: res.exifSummary || photo.exifSummary,
            capturedAt: res.capturedAt || photo.capturedAt,
            dhash: res.dhash,
            faces: res.faces,
            eyesClosed: res.eyesClosed,
            hasThumb: true,
            analysisError: null,
            probabilities: res.evaluation.probabilities,
            flags: res.evaluation.flags,
            primaryCategory: res.evaluation.primaryCategory,
            modelVersion: res.modelVersion,
            features: res.features,
            reasons: res.evaluation.reasons,
            histogram: res.histogram,
            analyzedAt: new Date().toISOString(),
          };
          await idbPutPhotoMeta(updated);
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "File rusak atau tidak dapat didekode.";
          await idbPutPhotoMeta({
            ...photo,
            analysisError: errMsg,
            analyzedAt: new Date().toISOString(),
          });
        }
        processed++;
        activeJobs.set(sessionId, {
          status: "running",
          total: metas.length,
          processed,
          errorMessage: null,
        });
        await new Promise((r) => setTimeout(r, 0));
      }

      // Run Duplicate / Burst Clustering + AI Auto-Pick
      await runBrowserDuplicateClustering(sessionId, session.settings, true);

      const latest = await idbGetSession(sessionId);
      if (latest) {
        await idbPutSession({
          ...latest,
          status: "completed",
          totalPhotos: metas.length,
          processedPhotos: metas.length,
        });
      }
      activeJobs.set(sessionId, {
        status: "completed",
        total: metas.length,
        processed: metas.length,
        errorMessage: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analisis lokal gagal.";
      activeJobs.set(sessionId, {
        status: "failed",
        total: metas.length,
        processed,
        errorMessage: msg,
      });
    }
  })();
}

export async function createAndRunDemoShoot(
  mode: EngineMode,
  initialSettings?: Partial<SessionSettings>
): Promise<SessionRecord> {
  const demoItems = await fetchDemoShootFiles();
  const session = await createSession(mode, "Demo Shoot — Editorial Studio (12 Foto)", initialSettings);
  const files = demoItems.map((d) => d.file);
  const hints = new Map(demoItems.map((d) => [d.file.name, d.exifHint]));
  await ingestFiles(mode, session.id, files, hints);
  await startAnalysis(mode, session.id);
  const refreshed = await getSession(mode, session.id);
  return refreshed ?? session;
}

export async function getProgress(mode: EngineMode, sessionId: string): Promise<ProgressResponse> {
  if (mode === "fastapi") {
    const res = await remoteApi.getProgress(sessionId);
    return {
      ...res,
      recentThumbs: res.recentThumbs.map((t) => ({
        ...t,
        thumbUrl: t.thumbUrl ? remoteApi.mediaUrl(t.thumbUrl) : null,
      })),
    };
  }

  // Fast metadata-only read (ZERO binary originalBlobs touched!)
  const [session, metas] = await Promise.all([
    idbGetSession(sessionId),
    idbListSessionPhotoMetas(sessionId),
  ]);
  const mem = activeJobs.get(sessionId);

  const total = mem?.total ?? session?.totalPhotos ?? metas.length;
  const analyzedPhotos = metas.filter((p) => Boolean(p.primaryCategory));
  const processed = mem?.processed ?? analyzedPhotos.length;
  const status = mem?.status ?? session?.status ?? "completed";
  const percent = total > 0 ? Math.min(100, Math.round((processed / total) * 1000) / 10) : 100;

  const recentSlice = analyzedPhotos
    .sort((a, b) => ((b.analyzedAt ?? "") > (a.analyzedAt ?? "") ? 1 : -1))
    .slice(0, 24);

  const recentThumbs = await Promise.all(
    recentSlice.map(async (p) => ({
      id: p.id,
      filename: p.filename,
      thumbUrl: await resolveThumbUrl(p.id, p.hasThumb),
      primaryCategory: p.decision.overriddenCategory || p.primaryCategory || "bagus",
      flags: p.flags,
      decisionStatus: p.decision.status,
    }))
  );

  return {
    sessionId,
    status,
    total,
    processed,
    percent,
    errorMessage: mem?.errorMessage ?? session?.errorMessage ?? null,
    modelVersion: getActiveBrowserModelVersion(),
    recentThumbs,
  };
}

export async function getGroups(mode: EngineMode, sessionId: string): Promise<GroupCountsResponse> {
  if (mode === "fastapi") {
    return remoteApi.getGroups(sessionId);
  }
  const metas = await idbListSessionPhotoMetas(sessionId);
  return computeGroupCounts(sessionId, metas);
}

export interface ListPhotosParams {
  group?: GroupKey;
  decision?: DecisionStatus | "all";
  page?: number;
  pageSize?: number;
  minStars?: number;
  colorLabel?: ColorLabel | "all";
  search?: string;
  sortBy?: SortMode;
  specialFilter?: "all" | "ai_picks" | "duplicates" | "eyes_closed";
}

export async function listPhotos(
  mode: EngineMode,
  sessionId: string,
  params: ListPhotosParams = {}
): Promise<PaginatedPhotosResponse> {
  if (mode === "fastapi") {
    const res = await remoteApi.listSessionPhotos(sessionId, params);
    return {
      ...res,
      items: res.items.map((item) => ({
        ...item,
        thumbUrl: item.thumbUrl ? remoteApi.mediaUrl(item.thumbUrl) : null,
      })),
    };
  }

  const all = await idbListSessionPhotoMetas(sessionId);
  const group = params.group ?? "all";
  const decision = params.decision ?? "all";
  const pageSize = params.pageSize ?? 60;
  const minStars = params.minStars ?? 0;
  const colorLabel = params.colorLabel ?? "all";
  const search = (params.search ?? "").trim().toLowerCase();
  const sortBy = params.sortBy ?? "filename";
  const special = params.specialFilter ?? "all";

  const filtered = all.filter((p) => {
    const eff = p.decision.overriddenCategory || p.primaryCategory || (p.analysisError ? "error" : "pending");
    if (group !== "all" && eff !== group) return false;
    if (decision !== "all" && p.decision.status !== decision) return false;
    if (minStars > 0 && (p.decision.starRating ?? 0) < minStars) return false;
    if (colorLabel !== "all" && (p.decision.colorLabel ?? "none") !== colorLabel) return false;
    if (special === "ai_picks" && !p.isClusterPick) return false;
    if (special === "duplicates" && !p.clusterId) return false;
    if (special === "eyes_closed" && !p.eyesClosed) return false;
    if (search) {
      const hay = `${p.filename} ${p.exifSummary}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (sortBy === "time") {
      const ta = a.capturedAt || a.createdAt;
      const tb = b.capturedAt || b.createdAt;
      return ta.localeCompare(tb) || a.filename.localeCompare(b.filename);
    }
    if (sortBy === "sharpness") {
      return (b.features.laplacian_var_subject ?? 0) - (a.features.laplacian_var_subject ?? 0);
    }
    if (sortBy === "score") {
      return (b.qualityScore ?? 0) - (a.qualityScore ?? 0);
    }
    if (sortBy === "stars") {
      return (b.decision.starRating ?? 0) - (a.decision.starRating ?? 0) || a.filename.localeCompare(b.filename);
    }
    if (sortBy === "cluster") {
      const ca = a.clusterId || "zzz";
      const cb = b.clusterId || "zzz";
      if (ca !== cb) return ca.localeCompare(cb);
      return Number(b.isClusterPick) - Number(a.isClusterPick) || b.qualityScore - a.qualityScore;
    }
    return a.filename.localeCompare(b.filename);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  // Clamp page cleanly (Fixes Audit Bug #3 — prevents stranding on empty page!)
  const safePage = Math.max(1, Math.min(params.page ?? 1, totalPages));
  const start = (safePage - 1) * pageSize;
  const slice = await Promise.all(filtered.slice(start, start + pageSize).map(toCardItem));

  return {
    items: slice,
    total: filtered.length,
    page: safePage,
    pageSize,
    totalPages,
  };
}

/** Fetch all photos belonging to a specific duplicate/burst cluster (for Survey Mode `N`). */
export async function listClusterPhotos(
  mode: EngineMode,
  sessionId: string,
  clusterId: string
): Promise<PhotoCardItem[]> {
  if (mode === "fastapi") {
    const res = await listPhotos(mode, sessionId, { page: 1, pageSize: 200, sortBy: "cluster" });
    return res.items.filter((i) => i.clusterId === clusterId);
  }
  const all = await idbListSessionPhotoMetas(sessionId);
  const matching = all
    .filter((p) => p.clusterId === clusterId)
    .sort((a, b) => Number(b.isClusterPick) - Number(a.isClusterPick) || b.qualityScore - a.qualityScore);
  return Promise.all(matching.map(toCardItem));
}

/** Swap the AI Pick inside a duplicate cluster to the photographer's preferred frame (`S` in Survey Mode). */
export async function swapClusterPick(
  mode: EngineMode,
  sessionId: string,
  clusterId: string,
  newPickPhotoId: string
): Promise<void> {
  if (mode === "fastapi") {
    const members = await listClusterPhotos(mode, sessionId, clusterId);
    await Promise.all(
      members.map((m) =>
        patchDecision(mode, m.id, { status: m.id === newPickPhotoId ? "keep" : "undecided" })
      )
    );
    return;
  }

  const all = await idbListSessionPhotoMetas(sessionId);
  const now = new Date().toISOString();
  const changed: StoredLocalPhotoMeta[] = [];
  for (const p of all) {
    if (p.clusterId !== clusterId) continue;
    const isNew = p.id === newPickPhotoId;
    changed.push({
      ...p,
      isClusterPick: isNew,
      decision: {
        ...p.decision,
        status: isNew ? "keep" : p.decision.status === "keep" ? "undecided" : p.decision.status,
        updatedAt: now,
      },
    });
  }
  await idbPutPhotoMetasBatch(changed);
}

export async function getPhotoDetail(mode: EngineMode, photoId: string): Promise<PhotoDetail> {
  if (mode === "fastapi") {
    const d = await remoteApi.getPhotoDetail(photoId);
    return {
      ...d,
      thumbUrl: d.thumbUrl ? remoteApi.mediaUrl(d.thumbUrl) : null,
      originalUrl: remoteApi.mediaUrl(d.originalUrl) ?? "",
    };
  }
  const found = await idbGetPhotoMeta(photoId);
  if (!found) throw new Error("Foto tidak ditemukan di penyimpanan lokal.");
  return toDetailItem(found);
}

export async function patchDecision(
  mode: EngineMode,
  photoId: string,
  payload: {
    status?: DecisionStatus;
    overriddenCategory?: Exclude<GroupKey, "all"> | null;
    clearOverride?: boolean;
    starRating?: number;
    colorLabel?: ColorLabel;
  }
): Promise<PhotoDetail> {
  if (mode === "fastapi") {
    const d = await remoteApi.patchPhotoDecision(photoId, payload);
    return {
      ...d,
      thumbUrl: d.thumbUrl ? remoteApi.mediaUrl(d.thumbUrl) : null,
      originalUrl: remoteApi.mediaUrl(d.originalUrl) ?? "",
    };
  }
  const updated = await idbUpdatePhotoDecision(photoId, payload);
  if (!updated) throw new Error("Foto tidak ditemukan.");
  return toDetailItem(updated);
}

export async function bulkDecisions(
  mode: EngineMode,
  sessionId: string,
  payload: {
    photoIds?: string[];
    group?: GroupKey;
    status?: DecisionStatus;
    overriddenCategory?: Exclude<GroupKey, "all">;
    ignoreFlags?: boolean;
    starRating?: number;
    colorLabel?: ColorLabel;
    onlyUndecided?: boolean;
  }
): Promise<{ updatedCount: number; groups: GroupCountsResponse }> {
  if (mode === "fastapi") {
    const res = await remoteApi.bulkUpdateDecisions(sessionId, payload);
    return { updatedCount: res.updatedCount, groups: res.groups };
  }

  const metas = await idbListSessionPhotoMetas(sessionId);
  const idSet = payload.photoIds !== undefined ? new Set(payload.photoIds) : null;
  const now = new Date().toISOString();
  const changed: StoredLocalPhotoMeta[] = [];

  for (const p of metas) {
    const eff = p.decision.overriddenCategory || p.primaryCategory || "pending";
    const match =
      idSet !== null
        ? idSet.has(p.id)
        : payload.group
          ? payload.group === "all" || eff === payload.group
          : false;
    if (!match) continue;
    if (payload.onlyUndecided && p.decision.status !== "undecided") continue;

    changed.push({
      ...p,
      decision: {
        status: payload.status ?? p.decision.status,
        overriddenCategory: payload.ignoreFlags
          ? "bagus"
          : payload.overriddenCategory !== undefined
            ? payload.overriddenCategory
            : p.decision.overriddenCategory,
        starRating: payload.starRating !== undefined ? payload.starRating : (p.decision.starRating ?? 0),
        colorLabel: payload.colorLabel !== undefined ? payload.colorLabel : (p.decision.colorLabel ?? "none"),
        updatedAt: now,
      },
    });
  }

  await idbPutPhotoMetasBatch(changed);
  const refreshed = await idbListSessionPhotoMetas(sessionId);
  return { updatedCount: changed.length, groups: computeGroupCounts(sessionId, refreshed) };
}

export async function applySettingsAndReanalyze(
  mode: EngineMode,
  sessionId: string,
  settings: SessionSettings
): Promise<{ session: SessionRecord; reanalyzedCount: number; groups: GroupCountsResponse }> {
  if (mode === "fastapi") {
    return remoteApi.updateSessionSettings(sessionId, settings);
  }

  const updatedSession = await idbUpdateSessionSettings(sessionId, settings);
  if (!updatedSession) throw new Error("Sesi tidak ditemukan.");

  const metas = await idbListSessionPhotoMetas(sessionId);
  const updatedMetas: StoredLocalPhotoMeta[] = [];

  for (const p of metas) {
    if (!p.features || Object.keys(p.features).length === 0) continue;
    const ev = evaluateFeatures(p.features, settings.thresholds, settings.compositionMode, p.faces);
    updatedMetas.push({
      ...p,
      probabilities: ev.probabilities,
      flags: ev.flags,
      primaryCategory: ev.primaryCategory,
      reasons: ev.reasons,
      modelVersion: ev.modelVersion,
      analyzedAt: new Date().toISOString(),
    });
  }

  await idbPutPhotoMetasBatch(updatedMetas);
  await runBrowserDuplicateClustering(sessionId, settings, false);
  const refreshed = await idbListSessionPhotoMetas(sessionId);
  return {
    session: updatedSession,
    reanalyzedCount: updatedMetas.length,
    groups: computeGroupCounts(sessionId, refreshed),
  };
}

export async function exportSessionZip(
  mode: EngineMode,
  sessionId: string,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  if (mode === "fastapi") {
    await remoteApi.downloadRemoteZip(`/sessions/${sessionId}/export`, `picksel_export_${sessionId}.zip`);
    return;
  }
  const metas = await idbListSessionPhotoMetas(sessionId);
  await exportKeptPhotosLocally(sessionId, metas, onProgress);
}

export async function exportSessionXmpZip(mode: EngineMode, sessionId: string): Promise<void> {
  if (mode === "fastapi") {
    await remoteApi.downloadRemoteZip(
      `/sessions/${sessionId}/export-xmp`,
      `picksel_lightroom_xmp_${sessionId}.zip`
    );
    return;
  }
  const metas = await idbListSessionPhotoMetas(sessionId);
  await exportXmpSidecarsZipLocally(sessionId, metas);
}

export async function exportSessionXmpToFolder(
  sessionId: string,
  onProgress?: (done: number, total: number) => void
): Promise<{ count: number; folderName: string }> {
  const metas = await idbListSessionPhotoMetas(sessionId);
  return writeXmpSidecarsToLocalFolder(metas, onProgress);
}

export async function copySessionKeptToFolder(
  sessionId: string,
  onProgress?: (done: number, total: number) => void
): Promise<{ count: number; folderName: string }> {
  const metas = await idbListSessionPhotoMetas(sessionId);
  return copyKeptPhotosToLocalFolder(metas, onProgress);
}

export function getDefaultSettings(): SessionSettings {
  return {
    ...DEFAULT_SESSION_SETTINGS,
    thresholds: { ...DEFAULT_SESSION_SETTINGS.thresholds },
  };
}
