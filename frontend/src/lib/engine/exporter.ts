import { strToU8, Zip, ZipPassThrough } from "fflate";
import type { ColorLabel, DecisionStatus } from "../types";
import { idbGetPhotoBlobs, idbResolveOriginalBlob, type StoredLocalPhotoMeta } from "./idbStore";

const ADOBE_LABEL_MAP: Record<ColorLabel, string> = {
  none: "",
  red: "Red",
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  purple: "Purple",
};

function escapeXml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeCsv(val: string): string {
  const safe = val && /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
  if (safe.includes(",") || safe.includes('"') || safe.includes("\n")) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function stripExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(0, idx) : name;
}

/**
 * Generates an Adobe Lightroom Classic / Adobe Bridge / Capture One compatible
 * XMP sidecar XML encoding Star Rating, Color Label, and Pick/Reject flag.
 */
export function buildXmpSidecarXml(photo: {
  filename: string;
  status: DecisionStatus;
  starRating?: number;
  colorLabel?: ColorLabel;
  effectiveCategory: string;
}): string {
  let xmpRating = photo.status === "reject" ? -1 : Math.max(0, Math.min(5, photo.starRating ?? 0));
  if (photo.status === "keep" && xmpRating === 0) {
    xmpRating = 3; // Convention: Selected maps to 3 stars when unrated
  }

  let lrLabel = ADOBE_LABEL_MAP[photo.colorLabel ?? "none"] ?? "";
  if (!lrLabel) {
    if (photo.status === "keep") lrLabel = "Green";
    else if (photo.status === "reject") lrLabel = "Red";
  }

  const pickFlag = photo.status === "keep" ? "1" : photo.status === "reject" ? "-1" : "0";
  const safeCat = escapeXml(photo.effectiveCategory || "bagus");
  const safeFile = escapeXml(photo.filename);
  const labelAttr = lrLabel ? `\n      xmp:Label="${escapeXml(lrLabel)}"` : "";

  return `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Picksel Pro Culling">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:picksel="http://picksel.app/ns/1.0/"
      xmp:Rating="${xmpRating}"${labelAttr}
      picksel:SourceFile="${safeFile}"
      picksel:PickFlag="${pickFlag}"
      picksel:Category="${safeCat}">
      <dc:subject>
        <rdf:Bag>
          <rdf:li>Picksel:${safeCat}</rdf:li>
        </rdf:Bag>
      </dc:subject>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>
`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15_000);
}

