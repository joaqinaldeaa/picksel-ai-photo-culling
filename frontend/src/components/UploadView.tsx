"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  HardDrive,
  ImagePlus,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  applyStrictnessOffset,
  SHOOT_PRESETS,
  type CullingMode,
  type EngineMode,
  type SessionRecord,
  type SessionSettings,
  type ShootPreset,
  type StrictnessLevel,
} from "@/lib/types";
import {
  createAndRunDemoShoot,
  createSession,
  deleteSession,
  ingestFiles,
  ingestFolderHandles,
  isSupportedBrowserFile,
  startAnalysis,
} from "@/lib/engine/unifiedClient";

interface UploadViewProps {
  engineMode: EngineMode;
  sessions: SessionRecord[];
  onSessionReady: (session: SessionRecord) => void;
  onAnalysisStarted: (session: SessionRecord) => void;
  onResumeSession: (session: SessionRecord) => void;
  onSessionsChanged: () => void;
}

interface QueuedFile {
  id: string;
  file: File;
  status: "queued" | "uploaded" | "rejected";
  reason?: string;
}

/** Recursively extract files from DataTransferItemList (supports dragged folders!). */
async function extractDroppedFiles(items: DataTransferItemList): Promise<File[]> {
  const out: File[] = [];

  const readEntry = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      await new Promise<void>((resolve) => {
        (entry as FileSystemFileEntry).file(
          (f) => {
            out.push(f);
            resolve();
          },
          () => resolve()
        );
      });
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      await new Promise<void>((resolve) => {
        const readBatch = () => {
          reader.readEntries(
            async (entries) => {
              if (entries.length === 0) {
                resolve();
                return;
              }
              for (const child of entries) {
                await readEntry(child);
              }
              readBatch();
            },
            () => resolve()
          );
        };
        readBatch();
      });
    }
  };

  const entries: FileSystemEntry[] = [];
  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry?.();
    if (entry) entries.push(entry);
  }
  for (const e of entries) {
    await readEntry(e);
  }
  return out;
}

/** Recursively walk a FileSystemDirectoryHandle for Zero-Copy folder ingest. */
async function collectDirectoryHandles(
  dir: FileSystemDirectoryHandle
): Promise<Array<{ handle: FileSystemFileHandle; filename: string; size: number; lastModified: number }>> {
  const out: Array<{ handle: FileSystemFileHandle; filename: string; size: number; lastModified: number }> = [];
  const walk = async (handle: FileSystemDirectoryHandle) => {
    // @ts-expect-error FileSystemDirectoryHandle async iterator is standard in Chromium
    for await (const [, entry] of handle.entries()) {
      if (entry.kind === "file") {
        const fh = entry as FileSystemFileHandle;
        if (!isSupportedBrowserFile(fh.name)) continue;
        const file = await fh.getFile();
        out.push({
          handle: fh,
          filename: fh.name,
          size: file.size,
          lastModified: file.lastModified,
        });
      } else if (entry.kind === "directory") {
        await walk(entry as FileSystemDirectoryHandle);
      }
    }
  };
  await walk(dir);
  return out;
}

