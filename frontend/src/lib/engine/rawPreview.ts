/**
 * Fast client-side Camera RAW embedded-JPEG preview extractor.
 *
 * Mirrors how Aftershoot and Photo Mechanic cull RAW shoots (CR2, CR3, NEF,
 * ARW, DNG, RAF, ORF, RW2) in milliseconds: every modern camera RAW container
 * embeds a full- or half-resolution JPEG preview inside its TIFF/ISOBMFF header.
 * We scan for the largest valid JPEG SOI (FF D8 FF) ... EOI (FF D9) segment
 * directly in memory with zero server uploads.
 */

export const RAW_EXTENSIONS = new Set([
  ".cr2",
  ".cr3",
  ".nef",
  ".arw",
  ".dng",
  ".raf",
  ".orf",
  ".rw2",
]);

export function isRawExtension(filename: string): boolean {
  const idx = filename.lastIndexOf(".");
  if (idx < 0) return false;
  return RAW_EXTENSIONS.has(filename.slice(idx).toLowerCase());
}

/**
 * Extract the largest valid embedded JPEG preview from a RAW Blob/File.
 * Returns null if no embedded preview >= 4 KB is found.
 */
export async function extractRawPreviewBlob(rawFile: Blob): Promise<Blob | null> {
  const buffer = await rawFile.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const len = bytes.length;

  let bestStart = -1;
  let bestEnd = -1;
  let bestSize = 0;

  let i = 0;
  while (i < len - 4) {
    // Locate JPEG SOI marker + start of first marker (FF D8 FF)
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
      const marker = bytes[i + 3];
      // Valid JPEG starts with APP0..APP15 (E0..EF), DQT (DB), SOF0 (C0), or DHT (C4)
      if (
        (marker >= 0xe0 && marker <= 0xef) ||
        marker === 0xdb ||
        marker === 0xc0 ||
        marker === 0xc4
      ) {
        // Scan forward for EOI (FF D9), skipping tiny <4KB thumbnail icons
        let j = i + 4096;
        let foundEnd = -1;
        const maxScan = Math.min(len - 1, i + 25 * 1024 * 1024);
        while (j < maxScan) {
          if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) {
            foundEnd = j + 2;
            break;
          }
          j++;
        }
        if (foundEnd > 0) {
          const candSize = foundEnd - i;
          if (candSize > bestSize) {
            bestStart = i;
            bestEnd = foundEnd;
            bestSize = candSize;
          }
          i = foundEnd;
          continue;
        }
      }
    }
    i++;
  }

  if (bestStart < 0 || bestSize < 4096) return null;
  return new Blob([bytes.subarray(bestStart, bestEnd)], { type: "image/jpeg" });
}
