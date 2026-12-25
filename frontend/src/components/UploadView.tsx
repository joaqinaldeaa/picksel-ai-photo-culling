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
  Zap,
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
          (f) => { out.push(f); resolve(); },
          () => resolve()
        );
      });
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      await new Promise<void>((resolve) => {
        const readBatch = () => {
          reader.readEntries(
            async (entries) => {
              if (entries.length === 0) { resolve(); return; }
              for (const child of entries) await readEntry(child);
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
  for (const e of entries) await readEntry(e);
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
        out.push({ handle: fh, filename: fh.name, size: file.size, lastModified: file.lastModified });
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

  // Pre-Cull Setup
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
      if (files.length > 0) { addFiles(files); return; }
    }
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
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
        setError(`Tidak ditemukan foto (JPG/PNG/WebP/RAW) di dalam folder "${dirHandle.name}".`);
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
        const result = await ingestFiles(engineMode, session.id, slice.map((q) => q.file));
        acceptedTotal += result.acceptedCount;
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
    if (!window.confirm("Hapus sesi ini dari penyimpanan lokal Picksel? File asli di komputer Anda tidak ikut terhapus.")) return;
    try {
      await deleteSession(engineMode, sessionId);
      onSessionsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus sesi.");
    }
  };

  const activePreset = SHOOT_PRESETS[shootPreset];
  const anyBusy = busy || demoBusy || folderBusy;

  return (
    <div className="relative overflow-hidden">
      {/* ── Background grain + halftone texture ──────────────────────────── */}
      <div className="pointer-events-none absolute inset-0 z-0 paper-grain" />
      <div
        className="pointer-events-none absolute inset-0 z-0 halftone opacity-[0.07]"
        style={{ color: "var(--brass)" }}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-6 py-10">
        <div className="grid items-start gap-10 lg:grid-cols-[1.1fr_0.9fr]">

          {/* ═══ LEFT — Hero + Pre-Cull Setup ════════════════════════════════ */}
          <div className="space-y-7">

            {/* Badge + Engine indicator */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="section-label">AI Photo Culling · 100% Lokal di Perangkat</span>
              <span
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--teal)] bg-[var(--teal)]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--teal)] pulse-light"
                style={{ animationDuration: "2.4s" }}
              >
                <Zap className="h-2.5 w-2.5" />
                Browser ML
              </span>
            </div>

            {/* Headline — Bungee display font */}
            <div className="space-y-3">
              <h1
                className="font-display text-[2.6rem] leading-[1.08] tracking-[0.01em] text-[var(--charcoal)] sm:text-[3.2rem]"
                style={{ textShadow: "2px 3px 0 rgba(180,154,98,0.22)" }}
              >
                Kurasi Ribuan Foto Klien — Tanpa Upload Cloud.
              </h1>
              <p className="max-w-xl font-sans text-[0.88rem] leading-relaxed text-[var(--ink-muted)]">
                Deteksi otomatis ketajaman 1:1 di mata, mata tertutup (kedip), pengelompokan burst/duplikat,
                dan ekspor sidecar{" "}
                <code className="rounded-[2px] bg-[var(--ivory-deep)] px-1 py-0.5 font-mono text-[var(--charcoal)]">
                  .xmp
                </code>{" "}
                langsung untuk Adobe Lightroom & Capture One.
              </p>
            </div>

            {/* ── Pre-Cull Setup Panel ─────────────────────────────────────── */}
            <div
              className="relative overflow-hidden rounded-[4px] border border-[var(--border-warm)] bg-[var(--panel-bg)]"
              style={{
                boxShadow: "inset 0 1px 0 var(--bevel-light), 2px 4px 0 rgba(73,56,44,0.14)",
              }}
            >
              {/* Panel top-bar */}
              <div
                className="flex items-center justify-between border-b border-[var(--border-warm)] px-4 py-2.5"
                style={{ background: "linear-gradient(180deg, var(--ivory-deep) 0%, var(--panel-bg) 100%)" }}
              >
                <span className="stencil text-[var(--charcoal)]">Konfigurasi Pre-Cull</span>
                <span className="font-mono text-[10px] text-[var(--rust)]">{activePreset.label}</span>
              </div>

              <div className="space-y-5 p-5">
                {/* 1. Shoot Preset */}
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="stencil text-[var(--ink-muted)]">1. Jenis Pemotretan (Preset AI)</span>
                    <span className="font-mono text-[9px] text-[var(--ink-muted)] opacity-60">mempengaruhi threshold deteksi</span>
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
                          className={`rounded-[3px] border px-2.5 py-2.5 text-left text-xs transition-all duration-100 ${
                            active
                              ? "border-[var(--rust)] bg-[var(--rust)] font-mono font-bold uppercase tracking-wide text-white"
                              : "border-[var(--border-warm)] bg-[var(--ivory-deep)] font-sans text-[var(--charcoal)] hover:border-[var(--walnut)] hover:bg-[var(--panel-bg-alt)]"
                          }`}
                          style={
                            active
                              ? { boxShadow: "inset 0 1px 0 rgba(255,230,210,0.3), inset 0 -2px 0 rgba(60,20,5,0.3), 0 2px 0 var(--rust-deep)" }
                              : { boxShadow: "inset 0 1px 0 var(--bevel-light), 0 1px 0 rgba(73,56,44,0.14)" }
                          }
                        >
                          <div className="font-medium">{p.label}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Info panel preset aktif */}
                  <div
                    className="rounded-[3px] border border-[var(--border-warm)] bg-[var(--ivory-deep)] px-3 py-2.5 space-y-2"
                    style={{ boxShadow: "inset 0 1px 0 var(--bevel-light)" }}
                  >
                    <p className="font-mono text-[10px] italic text-[var(--charcoal)]">{activePreset.shortDesc}</p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[9px] text-[var(--ink-muted)]">
                      <span>🔍 Ketajaman (blur):
                        <strong className="ml-1 text-[var(--charcoal)]">
                          {activePreset.id === "wedding" ? "Seimbang (0.52)" :
                           activePreset.id === "portrait" ? "Ketat (0.52)" :
                           activePreset.id === "event_lowlight" ? "Longgar (0.65)" :
                           activePreset.id === "sports" ? "Sangat ketat (0.48)" :
                           "Sangat ketat (0.48)"}
                        </strong>
                      </span>
                      <span>📐 Komposisi:
                        <strong className="ml-1 text-[var(--charcoal)]">
                          {activePreset.compositionMode === "center" ? "Tengah" :
                           activePreset.compositionMode === "thirds" ? "Rule of Thirds" : "Bebas"}
                        </strong>
                      </span>
                      <span>💡 Eksposur:
                        <strong className="ml-1 text-[var(--charcoal)]">
                          {activePreset.id === "event_lowlight" ? "Sangat longgar" :
                           activePreset.id === "sports" ? "Longgar" :
                           activePreset.id === "architecture" ? "Ketat" : "Seimbang"}
                        </strong>
                      </span>
                      <span>🔄 Burst/duplikat:
                        <strong className="ml-1 text-[var(--charcoal)]">
                          jarak ≤{activePreset.duplicateThreshold} bit
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2 & 3. Culling Mode & Strictness */}
                <div className="grid gap-4 border-t border-[var(--border-warm)] pt-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <span className="stencil text-[var(--ink-muted)]">2. Mode Culling</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([
                        ["automated", "AI Otomatis"],
                        ["assisted", "AI Berbantu"],
                      ] as Array<[CullingMode, string]>).map(([m, lbl]) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCullingMode(m)}
                          className={`rounded-[3px] border py-2 font-mono text-[11px] font-bold uppercase tracking-wide transition-all ${
                            cullingMode === m
                              ? "border-[var(--rust)] bg-[var(--rust)]/10 text-[var(--rust)]"
                              : "border-[var(--border-warm)] bg-[var(--ivory-deep)] text-[var(--ink-muted)] hover:border-[var(--walnut)]"
                          }`}
                          style={{ boxShadow: "inset 0 1px 0 var(--bevel-light)" }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    {/* Penjelasan mode culling aktif */}
                    <div className="rounded-[2px] border border-[var(--border-warm)] bg-[var(--ivory-deep)] px-2.5 py-2 font-mono text-[9px] text-[var(--ink-muted)] leading-relaxed"
                      style={{ boxShadow: "inset 0 1px 0 var(--bevel-light)" }}>
                      {cullingMode === "automated" ? (
                        <>
                          <strong className="text-[var(--rust)]">AI Otomatis:</strong> AI langsung memutuskan SIMPAN/TOLAK
                          berdasarkan hasil scoring. Cocok untuk seleksi cepat volume besar. User bisa
                          override manual setelahnya di Contact Sheet.
                        </>
                      ) : (
                        <>
                          <strong className="text-[var(--rust)]">AI Berbantu:</strong> AI hanya menganalisis dan
                          memberi label (Bagus/Blur/dll) tanpa otomatis menolak foto. Semua keputusan
                          SIMPAN/TOLAK tetap di tangan fotografer — AI sebagai asisten, bukan pengambil keputusan.
                        </>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="stencil text-[var(--ink-muted)]">3. Keketatan Seleksi</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([
                        ["lenient", "Longgar"],
                        ["balanced", "Seimbang"],
                        ["strict", "Ketat"],
                      ] as Array<[StrictnessLevel, string]>).map(([lvl, lbl]) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setStrictness(lvl)}
                          className={`rounded-[3px] border py-2 font-mono text-[10px] font-bold uppercase tracking-wide transition-all ${
                            strictness === lvl
                              ? "border-[var(--walnut)] bg-[var(--walnut)] text-[var(--ivory)]"
                              : "border-[var(--border-warm)] bg-[var(--ivory-deep)] text-[var(--ink-muted)] hover:border-[var(--walnut)]"
                          }`}
                          style={{ boxShadow: "inset 0 1px 0 var(--bevel-light)" }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    {/* Penjelasan keketatan aktif */}
                    <div className="rounded-[2px] border border-[var(--border-warm)] bg-[var(--ivory-deep)] px-2.5 py-2 font-mono text-[9px] text-[var(--ink-muted)] leading-relaxed"
                      style={{ boxShadow: "inset 0 1px 0 var(--bevel-light)" }}>
                      {strictness === "lenient" ? (
                        <>
                          <strong className="text-[var(--walnut)]">Longgar (+0.08):</strong> Semua threshold dinaikkan
                          0.08 — lebih banyak foto lolos seleksi. Cocok saat kondisi pemotretan sulit (low-light,
                          indoor) dan lebih banyak foto diperlukan untuk dipilih manual.
                        </>
                      ) : strictness === "strict" ? (
                        <>
                          <strong className="text-[var(--walnut)]">Ketat (−0.08):</strong> Semua threshold diturunkan
                          0.08 — hanya foto terbaik yang lolos. Cocok untuk klien premium atau publikasi di mana
                          standar kualitas sangat tinggi.
                        </>
                      ) : (
                        <>
                          <strong className="text-[var(--walnut)]">Seimbang (±0):</strong> Threshold default sesuai
                          preset yang dipilih. Rekomendasi untuk sebagian besar pemotretan — keseimbangan antara
                          jumlah foto yang lolos dan kualitas hasil seleksi.
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── CTA Buttons ───────────────────────────────────────────────── */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={anyBusy}
                onClick={() => void handleDemoShoot()}
                className="btn-primary disabled:opacity-50"
              >
                {demoBusy
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <Sparkles className="h-3.5 w-3.5" />}
                {demoBusy ? "Menyiapkan Demo..." : "Buka Demo Shoot (12 Foto Studio)"}
              </button>

              <Link href="/ethics" className="btn-ghost">
                Dataset, Training & Etika AI
              </Link>
            </div>
          </div>

          {/* ═══ RIGHT — Ingest Dropzone ══════════════════════════════════════ */}
          <div className="space-y-4">

            {/* Dropzone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => void handleDrop(e)}
              className={`film-frame relative overflow-hidden rounded-[4px] p-7 text-center transition-all duration-200 ${
                dragging
                  ? "border-[var(--rust)] bg-[var(--rust)]/5"
                  : "border-[var(--border-warm)] bg-[var(--panel-bg)] hover:border-[var(--walnut)]/60"
              }`}
              style={{
                boxShadow: dragging
                  ? "inset 0 0 0 2px var(--rust), 0 0 24px -8px rgba(185,99,60,0.4)"
                  : "inset 0 1px 0 var(--bevel-light), 0 2px 0 rgba(73,56,44,0.10)",
              }}
            >
              {/* Animated scan-line overlay when dragging */}
              {dragging && (
                <div
                  className="pointer-events-none absolute inset-x-0 h-[2px] bg-[var(--rust)] scan-line"
                  style={{ opacity: 0.6 }}
                />
              )}

              {/* Upload icon with float animation */}
              <div
                className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[4px] border border-[var(--border-warm)] bg-[var(--ivory-deep)] float"
                style={{
                  boxShadow:
                    "inset 0 1px 0 var(--bevel-light), 0 3px 0 rgba(73,56,44,0.18)",
                  animationDuration: "3.5s",
                }}
              >
                <Upload className="h-6 w-6 text-[var(--charcoal)]" />
              </div>

              <h2
                className="font-display text-xl text-[var(--charcoal)]"
                style={{ textShadow: "1px 2px 0 rgba(180,154,98,0.18)" }}
              >
                Tarik Folder Kartu SD atau File RAW/JPG ke Sini
              </h2>
              <p className="mx-auto mt-2 max-w-sm font-mono text-[11px] leading-relaxed text-[var(--ink-muted)]">
                Mendukung{" "}
                <strong className="font-bold text-[var(--charcoal)]">RAW</strong>
                {" "}(CR3, CR2, NEF, ARW, DNG, RAF, ORF, RW2), JPG, PNG, WebP
                {engineMode === "fastapi" ? ", & HEIC" : ""}. Tanpa upload ke server.
              </p>

              {/* Hidden inputs */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.heic,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2"
                className="hidden"
                onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }}
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                webkitdirectory=""
                className="hidden"
                onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }}
              />

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {supportsZeroCopyDir && (
                  <button
                    type="button"
                    disabled={folderBusy || busy}
                    onClick={() => void handleZeroCopyFolderOpen()}
                    className="btn-primary disabled:opacity-50"
                  >
                    {folderBusy
                      ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      : <HardDrive className="h-3.5 w-3.5" />}
                    Buka Folder Langsung (Zero-Copy)
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => folderInputRef.current?.click()}
                  className="btn-dark disabled:opacity-50"
                >
                  <FolderOpen className="h-3.5 w-3.5" /> Pilih Folder
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-ghost disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5" /> Pilih File
                </button>
              </div>
            </div>

            {/* Error banner */}
            {error && (
              <div
                className="flex items-start gap-2 rounded-[3px] border border-[var(--rust)]/50 bg-[var(--rust)]/8 p-3 font-mono text-xs text-[var(--rust)]"
                style={{ boxShadow: "inset 0 1px 0 rgba(255,220,200,0.2)" }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Staged Queue */}
            {queue.length > 0 && (
              <div
                className="rounded-[4px] border border-[var(--border-warm)] bg-[var(--panel-bg)]"
                style={{ boxShadow: "inset 0 1px 0 var(--bevel-light)" }}
              >
                <div
                  className="flex items-center justify-between gap-2 border-b border-[var(--border-warm)] px-4 py-3"
                  style={{ background: "linear-gradient(180deg, var(--ivory-deep) 0%, var(--panel-bg) 100%)" }}
                >
                  <span className="font-mono text-xs font-bold uppercase tracking-wide text-[var(--charcoal)]">
                    {queue.length} file siap
                    {uploadStats ? ` · ${uploadStats.done}/${uploadStats.total}` : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setQueue([])}
                      className="font-mono text-[11px] text-[var(--ink-muted)] hover:text-[var(--rust)]"
                    >
                      Bersihkan
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStartUploadAndAnalyze()}
                      className="btn-primary py-1.5 disabled:opacity-50"
                      style={{ fontSize: "0.72rem" }}
                    >
                      {busy
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <Play className="h-3.5 w-3.5" />}
                      {busy ? "Memproses..." : "Mulai Culling AI"}
                    </button>
                  </div>
                </div>

                <div className="max-h-44 space-y-1 overflow-y-auto p-3 pr-2">
                  {queue.slice(0, 60).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-[2px] bg-[var(--ivory-deep)] px-2.5 py-1.5 font-mono text-[11px]"
                    >
                      <span className="truncate text-[var(--charcoal)]">{item.file.name}</span>
                      {item.status === "uploaded" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--olive)]" />
                      ) : item.status === "rejected" ? (
                        <span className="truncate text-[10px] text-[var(--rust)]">{item.reason}</span>
                      ) : (
                        <span className="shrink-0 text-[10px] text-[var(--ink-muted)]">
                          {(item.file.size / 1_048_576).toFixed(1)} MB
                        </span>
                      )}
                    </div>
                  ))}
                  {queue.length > 60 && (
                    <p className="pt-1 text-center font-mono text-[10px] text-[var(--ink-muted)]">
                      + {queue.length - 60} file lainnya dalam antrean
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Recent Sessions Strip ─────────────────────────────────────────── */}
        {sessions.length > 0 && (
          <section className="mt-14 border-t border-[var(--border-warm)] pt-8">
            <div className="mb-4 flex items-center justify-between">
              <span className="section-label">Sesi Tersimpan Lokal ({sessions.length})</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sessions.slice(0, 9).map((s) => (
                <div
                  key={s.id}
                  onClick={() => onResumeSession(s)}
                  className="group cursor-pointer rounded-[4px] border border-[var(--border-warm)] bg-[var(--panel-bg)] p-4 transition-all hover:border-[var(--walnut)] hover:-translate-y-0.5"
                  style={{ boxShadow: "inset 0 1px 0 var(--bevel-light), 0 2px 0 rgba(73,56,44,0.10)" }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm text-[var(--charcoal)]">
                        {s.name || `Sesi ${s.id.slice(0, 6)}`}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-[var(--ink-muted)]">
                        {s.totalPhotos} foto · {s.status}
                        {s.usesFolderHandles ? " · Zero-Copy" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Hapus sesi lokal"
                      onClick={(e) => void handleDeleteSession(e, s.id)}
                      className="rounded-[2px] p-1 text-[var(--ink-muted)] opacity-0 transition hover:bg-[var(--rust)]/10 hover:text-[var(--rust)] group-hover:opacity-100"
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
    </div>
  );
}
