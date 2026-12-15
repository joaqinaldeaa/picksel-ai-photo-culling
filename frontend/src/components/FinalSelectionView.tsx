"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Download,
  FileCode2,
  FolderOutput,
  Star,
  X,
} from "lucide-react";
import {
  COLOR_LABELS,
  GROUP_LABELS,
  type EngineMode,
  type GroupCountsResponse,
  type GroupKey,
  type PhotoCardItem,
} from "@/lib/types";
import {
  copySessionKeptToFolder,
  exportSessionXmpToFolder,
  exportSessionXmpZip,
  exportSessionZip,
  getGroups,
  listPhotos,
  patchDecision,
} from "@/lib/engine/unifiedClient";
import { PhotoDetailModal } from "./PhotoDetailModal";

interface FinalSelectionViewProps {
  engineMode: EngineMode;
  sessionId: string;
  onBackToReview: () => void;
  onGroupsUpdated?: (counts: GroupCountsResponse) => void;
}

export function FinalSelectionView({
  engineMode,
  sessionId,
  onBackToReview,
  onGroupsUpdated,
}: FinalSelectionViewProps) {
  const [counts, setCounts] = useState<GroupCountsResponse | null>(null);
  const [keptItems, setKeptItems] = useState<PhotoCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyMode, setBusyMode] = useState<string | null>(null);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loupePhotoId, setLoupePhotoId] = useState<string | null>(null);

  const supportsDirPicker =
    typeof window !== "undefined" &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [g, list] = await Promise.all([
        getGroups(engineMode, sessionId),
        listPhotos(engineMode, sessionId, { group: "all", decision: "keep", page, pageSize: 48 }),
      ]);
      setCounts(g);
      onGroupsUpdated?.(g);
      setKeptItems(list.items);
      setTotalPages(list.totalPages);
      if (list.page !== page) setPage(list.page);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal memuat daftar seleksi akhir.",
      });
    } finally {
      setLoading(false);
    }
  }, [engineMode, sessionId, page, onGroupsUpdated]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleStatus = async (photoId: string, nextStatus: "keep" | "reject") => {
    try {
      await patchDecision(engineMode, photoId, { status: nextStatus });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal memperbarui status foto.",
      });
    }
  };

  const runExport = async (mode: "xmp_zip" | "xmp_folder" | "copy_folder" | "full_zip") => {
    setBusyMode(mode);
    setFeedback(null);
    setProgressText(null);
    try {
      if (mode === "xmp_zip") {
        await exportSessionXmpZip(engineMode, sessionId);
        setFeedback({
          type: "success",
          text: "Sidecar Lightroom (.xmp ZIP) berhasil diunduh. Ekstrak ke folder foto asli Anda, lalu pilih 'Read Metadata from File' di Adobe Lightroom Classic / Bridge / Capture One.",
        });
      } else if (mode === "xmp_folder") {
        const res = await exportSessionXmpToFolder(sessionId, (d, t) =>
          setProgressText(`Menulis .xmp ${d}/${t}...`)
        );
        setFeedback({
          type: "success",
          text: `${res.count} file sidecar .xmp berhasil ditulis langsung ke folder "${res.folderName}". Buka folder ini di Lightroom / Capture One untuk menyinkronkan bintang, label warna, dan flag.`,
        });
      } else if (mode === "copy_folder") {
        const res = await copySessionKeptToFolder(sessionId, (d, t) =>
          setProgressText(`Menyalin foto asli ${d}/${t}...`)
        );
        setFeedback({
          type: "success",
          text: `${res.count} foto asli + sidecar .xmp berhasil disalin langsung ke folder "${res.folderName}" tanpa membebani RAM.`,
        });
      } else {
        await exportSessionZip(engineMode, sessionId, (d, t) =>
          setProgressText(`Mengemas ZIP ${d}/${t}...`)
        );
        setFeedback({
          type: "success",
          text: "Paket ZIP (foto asli Simpan + sidecar .xmp + kept_photos.csv) berhasil diunduh.",
        });
      }
    } catch (err) {
      // Ignore AbortError when user cancels folder picker
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Ekspor gagal.",
      });
    } finally {
      setBusyMode(null);
      setProgressText(null);
    }
  };

  const keepCount = counts?.decisions.keep ?? 0;
  const rejectCount = counts?.decisions.reject ?? 0;
  const undecidedCount = counts?.decisions.undecided ?? 0;
  const estTotalMb = keptItems.reduce((acc, p) => acc + (p.fileSize ?? 0), 0) / 1_048_576;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8 text-darkroom-ink">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-darkroom-border pb-5">
        <div>
          <button
            type="button"
            onClick={onBackToReview}
            className="mb-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-darkroom-muted hover:text-darkroom-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Contact Sheet
          </button>
          <h2 className="font-serif text-2xl text-darkroom-ink">
            Seleksi Akhir & Ekspor Lightroom / Capture One
          </h2>
          <p className="mt-1 text-xs text-darkroom-muted">
            {keepCount} Disimpan · {rejectCount} Ditolak · {undecidedCount} Belum diputuskan
            {estTotalMb > 0 ? ` · ~${estTotalMb.toFixed(1)} MB di halaman ini` : ""}
          </p>
        </div>
      </div>

      {/* 3 Pro Aftershoot Export Workflows */}
      <div className="grid gap-3 md:grid-cols-3">
        {/* 1. Lightroom XMP Sidecar (Primary Pro Workflow) */}
        <div className="flex flex-col justify-between rounded-[3px] border border-vermilion-500/50 bg-darkroom-surface p-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-vermilion-500">
              <FileCode2 className="h-3.5 w-3.5" /> Direkomendasikan (Ala Aftershoot)
            </div>
            <h3 className="mt-1.5 text-sm font-medium text-darkroom-ink">
              Ekspor Sidecar Lightroom (.xmp)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-darkroom-muted">
              Menulis rating bintang (1–5), label warna, dan flag Keep/Reject ke file <code>.xmp</code> super ringan (KB) tanpa menggandakan file RAW/JPG bergiga-giga.
            </p>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              disabled={busyMode !== null || (counts?.total ?? 0) === 0}
              onClick={() => void runExport("xmp_zip")}
              className="flex w-full items-center justify-center gap-1.5 rounded-[3px] bg-vermilion-500 py-2 text-xs font-medium text-white hover:bg-vermilion-600 disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              {busyMode === "xmp_zip" ? "Membuat .xmp..." : "Unduh Paket .xmp (ZIP Ringan)"}
            </button>
            {engineMode === "browser" && supportsDirPicker && (
              <button
                type="button"
                disabled={busyMode !== null || (counts?.total ?? 0) === 0}
                onClick={() => void runExport("xmp_folder")}
                className="flex w-full items-center justify-center gap-1.5 rounded-[3px] border border-darkroom-border bg-darkroom-elevated py-1.5 text-[11px] text-darkroom-ink hover:border-vermilion-500 disabled:opacity-45"
              >
                <FolderOutput className="h-3.5 w-3.5" />
                {busyMode === "xmp_folder" ? progressText || "Menulis..." : "Tulis .xmp Langsung ke Folder"}
              </button>
            )}
          </div>
        </div>

        {/* 2. Direct Local Folder Copy (Zero RAM OOM) */}
        <div className="flex flex-col justify-between rounded-[3px] border border-darkroom-border bg-darkroom-surface p-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-sage-400">
              <FolderOutput className="h-3.5 w-3.5" /> Zero-RAM Copy (Sesi Besar)
            </div>
            <h3 className="mt-1.5 text-sm font-medium text-darkroom-ink">
              Salin Foto Terpilih ke Folder Lokal
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-darkroom-muted">
              Menyalin file asli berstatus Simpan beserta <code>.xmp</code> langsung ke folder pilihan Anda satu per satu (aman untuk 1.000+ foto 45 MP).
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              disabled={busyMode !== null || keepCount === 0 || engineMode !== "browser" || !supportsDirPicker}
              onClick={() => void runExport("copy_folder")}
              className="flex w-full items-center justify-center gap-1.5 rounded-[3px] border border-sage-500/60 bg-sage-600/15 py-2 text-xs font-medium text-sage-400 hover:bg-sage-600/25 disabled:opacity-40"
            >
              <FolderOutput className="h-3.5 w-3.5" />
              {busyMode === "copy_folder"
                ? progressText || "Menyalin..."
                : supportsDirPicker && engineMode === "browser"
                  ? `Salin ${keepCount} Foto + .xmp ke Folder`
                  : "Tersedia di Chrome/Edge (Mode Browser)"}
            </button>
          </div>
        </div>

        {/* 3. Streaming ZIP + XMP + CSV */}
        <div className="flex flex-col justify-between rounded-[3px] border border-darkroom-border bg-darkroom-surface p-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-darkroom-muted">
              <Download className="h-3.5 w-3.5" /> Arsip Portabel
            </div>
            <h3 className="mt-1.5 text-sm font-medium text-darkroom-ink">
              Unduh ZIP Foto Asli + XMP + CSV
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-darkroom-muted">
              Mengemas foto asli Simpan, sidecar <code>.xmp</code>, dan manifest <code>kept_photos.csv</code> (streaming anti-OOM). Ideal untuk kirim ke klien/editor.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              disabled={busyMode !== null || keepCount === 0}
              onClick={() => void runExport("full_zip")}
              className="flex w-full items-center justify-center gap-1.5 rounded-[3px] border border-darkroom-border bg-darkroom-elevated py-2 text-xs font-medium text-darkroom-ink hover:border-darkroom-muted disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              {busyMode === "full_zip" ? progressText || "Mengemas..." : `Ekspor ZIP (${keepCount} Foto)`}
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-[3px] border px-4 py-3 text-xs leading-relaxed ${
            feedback.type === "error"
              ? "border-vermilion-500/60 bg-vermilion-500/10 text-vermilion-500"
              : "border-sage-500/60 bg-sage-600/15 text-sage-400"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Kept Photos Grid */}
      {loading ? (
        <div className="py-12 text-center font-mono text-xs text-darkroom-muted">
          MEMUAT FOTO TERPILIH...
        </div>
      ) : keptItems.length === 0 ? (
        <div className="rounded-[3px] border border-darkroom-border bg-darkroom-surface py-16 text-center">
          <p className="text-sm text-darkroom-ink">Belum ada foto berstatus Simpan (Keep).</p>
          <p className="mt-1 text-xs text-darkroom-muted">
            Kembali ke Contact Sheet dan tekan <kbd className="font-mono text-darkroom-ink">K</kbd> pada foto yang ingin Anda pilih.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {keptItems.map((item) => {
              const colorObj = COLOR_LABELS.find((c) => c.id === item.decision.colorLabel);
              const stars = item.decision.starRating ?? 0;
              return (
                <div
                  key={item.id}
                  onClick={() => setLoupePhotoId(item.id)}
                  className="group cursor-pointer overflow-hidden rounded-[3px] border border-darkroom-border bg-darkroom-surface hover:border-vermilion-500/70"
                >
                  <div className="relative aspect-[4/3] w-full bg-darkroom-canvas">
                    {item.thumbUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.thumbUrl} alt={item.filename} className="h-full w-full object-cover" />
                    )}
                    <button
                      type="button"
                      title="Keluarkan dari Simpan"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleStatus(item.id, "reject");
                      }}
                      className="absolute right-1.5 top-1.5 rounded-[2px] bg-darkroom-canvas/85 p-1 text-darkroom-muted opacity-0 transition hover:bg-vermilion-500 hover:text-white group-hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-[2px] bg-sage-600/90 px-1.5 py-0.5 font-mono text-[9px] text-white">
                      <Check className="h-2.5 w-2.5" /> SIMPAN
                    </span>
                  </div>
                  <div className="p-2">
                    <p className="truncate font-mono text-[10px] text-darkroom-ink">{item.filename}</p>
                    <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-darkroom-muted">
                      <span className="truncate">
                        {GROUP_LABELS[item.effectiveCategory as GroupKey] ?? item.effectiveCategory}
                      </span>
                      <span className="flex items-center gap-1">
                        {colorObj && (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: colorObj.hex }}
                          />
                        )}
                        {stars > 0 && (
                          <span className="inline-flex items-center text-[#D9A14A]">
                            <Star className="h-2.5 w-2.5 fill-[#D9A14A]" />
                            {stars}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2 font-mono text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-[3px] border border-darkroom-border px-3 py-1 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="text-darkroom-muted">
                Halaman {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-[3px] border border-darkroom-border px-3 py-1 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          )}
        </>
      )}

      {loupePhotoId && (
        <PhotoDetailModal
          engineMode={engineMode}
          photoId={loupePhotoId}
          filmstripItems={keptItems}
          onClose={() => setLoupePhotoId(null)}
          onSelectPhoto={setLoupePhotoId}
          hasPrev={keptItems.findIndex((i) => i.id === loupePhotoId) > 0}
          hasNext={
            keptItems.findIndex((i) => i.id === loupePhotoId) >= 0 &&
            keptItems.findIndex((i) => i.id === loupePhotoId) < keptItems.length - 1
          }
          onPrev={() => {
            const idx = keptItems.findIndex((i) => i.id === loupePhotoId);
            if (idx > 0) setLoupePhotoId(keptItems[idx - 1].id);
          }}
          onNext={() => {
            const idx = keptItems.findIndex((i) => i.id === loupePhotoId);
            if (idx >= 0 && idx < keptItems.length - 1) setLoupePhotoId(keptItems[idx + 1].id);
          }}
          onDecisionChanged={() => void loadData()}
        />
      )}
    </div>
  );
}