function uniqueCaseInsensitiveName(base: string, usedLower: Set<string>): string {
  const dotIdx = base.lastIndexOf(".");
  const stem = dotIdx > 0 ? base.slice(0, dotIdx) : base;
  const ext = dotIdx > 0 ? base.slice(dotIdx) : "";
  let candidate = base;
  let counter = 2;
  while (usedLower.has(candidate.toLowerCase())) {
    candidate = `${stem}_${counter}${ext}`;
    counter++;
  }
  usedLower.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Ultra-lightweight Lightroom/Capture One export: downloads ONLY .xmp sidecar files
 * in a small ZIP (kilobytes even for 2,000 photos, zero RAM overhead).
 */
export async function exportXmpSidecarsZipLocally(
  sessionId: string,
  photos: StoredLocalPhotoMeta[]
): Promise<{ count: number; filename: string }> {
  if (photos.length === 0) {
    throw new Error("Belum ada foto dalam sesi ini untuk diekspor ke XMP.");
  }

  const chunks: BlobPart[] = [];
  const usedLower = new Set<string>();

  await new Promise<void>((resolve, reject) => {
    const zip = new Zip((err, data, final) => {
      if (err) {
        reject(err);
        return;
      }
      if (data && data.byteLength > 0) {
        const copy = new Uint8Array(data.byteLength);
        copy.set(data);
        chunks.push(copy.buffer);
      }
      if (final) resolve();
    });

    for (const p of photos) {
      const stem = stripExtension(p.filename || p.id);
      const xmpName = uniqueCaseInsensitiveName(`${stem}.xmp`, usedLower);
      const effCat = p.decision.overriddenCategory || p.primaryCategory || "bagus";
      const xml = buildXmpSidecarXml({
        filename: p.filename,
        status: p.decision.status,
        starRating: p.decision.starRating,
        colorLabel: p.decision.colorLabel,
        effectiveCategory: effCat,
      });
      const entry = new ZipPassThrough(xmpName);
      zip.add(entry);
      entry.push(strToU8(xml), true);
    }

    zip.end();
  });

  const blob = new Blob(chunks, { type: "application/zip" });
  const filename = `picksel_lightroom_xmp_${sessionId}.zip`;
  triggerBlobDownload(blob, filename);
  return { count: photos.length, filename };
}

/**
 * Directly writes Adobe .xmp sidecars into a user-selected local shoot folder via
 * File System Access API (Chrome/Edge desktop) — zero-copy folder sync for Lightroom/Capture One round-trips.
 */
export async function writeXmpSidecarsToLocalFolder(
  photos: StoredLocalPhotoMeta[],
  onProgress?: (done: number, total: number) => void
): Promise<{ count: number; folderName: string }> {
  const picker = (window as unknown as { showDirectoryPicker?: (opts?: unknown) => Promise<FileSystemDirectoryHandle> })
    .showDirectoryPicker;
  if (!picker) {
    throw new Error(
      "Browser ini belum mendukung penulisan folder langsung. Gunakan tombol 'Ekspor Sidecar Lightroom (.xmp ZIP)'."
    );
  }
  const dirHandle = await picker({ mode: "readwrite" });
  const usedLower = new Set<string>();
  let written = 0;

  for (const p of photos) {
    const stem = stripExtension(p.filename || p.id);
    const xmpName = uniqueCaseInsensitiveName(`${stem}.xmp`, usedLower);
    const effCat = p.decision.overriddenCategory || p.primaryCategory || "bagus";
    const xml = buildXmpSidecarXml({
      filename: p.filename,
      status: p.decision.status,
      starRating: p.decision.starRating,
      colorLabel: p.decision.colorLabel,
      effectiveCategory: effCat,
    });
    const fileHandle = await dirHandle.getFileHandle(xmpName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(xml);
    await writable.close();
    written++;
    onProgress?.(written, photos.length);
  }

  return { count: written, folderName: dirHandle.name };
}

/**
 * Directly copies kept originals + .xmp sidecars into a user-selected local folder
 * (zero ZIP RAM explosion even for 1,000+ high-res RAW/JPG files).
 */
export async function copyKeptPhotosToLocalFolder(
  photos: StoredLocalPhotoMeta[],
  onProgress?: (done: number, total: number) => void
): Promise<{ count: number; folderName: string }> {
  const kept = photos.filter((p) => p.decision.status === "keep");
  if (kept.length === 0) {
    throw new Error("Belum ada foto berstatus 'Simpan' untuk disalin.");
  }
  const picker = (window as unknown as { showDirectoryPicker?: (opts?: unknown) => Promise<FileSystemDirectoryHandle> })
    .showDirectoryPicker;
  if (!picker) {
    throw new Error("Browser ini tidak mendukung salin folder langsung. Gunakan ekspor ZIP.");
  }

  const dirHandle = await picker({ mode: "readwrite" });
  const usedLower = new Set<string>();
  let copied = 0;

  for (const p of kept) {
    const blobs = await idbGetPhotoBlobs(p.id);
    const origBlob = await idbResolveOriginalBlob(blobs);
    if (!origBlob) continue;

    const outName = uniqueCaseInsensitiveName(p.filename || `${p.id}.jpg`, usedLower);
    const fh = await dirHandle.getFileHandle(outName, { create: true });
    const w = await fh.createWritable();
    await w.write(origBlob);
    await w.close();

    const effCat = p.decision.overriddenCategory || p.primaryCategory || "bagus";
    const xmpXml = buildXmpSidecarXml({
      filename: outName,
      status: "keep",
      starRating: p.decision.starRating,
      colorLabel: p.decision.colorLabel,
      effectiveCategory: effCat,
    });
    const xmpHandle = await dirHandle.getFileHandle(`${stripExtension(outName)}.xmp`, { create: true });
    const xw = await xmpHandle.createWritable();
    await xw.write(xmpXml);
    await xw.close();

    copied++;
    onProgress?.(copied, kept.length);
  }

  return { count: copied, folderName: dirHandle.name };
}

/**
 * Streaming ZIP exporter (Fixes Audit Bug #2): reads one photo at a time from split IDB
 * and streams directly into Blob chunks via fflate.Zip instead of 3x RAM duplication.
 */
export async function exportKeptPhotosLocally(
  sessionId: string,
  photos: StoredLocalPhotoMeta[],
  onProgress?: (done: number, total: number) => void
): Promise<{ count: number; filename: string }> {
  const kept = photos.filter((p) => p.decision.status === "keep");
  if (kept.length === 0) {
    throw new Error("Belum ada foto berstatus 'Simpan' untuk diekspor.");
  }

  const csvLines: string[] = [
    [
      "exported_filename",
      "original_filename",
      "decision_status",
      "star_rating",
      "color_label",
      "ai_primary_category",
      "overridden_category",
      "effective_category",
      "active_flags",
      "cluster_id",
      "exif",
      "model_version",
    ].join(","),
  ];

  const chunks: BlobPart[] = [];
  const usedLower = new Set<string>();
  let exportedCount = 0;

  let zipResolve!: () => void;
  let zipReject!: (err: unknown) => void;
  const zipDone = new Promise<void>((resolve, reject) => {
    zipResolve = resolve;
    zipReject = reject;
  });

  const zip = new Zip((err, data, final) => {
    if (err) {
      zipReject(err);
      return;
    }
    if (data && data.byteLength > 0) {
      const copy = new Uint8Array(data.byteLength);
      copy.set(data);
      chunks.push(copy.buffer);
    }
    if (final) zipResolve();
  });

  for (let idx = 0; idx < kept.length; idx++) {
    const photo = kept[idx];
    const blobs = await idbGetPhotoBlobs(photo.id);
    const origBlob = await idbResolveOriginalBlob(blobs);
    if (!origBlob) continue;

    const arcName = uniqueCaseInsensitiveName(photo.filename || `${photo.id}.jpg`, usedLower);
    const bytes = new Uint8Array(await origBlob.arrayBuffer());

    const photoEntry = new ZipPassThrough(`photos/${arcName}`);
    zip.add(photoEntry);
    photoEntry.push(bytes, true);

    const aiCat = photo.primaryCategory ?? "";
    const overrideCat = photo.decision.overriddenCategory ?? "";
    const effCat = overrideCat || aiCat;
    const xmpXml = buildXmpSidecarXml({
      filename: arcName,
      status: "keep",
      starRating: photo.decision.starRating,
      colorLabel: photo.decision.colorLabel,
      effectiveCategory: effCat,
    });
    const xmpEntry = new ZipPassThrough(`photos/${stripExtension(arcName)}.xmp`);
    zip.add(xmpEntry);
    xmpEntry.push(strToU8(xmpXml), true);

    const activeFlags = Object.entries(photo.flags)
      .filter(([, active]) => Boolean(active))
      .map(([k]) => k)
      .join(";");

    csvLines.push(
      [
        arcName,
        photo.filename,
        "keep",
        String(photo.decision.starRating ?? 0),
        photo.decision.colorLabel ?? "none",
        aiCat,
        overrideCat,
        effCat,
        activeFlags,
        photo.clusterId ?? "",
        photo.exifSummary || "",
        photo.modelVersion || "browser_cv_v2_local",
      ]
        .map(escapeCsv)
        .join(",")
    );

    exportedCount++;
    onProgress?.(exportedCount, kept.length);
    // Yield periodically to keep UI responsive
    if (idx % 8 === 7) await new Promise((r) => setTimeout(r, 0));
  }

  const csvEntry = new ZipPassThrough("kept_photos.csv");
  zip.add(csvEntry);
  csvEntry.push(strToU8(csvLines.join("\n")), true);
  zip.end();

  await zipDone;

  if (exportedCount === 0) {
    throw new Error("File asli tidak ditemukan di penyimpanan lokal.");
  }

  const blob = new Blob(chunks, { type: "application/zip" });
  const filename = `picksel_export_${sessionId}.zip`;
  triggerBlobDownload(blob, filename);
  return { count: exportedCount, filename };
}