export function UploadView({
  engineMode,
  sessions,
  onSessionReady,
  onAnalysisStarted,
  onResumeSession,
  onSessionsChanged,
}: UploadViewProps) {
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [folderBusy, setFolderBusy] = useState(false);
  const [uploadStats, setUploadStats] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Aftershoot-style Pre-Cull Setup
  const [shootPreset, setShootPreset] = useState<Exclude<ShootPreset, "custom">>("wedding");
  const [cullingMode, setCullingMode] = useState<CullingMode>("automated");
  const [strictness, setStrictness] = useState<StrictnessLevel>("balanced");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const supportsZeroCopyDir =
    engineMode === "browser" &&
    typeof window !== "undefined" &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function";

  const buildInitialSettings = (): SessionSettings => {
    const preset = SHOOT_PRESETS[shootPreset];
    return {
      shootPreset,
      cullingMode,
      strictness,
      compositionMode: preset.compositionMode,
      duplicateThreshold: preset.duplicateThreshold,
      thresholds: applyStrictnessOffset(preset.thresholds, strictness),
    };
  };

  const addFiles = (files: FileList | File[]) => {
    const incoming = Array.from(files).map((file, idx) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${idx}`,
      file,
      status: "queued" as const,
    }));
    if (incoming.length === 0) return;
    setError(null);
    setQueue((prev) => [...prev, ...incoming]);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      const files = await extractDroppedFiles(e.dataTransfer.items);
      if (files.length > 0) {
        addFiles(files);
        return;
      }
    }
    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleZeroCopyFolderOpen = async () => {
    const picker = (
      window as unknown as { showDirectoryPicker?: (opts?: unknown) => Promise<FileSystemDirectoryHandle> }
    ).showDirectoryPicker;
    if (!picker) return;
    setFolderBusy(true);
    setError(null);
    try {
      const dirHandle = await picker({ mode: "read" });
      const entries = await collectDirectoryHandles(dirHandle);
      if (entries.length === 0) {
        setError(
          `Tidak ditemukan foto (JPG/PNG/WebP/RAW) di dalam folder "${dirHandle.name}".`
        );
        return;
      }
      const settings = buildInitialSettings();
      const session = await createSession("browser", `${dirHandle.name} (${entries.length} foto)`, settings, true);
      await ingestFolderHandles(session.id, entries);
      await startAnalysis("browser", session.id);
      onAnalysisStarted({ ...session, totalPhotos: entries.length, status: "running" });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Gagal membuka folder lokal.");
    } finally {
      setFolderBusy(false);
    }
  };

  const handleStartUploadAndAnalyze = async () => {
    if (queue.length === 0) return;
    setBusy(true);
    setError(null);
    setUploadStats({ done: 0, total: queue.length });

    try {
      const firstPath = (queue[0].file as File & { webkitRelativePath?: string }).webkitRelativePath;
      const folderName = firstPath?.includes("/") ? firstPath.split("/")[0] : undefined;
      const settings = buildInitialSettings();
      const session = await createSession(engineMode, folderName, settings);
      onSessionReady(session);

      const CHUNK_SIZE = 25;
      let acceptedTotal = 0;
      const nextQueue = [...queue];

      for (let i = 0; i < queue.length; i += CHUNK_SIZE) {
        const slice = queue.slice(i, i + CHUNK_SIZE);
        const result = await ingestFiles(
          engineMode,
          session.id,
          slice.map((q) => q.file)
        );
        acceptedTotal += result.acceptedCount;

        // Match rejected filenames carefully per chunk (avoids cross-folder basename collisions)
        const rejectedReasons = new Map<string, string[]>();
        for (const r of result.rejected) {
          const arr = rejectedReasons.get(r.filename) ?? [];
          arr.push(r.reason);
          rejectedReasons.set(r.filename, arr);
        }

        for (let j = 0; j < slice.length; j++) {
          const reasons = rejectedReasons.get(slice[j].file.name);
          if (reasons && reasons.length > 0) {
            const reason = reasons.shift();
            nextQueue[i + j] = { ...slice[j], status: "rejected", reason };
          } else {
            nextQueue[i + j] = { ...slice[j], status: "uploaded" };
          }
        }
        setQueue([...nextQueue]);
        setUploadStats({ done: Math.min(queue.length, i + slice.length), total: queue.length });
      }

      if (acceptedTotal === 0) {
        setError("Tidak ada file gambar valid yang berhasil diproses. Periksa format file Anda.");
        setBusy(false);
        return;
      }

      await startAnalysis(engineMode, session.id);
      onAnalysisStarted({ ...session, totalPhotos: acceptedTotal, status: "running" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setBusy(false);
    }
  };

  const handleDemoShoot = async () => {
    setDemoBusy(true);
    setError(null);
    try {
      const session = await createAndRunDemoShoot(engineMode, buildInitialSettings());
      onAnalysisStarted(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat Demo Shoot.");
    } finally {
      setDemoBusy(false);
    }
  };

  const handleDeleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (!window.confirm("Hapus sesi ini dari penyimpanan lokal Picksel? File asli di komputer Anda tidak ikut terhapus.")) {
      return;
    }
    try {
      await deleteSession(engineMode, sessionId);
      onSessionsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus sesi.");
    }
  };

  const activePreset = SHOOT_PRESETS[shootPreset];

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Left Editorial Pitch & Aftershoot Pre-Cull Setup */}
        <div className="space-y-6">
          <div className="space-y-3">
            <span className="inline-block font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion-600">
              AI Photo Culling · 100% Lokal di Perangkat
            </span>
            <h1 className="font-serif text-4xl leading-[1.12] tracking-[-0.02em] text-paper-ink sm:text-5xl">
              Kurasi ribuan foto klien secepat studio, tanpa mengunggah ke cloud.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-paper-muted">
              Deteksi otomatis ketajaman 1:1 di mata, mata tertutup (kedip), pengelompokan burst/duplikat,
              dan ekspor sidecar <code className="font-mono text-paper-ink">.xmp</code> langsung untuk Adobe Lightroom & Capture One.
            </p>
          </div>

          {/* Aftershoot Pre-Cull Setup Box */}
          <div className="space-y-4 rounded-[4px] border border-paper-border bg-paper-card p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-paper-muted">
                1. Pilih Jenis Pemotretan (Preset AI)
              </span>
              <span className="font-mono text-[10px] text-vermilion-600">
                {activePreset.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.keys(SHOOT_PRESETS) as Array<Exclude<ShootPreset, "custom">>).map((key) => {
                const p = SHOOT_PRESETS[key];
                const active = shootPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setShootPreset(key)}
                    className={`rounded-[3px] border px-2.5 py-2 text-left text-xs transition ${
                      active
                        ? "border-paper-ink bg-paper-ink text-white"
                        : "border-paper-border bg-paper-canvas text-paper-ink hover:border-paper-ink/50"
                    }`}
                  >
                    <div className="font-medium">{p.label}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-paper-muted">{activePreset.shortDesc}</p>

            {/* Culling Mode & Strictness */}
            <div className="grid gap-3 border-t border-paper-border pt-3.5 sm:grid-cols-2">
              <div>
                <span className="block font-mono text-[10px] uppercase tracking-wider text-paper-muted">
                  2. Mode Culling
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCullingMode("automated")}
                    className={`rounded-[3px] border px-2 py-1.5 text-left text-[11px] transition ${
                      cullingMode === "automated"
                        ? "border-vermilion-600 bg-vermilion-600/10 font-medium text-paper-ink"
                        : "border-paper-border bg-paper-canvas text-paper-muted"
                    }`}
                  >
                    AI Otomatis
                  </button>
                  <button
                    type="button"
                    onClick={() => setCullingMode("assisted")}
                    className={`rounded-[3px] border px-2 py-1.5 text-left text-[11px] transition ${
                      cullingMode === "assisted"
                        ? "border-vermilion-600 bg-vermilion-600/10 font-medium text-paper-ink"
                        : "border-paper-border bg-paper-canvas text-paper-muted"
                    }`}
                  >
                    AI Berbantu
                  </button>
                </div>
              </div>

              <div>
                <span className="block font-mono text-[10px] uppercase tracking-wider text-paper-muted">
                  3. Keketatan Seleksi
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-1">
                  {(
                    [
                      ["lenient", "Longgar"],
                      ["balanced", "Seimbang"],
                      ["strict", "Ketat"],
                    ] as Array<[StrictnessLevel, string]>
                  ).map(([lvl, label]) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setStrictness(lvl)}
                      className={`rounded-[3px] border py-1.5 font-mono text-[10px] transition ${
                        strictness === lvl
                          ? "border-paper-ink bg-paper-ink text-white"
                          : "border-paper-border bg-paper-canvas text-paper-muted"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={demoBusy || busy || folderBusy}
              onClick={() => void handleDemoShoot()}
              className="inline-flex items-center gap-2 rounded-[3px] bg-paper-ink px-4 py-2.5 text-xs font-medium text-white transition hover:bg-vermilion-600 disabled:opacity-50"
            >
              {demoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {demoBusy ? "Menyiapkan Demo..." : "Buka Demo Shoot (12 Foto Studio)"}
            </button>

            <Link
              href="/ethics"
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-paper-border bg-paper-card px-4 py-2.5 text-xs font-medium text-paper-ink transition hover:border-paper-ink"
            >
              Dataset, Training & Etika AI
            </Link>
          </div>
        </div>

        {/* Right Ingest Dropzone */}
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => void handleDrop(e)}
            className={`rounded-[4px] border-2 border-dashed p-7 text-center transition ${
              dragging
                ? "border-vermilion-600 bg-vermilion-600/5"
                : "border-paper-border bg-paper-card hover:border-paper-ink/40"
            }`}
          >
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[3px] border border-paper-border bg-paper-canvas text-paper-ink">
              <Upload className="h-5 w-5" />
            </div>
            <h2 className="font-serif text-xl text-paper-ink">
              Tarik folder kartu SD atau file RAW/JPG ke sini
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-paper-muted">
              Mendukung <strong>RAW</strong> (CR3, CR2, NEF, ARW, DNG, RAF, ORF, RW2), JPG, PNG, WebP
              {engineMode === "fastapi" ? ", & HEIC" : ""}. Tanpa upload ke server.
            </p>

            {/* Hidden Inputs with value reset so re-selecting same files works (Fixes Audit Bug #11) */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.heic,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {supportsZeroCopyDir && (
                <button
                  type="button"
                  disabled={folderBusy || busy}
                  onClick={() => void handleZeroCopyFolderOpen()}
                  className="inline-flex items-center gap-1.5 rounded-[3px] bg-vermilion-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-vermilion-500 disabled:opacity-50"
                >
                  {folderBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <HardDrive className="h-3.5 w-3.5" />
                  )}
                  Buka Folder Langsung (Zero-Copy)
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-paper-ink bg-paper-ink px-3.5 py-2 text-xs font-medium text-white hover:bg-paper-ink/85"
              >
                <FolderOpen className="h-3.5 w-3.5" /> Pilih Folder
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-paper-border bg-paper-canvas px-3.5 py-2 text-xs font-medium text-paper-ink hover:border-paper-ink"
              >
                <ImagePlus className="h-3.5 w-3.5" /> Pilih File
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-[3px] border border-vermilion-600/50 bg-vermilion-600/10 p-3 text-xs text-vermilion-600">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Staged Queue */}
          {queue.length > 0 && (
            <div className="rounded-[4px] border border-paper-border bg-paper-card p-4">
              <div className="flex items-center justify-between gap-2 border-b border-paper-border pb-3">
                <span className="font-mono text-xs font-medium text-paper-ink">
                  {queue.length} file siap dianalisis
                  {uploadStats ? ` (${uploadStats.done}/${uploadStats.total})` : ""}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setQueue([])}
                    className="font-mono text-[11px] text-paper-muted hover:text-vermilion-600"
                  >
                    Bersihkan
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleStartUploadAndAnalyze()}
                    className="inline-flex items-center gap-1.5 rounded-[3px] bg-vermilion-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-vermilion-500 disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    {busy ? "Memproses..." : "Mulai Culling AI"}
                  </button>
                </div>
              </div>

              <div className="mt-2.5 max-h-44 space-y-1 overflow-y-auto pr-1">
                {queue.slice(0, 60).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-[2px] bg-paper-canvas px-2.5 py-1.5 font-mono text-[11px]"
                  >
                    <span className="truncate text-paper-ink">{item.file.name}</span>
                    {item.status === "uploaded" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sage-600" />
                    ) : item.status === "rejected" ? (
                      <span className="truncate text-[10px] text-vermilion-600">{item.reason}</span>
                    ) : (
                      <span className="shrink-0 text-[10px] text-paper-muted">
                        {(item.file.size / 1_048_576).toFixed(1)} MB
                      </span>
                    )}
                  </div>
                ))}
                {queue.length > 60 && (
                  <p className="pt-1 text-center font-mono text-[10px] text-paper-muted">
                    + {queue.length - 60} file lainnya dalam antrean
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Sessions Strip with Delete Control */}
      {sessions.length > 0 && (
        <section className="mt-12 border-t border-paper-border pt-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-paper-muted">
              Sesi Tersimpan Lokal ({sessions.length})
            </h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sessions.slice(0, 9).map((s) => (
              <div
                key={s.id}
                onClick={() => onResumeSession(s)}
                className="group cursor-pointer rounded-[4px] border border-paper-border bg-paper-card p-4 transition hover:border-paper-ink"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-paper-ink">
                      {s.name || `Sesi ${s.id.slice(0, 6)}`}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-paper-muted">
                      {s.totalPhotos} foto · {s.status}
                      {s.usesFolderHandles ? " · Zero-Copy" : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    title="Hapus sesi lokal"
                    onClick={(e) => void handleDeleteSession(e, s.id)}
                    className="rounded-[2px] p-1 text-paper-muted opacity-0 transition hover:bg-vermilion-600/10 hover:text-vermilion-600 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
