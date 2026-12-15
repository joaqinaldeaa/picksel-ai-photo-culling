import type {
  ColorLabel,
  DecisionStatus,
  GroupCountsResponse,
  GroupKey,
  PaginatedPhotosResponse,
  PhotoDetail,
  ProgressResponse,
  SessionRecord,
  SessionSettings,
  SortMode,
  UploadBatchResult,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://127.0.0.1:8000";

export function mediaUrl(path: string | null): string | null {
  if (!path) return null;
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("blob:") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

async function parseErrorMessage(res: Response): Promise<string> {
  let message = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") message = body.detail;
  } catch {
    // Fallback to HTTP status text
  }
  return message;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as T;
}

export function getHealth(): Promise<{ status: string; modelVersion: string; localOnly: boolean }> {
  return apiFetch("/health");
}

export function createSession(
  settings?: Partial<SessionSettings>,
  name?: string
): Promise<SessionRecord> {
  const body = settings || name ? { ...(settings ?? {}), ...(name ? { name } : {}) } : undefined;
  return apiFetch("/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function listSessions(): Promise<{ sessions: SessionRecord[] }> {
  return apiFetch("/sessions");
}

export function getSession(sessionId: string): Promise<SessionRecord> {
  return apiFetch(`/sessions/${sessionId}`);
}

export function deleteSession(sessionId: string): Promise<{ deleted: boolean; sessionId: string }> {
  return apiFetch(`/sessions/${sessionId}`, { method: "DELETE" });
}

export async function uploadPhotosChunk(
  sessionId: string,
  files: File[]
): Promise<UploadBatchResult> {
  const form = new FormData();
  for (const f of files) {
    form.append("files", f, f.name);
  }
  const res = await fetch(`${API_BASE_URL}/sessions/${sessionId}/photos`, {
    method: "POST",
    body: form,
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as UploadBatchResult;
}

export function triggerAnalysis(
  sessionId: string,
  force = false
): Promise<{ sessionId: string; started: boolean; status: string; modelVersion: string }> {
  return apiFetch(`/sessions/${sessionId}/analyze?force=${force ? "true" : "false"}`, {
    method: "POST",
  });
}

export function getProgress(sessionId: string): Promise<ProgressResponse> {
  return apiFetch(`/sessions/${sessionId}/progress`);
}

export function getGroups(sessionId: string): Promise<GroupCountsResponse> {
  return apiFetch(`/sessions/${sessionId}/groups`);
}

export function listSessionPhotos(
  sessionId: string,
  params: {
    group?: GroupKey;
    decision?: DecisionStatus | "all";
    page?: number;
    pageSize?: number;
    minStars?: number;
    colorLabel?: ColorLabel | "all";
    search?: string;
    sortBy?: SortMode;
  } = {}
): Promise<PaginatedPhotosResponse> {
  const qs = new URLSearchParams();
  if (params.group) qs.set("group", params.group);
  if (params.decision && params.decision !== "all") qs.set("decision", params.decision);
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 60));
  if (params.minStars && params.minStars > 0) qs.set("min_stars", String(params.minStars));
  if (params.colorLabel && params.colorLabel !== "all") qs.set("color_label", params.colorLabel);
  if (params.search && params.search.trim()) qs.set("search", params.search.trim());
  if (params.sortBy) qs.set("sort_by", params.sortBy);
  return apiFetch(`/sessions/${sessionId}/photos?${qs.toString()}`);
}

export function getPhotoDetail(photoId: string): Promise<PhotoDetail> {
  return apiFetch(`/photos/${photoId}`);
}

export function patchPhotoDecision(
  photoId: string,
  payload: {
    status?: DecisionStatus;
    overriddenCategory?: Exclude<GroupKey, "all"> | null;
    clearOverride?: boolean;
    starRating?: number;
    colorLabel?: ColorLabel;
  }
): Promise<PhotoDetail> {
  return apiFetch(`/photos/${photoId}/decision`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function bulkUpdateDecisions(
  sessionId: string,
  payload: {
    photoIds?: string[];
    group?: GroupKey;
    status?: DecisionStatus;
    overriddenCategory?: Exclude<GroupKey, "all">;
    ignoreFlags?: boolean;
    starRating?: number;
    colorLabel?: ColorLabel;
  }
): Promise<{ sessionId: string; updatedCount: number; groups: GroupCountsResponse }> {
  return apiFetch(`/sessions/${sessionId}/decisions/bulk`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateSessionSettings(
  sessionId: string,
  settings: SessionSettings
): Promise<{ session: SessionRecord; reanalyzedCount: number; groups: GroupCountsResponse }> {
  return apiFetch(`/sessions/${sessionId}/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
}

export async function downloadRemoteZip(path: string, fallbackFilename: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15_000);
}
