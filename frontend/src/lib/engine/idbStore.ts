import {
  DEFAULT_SESSION_SETTINGS,
  type ColorLabel,
  type DecisionStatus,
  type DefectCategory,
  type FaceBox,
  type GroupKey,
  type PhotoDecision,
  type SessionRecord,
  type SessionSettings,
} from "../types";

/**
 * Split-Store IndexedDB Architecture (Fixes Audit Finding #1 — Anti-OOM):
 *
 *  - ``sessions``    : lightweight session metadata
 *  - ``photo_meta``  : lightweight JSON metadata ONLY (ZERO Blobs -> 3,000 photos read in <15ms!)
 *  - ``photo_blobs`` : binary thumbBlob + originalBlob OR zero-copy FileSystemFileHandle,
 *                      fetched individually by photoId only when needed!
 */
const DB_NAME = "picksel_studio_local_v3";
const DB_VERSION = 1;
const SESSIONS_STORE = "sessions";
const PHOTO_META_STORE = "photo_meta";
const PHOTO_BLOBS_STORE = "photo_blobs";

export interface StoredLocalPhotoMeta {
  id: string;
  sessionId: string;
  filename: string;
  width: number;
  height: number;
  fileSize: number;
  exifSummary: string;
  capturedAt: string | null;
  dhash: string | null;
  clusterId: string | null;
  clusterSize: number;
  isClusterPick: boolean;
  qualityScore: number;
  faces: FaceBox[];
  eyesClosed: boolean;
  analysisError: string | null;
  hasThumb: boolean;
  probabilities: Partial<Record<DefectCategory, number>>;
  flags: Partial<Record<DefectCategory, boolean>>;
  primaryCategory: Exclude<GroupKey, "all"> | null;
  modelVersion: string | null;
  features: Record<string, number>;
  reasons: Record<string, string>;
  histogram: number[];
  analyzedAt: string | null;
  createdAt: string;
  decision: PhotoDecision;
}

export interface StoredLocalPhotoBlobs {
  id: string;
  sessionId: string;
  originalBlob?: Blob | null;
  fileHandle?: FileSystemFileHandle | null;
  thumbBlob: Blob | null;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
        db.createObjectStore(SESSIONS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(PHOTO_META_STORE)) {
        const meta = db.createObjectStore(PHOTO_META_STORE, { keyPath: "id" });
        meta.createIndex("by_session", "sessionId", { unique: false });
      }
      if (!db.objectStoreNames.contains(PHOTO_BLOBS_STORE)) {
        const blobs = db.createObjectStore(PHOTO_BLOBS_STORE, { keyPath: "id" });
        blobs.createIndex("by_session", "sessionId", { unique: false });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // If browser closes the connection (e.g. version bump from another tab)
      // reset the promise so the next call re-opens cleanly.
      db.onclose = () => { dbPromise = null; };
      db.onerror = () => { dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error("Gagal membuka IndexedDB lokal."));
    };
    req.onblocked = () => {
      // Another tab holds an older version — reset and let the caller retry.
      dbPromise = null;
    };
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => {
      // Reset DB promise so the next caller re-opens; avoids "stuck" connection.
      dbPromise = null;
      reject(tx.error);
    };
    tx.onabort = () => {
      // Browser aborted the transaction (quota, lock contention, tab visibility).
      // Reset so the next openDb() call gets a fresh connection.
      dbPromise = null;
      reject(tx.error ?? new Error("Transaksi IndexedDB dibatalkan. Coba lagi."));
    };
  });
}

/** Wraps an IndexedDB operation with one automatic retry on transaction abort. */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("dibatalkan") || msg.includes("aborted") || msg.includes("QuotaExceeded")) {
      dbPromise = null; // force fresh connection
      return fn();     // retry once
    }
    throw err;
  }
}

function makeUuid(prefix = ""): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
  }
  return `${prefix}${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export async function idbCreateSession(
  name?: string,
  initialSettings?: Partial<SessionSettings>,
  usesFolderHandles = false
): Promise<SessionRecord> {
  const db = await openDb();
  const id = makeUuid();
  const record: SessionRecord = {
    id,
    name: name || `Sesi ${new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}`,
    createdAt: new Date().toISOString(),
    settings: {
      ...DEFAULT_SESSION_SETTINGS,
      ...(initialSettings ?? {}),
      thresholds: {
        ...DEFAULT_SESSION_SETTINGS.thresholds,
        ...(initialSettings?.thresholds ?? {}),
      },
    },
    status: "idle",
    totalPhotos: 0,
    processedPhotos: 0,
    errorMessage: null,
    engine: "browser",
    usesFolderHandles,
  };
  await withRetry(async () => {
    const tx = db.transaction(SESSIONS_STORE, "readwrite");
    tx.objectStore(SESSIONS_STORE).put(record);
    await txComplete(tx);
  });
  return record;
}

export async function idbListSessions(): Promise<SessionRecord[]> {
  const db = await openDb();
  const tx = db.transaction(SESSIONS_STORE, "readonly");
  const rows = await reqToPromise(tx.objectStore(SESSIONS_STORE).getAll() as IDBRequest<SessionRecord[]>);
  return rows.sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
}

export async function idbGetSession(sessionId: string): Promise<SessionRecord | null> {
  const db = await openDb();
  const tx = db.transaction(SESSIONS_STORE, "readonly");
  const found = await reqToPromise(
    tx.objectStore(SESSIONS_STORE).get(sessionId) as IDBRequest<SessionRecord | undefined>
  );
  return found ?? null;
}

export async function idbPutSession(session: SessionRecord): Promise<void> {
  return withRetry(async () => {
    const db = await openDb();
    const tx = db.transaction(SESSIONS_STORE, "readwrite");
    tx.objectStore(SESSIONS_STORE).put(session);
    await txComplete(tx);
  });
}

export async function idbDeleteSession(sessionId: string): Promise<void> {
  return withRetry(async () => {
    const db = await openDb();
    const tx = db.transaction([SESSIONS_STORE, PHOTO_META_STORE, PHOTO_BLOBS_STORE], "readwrite");
    tx.objectStore(SESSIONS_STORE).delete(sessionId);

    const metaIdx = tx.objectStore(PHOTO_META_STORE).index("by_session");
    const metaKeys = await reqToPromise(metaIdx.getAllKeys(sessionId));
    const metaStore = tx.objectStore(PHOTO_META_STORE);
    for (const key of metaKeys) metaStore.delete(key);

    const blobIdx = tx.objectStore(PHOTO_BLOBS_STORE).index("by_session");
    const blobKeys = await reqToPromise(blobIdx.getAllKeys(sessionId));
    const blobStore = tx.objectStore(PHOTO_BLOBS_STORE);
    for (const key of blobKeys) blobStore.delete(key);

    await txComplete(tx);
  });
}

export async function idbPutPhotoMeta(photo: StoredLocalPhotoMeta): Promise<void> {
  return withRetry(async () => {
    const db = await openDb();
    const tx = db.transaction(PHOTO_META_STORE, "readwrite");
    tx.objectStore(PHOTO_META_STORE).put(photo);
    await txComplete(tx);
  });
}

export async function idbPutPhotoMetasBatch(photos: StoredLocalPhotoMeta[]): Promise<void> {
  if (photos.length === 0) return;
  return withRetry(async () => {
    const db = await openDb();
    const tx = db.transaction(PHOTO_META_STORE, "readwrite");
    const store = tx.objectStore(PHOTO_META_STORE);
    for (const p of photos) store.put(p);
    await txComplete(tx);
  });
}

export async function idbPutPhotoBlobsBatch(blobs: StoredLocalPhotoBlobs[]): Promise<void> {
  if (blobs.length === 0) return;
  return withRetry(async () => {
    const db = await openDb();
    const tx = db.transaction(PHOTO_BLOBS_STORE, "readwrite");
    const store = tx.objectStore(PHOTO_BLOBS_STORE);
    for (const b of blobs) store.put(b);
    await txComplete(tx);
  });
}

export async function idbPutPhotoThumb(photoId: string, thumbBlob: Blob): Promise<void> {
  return withRetry(async () => {
    const db = await openDb();
    const tx = db.transaction(PHOTO_BLOBS_STORE, "readwrite");
    const store = tx.objectStore(PHOTO_BLOBS_STORE);
    const existing = await reqToPromise(store.get(photoId) as IDBRequest<StoredLocalPhotoBlobs | undefined>);
    if (existing) {
      store.put({ ...existing, thumbBlob });
    }
    await txComplete(tx);
  });
}

export async function idbGetPhotoMeta(photoId: string): Promise<StoredLocalPhotoMeta | null> {
  const db = await openDb();
  const tx = db.transaction(PHOTO_META_STORE, "readonly");
  const found = await reqToPromise(
    tx.objectStore(PHOTO_META_STORE).get(photoId) as IDBRequest<StoredLocalPhotoMeta | undefined>
  );
  return found ?? null;
}

export async function idbGetPhotoBlobs(photoId: string): Promise<StoredLocalPhotoBlobs | null> {
  const db = await openDb();
  const tx = db.transaction(PHOTO_BLOBS_STORE, "readonly");
  const found = await reqToPromise(
    tx.objectStore(PHOTO_BLOBS_STORE).get(photoId) as IDBRequest<StoredLocalPhotoBlobs | undefined>
  );
  return found ?? null;
}

export async function idbResolveOriginalBlob(blobs: StoredLocalPhotoBlobs | null): Promise<Blob | null> {
  if (!blobs) return null;
  if (blobs.originalBlob) return blobs.originalBlob;
  if (blobs.fileHandle) {
    try {
      return await blobs.fileHandle.getFile();
    } catch {
      return null;
    }
  }
  return null;
}

/** Fast metadata-only query (zero binary blobs loaded into memory). */
export async function idbListSessionPhotoMetas(sessionId: string): Promise<StoredLocalPhotoMeta[]> {
  const db = await openDb();
  const tx = db.transaction(PHOTO_META_STORE, "readonly");
  const idx = tx.objectStore(PHOTO_META_STORE).index("by_session");
  const rows = await reqToPromise(idx.getAll(sessionId) as IDBRequest<StoredLocalPhotoMeta[]>);
  return rows.sort((a, b) => a.filename.localeCompare(b.filename));
}

export async function idbUpdatePhotoDecision(
  photoId: string,
  patch: {
    status?: DecisionStatus;
    overriddenCategory?: Exclude<GroupKey, "all"> | null;
    clearOverride?: boolean;
    starRating?: number;
    colorLabel?: ColorLabel;
  }
): Promise<StoredLocalPhotoMeta | null> {
  const photo = await idbGetPhotoMeta(photoId);
  if (!photo) return null;
  const nextDecision: PhotoDecision = {
    status: patch.status ?? photo.decision.status,
    overriddenCategory: patch.clearOverride
      ? null
      : patch.overriddenCategory !== undefined
        ? patch.overriddenCategory
        : photo.decision.overriddenCategory,
    starRating: patch.starRating !== undefined ? patch.starRating : (photo.decision.starRating ?? 0),
    colorLabel: patch.colorLabel !== undefined ? patch.colorLabel : (photo.decision.colorLabel ?? "none"),
    updatedAt: new Date().toISOString(),
  };
  const updated: StoredLocalPhotoMeta = { ...photo, decision: nextDecision };
  await idbPutPhotoMeta(updated);
  return updated;
}

export async function idbUpdateSessionSettings(
  sessionId: string,
  settings: SessionSettings
): Promise<SessionRecord | null> {
  const session = await idbGetSession(sessionId);
  if (!session) return null;
  const updated: SessionRecord = { ...session, settings };
  await idbPutSession(updated);
  return updated;
}

export function generatePhotoId(): string {
  return makeUuid("p_");
}
