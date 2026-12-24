import exifr from "exifr";
import type { FaceBox, SessionSettings } from "../types";
import { detectFacesAndBlink } from "./faceLandmarker";
import { extractRawPreviewBlob, isRawExtension } from "./rawPreview";
import { evaluateFeatures, type EvaluatedResult } from "./scoring";

const RULE_OF_THIRDS_POINTS: Array<[number, number]> = [
  [1 / 3, 1 / 3],
  [2 / 3, 1 / 3],
  [1 / 3, 2 / 3],
  [2 / 3, 2 / 3],
];

const WORKING_MAX_SIDE = 512;
const THUMB_MAX_SIDE = 480;
const NATIVE_CROP_SIDE = 512;

export interface BrowserAnalysisOutput {
  width: number;
  height: number;
  fileSize: number;
  exifSummary: string;
  capturedAt: string | null;
  dhash: string;
  faces: FaceBox[];
  eyesClosed: boolean;
  thumbBlob: Blob;
  features: Record<string, number>;
  histogram: number[];
  evaluation: EvaluatedResult;
  modelVersion: string;
}

function formatExposureTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  if (seconds >= 0.5) return `${seconds.toFixed(1)}s`;
  const denom = Math.round(1 / seconds);
  return denom > 0 ? `1/${denom}s` : "";
}

async function extractExifMetadataBrowser(
  file: Blob
): Promise<{ exifSummary: string; capturedAt: string | null }> {
  try {
    const data = await exifr.parse(file, {
      pick: ["FocalLength", "FNumber", "ExposureTime", "ISO", "DateTimeOriginal", "CreateDate"],
    });
    if (!data) return { exifSummary: "", capturedAt: null };

    const parts: string[] = [];
    if (typeof data.FocalLength === "number" && data.FocalLength > 0) {
      parts.push(`${Math.round(data.FocalLength)}mm`);
    }
    if (typeof data.FNumber === "number" && data.FNumber > 0) {
      parts.push(`f/${Number(data.FNumber.toFixed(1))}`);
    }
    if (typeof data.ExposureTime === "number" && data.ExposureTime > 0) {
      const shutter = formatExposureTime(data.ExposureTime);
      if (shutter) parts.push(shutter);
    }
    if (typeof data.ISO === "number" && data.ISO > 0) {
      parts.push(`ISO ${Math.round(data.ISO)}`);
    }

    let capturedAt: string | null = null;
    const dt = data.DateTimeOriginal ?? data.CreateDate;
    if (dt instanceof Date && Number.isFinite(dt.getTime())) {
      capturedAt = dt.toISOString();
    } else if (typeof dt === "string" && dt.length >= 19) {
      capturedAt = dt;
    }

    return { exifSummary: parts.join(" · "), capturedAt };
  } catch {
    return { exifSummary: "", capturedAt: null };
  }
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gagal membuat thumbnail JPEG."));
      },
      "image/jpeg",
      quality
    );
  });
}

function percentileFromHist(hist256: Uint32Array, total: number, pct: number): number {
  const target = (pct / 100) * total;
  let acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist256[i];
    if (acc >= target) return i;
  }
  return 255;
}

/** 64-bit perceptual difference hash (dHash) matching ml/features.py:compute_dhash_hex. */
function computeDhashHex(bitmap: ImageBitmap): string {
  const c = document.createElement("canvas");
  c.width = 9;
  c.height = 8;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return "";
  ctx.drawImage(bitmap, 0, 0, 9, 8);
  const px = ctx.getImageData(0, 0, 9, 8).data;

  const luma = new Float32Array(72);
  for (let i = 0, p = 0; i < 72; i++, p += 4) {
    luma[i] = 0.299 * px[p] + 0.587 * px[p + 1] + 0.114 * px[p + 2];
  }

  let hex = "";
  for (let row = 0; row < 8; row++) {
    let byteVal = 0;
    for (let col = 0; col < 8; col++) {
      const left = luma[row * 9 + col];
      const right = luma[row * 9 + col + 1];
      byteVal = (byteVal << 1) | (right > left ? 1 : 0);
    }
    hex += byteVal.toString(16).padStart(2, "0");
  }
  return hex;
}

function computeSharpnessMetrics(
  gray: Float32Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): { lapVar: number; tenengrad: number } {
  const sx = Math.max(1, x0);
  const sy = Math.max(1, y0);
  const ex = Math.min(w - 2, x1);
  const ey = Math.min(h - 2, y1);
  if (ex <= sx || ey <= sy) return { lapVar: 0, tenengrad: 0 };

  let lapSum = 0;
  let lapSqSum = 0;
  let tenSum = 0;
  let count = 0;

  for (let y = sy; y <= ey; y++) {
    const row = y * w;
    const prevRow = (y - 1) * w;
    const nextRow = (y + 1) * w;
    for (let x = sx; x <= ex; x++) {
      const c = gray[row + x];
      const up = gray[prevRow + x];
      const dn = gray[nextRow + x];
      const lt = gray[row + x - 1];
      const rt = gray[row + x + 1];

      const lap = up + dn + lt + rt - 4 * c;
      lapSum += lap;
      lapSqSum += lap * lap;

      const gx =
        -gray[prevRow + x - 1] +
        gray[prevRow + x + 1] -
        2 * lt +
        2 * rt -
        gray[nextRow + x - 1] +
        gray[nextRow + x + 1];
      const gy =
        -gray[prevRow + x - 1] -
        2 * up -
        gray[prevRow + x + 1] +
        gray[nextRow + x - 1] +
        2 * dn +
        gray[nextRow + x + 1];
      tenSum += gx * gx + gy * gy;
      count++;
    }
  }

  if (count === 0) return { lapVar: 0, tenengrad: 0 };
  const meanLap = lapSum / count;
  const lapVar = Math.max(0, lapSqSum / count - meanLap * meanLap);
  const tenengrad = tenSum / count;
  return { lapVar, tenengrad };
}

function computeImmerkaerNoise(gray: Float32Array, w: number, h: number): number {
  if (w < 8 || h < 8) return 0;
  let absSum = 0;
  for (let y = 1; y < h - 1; y++) {
    const prev = (y - 1) * w;
    const cur = y * w;
    const next = (y + 1) * w;
    for (let x = 1; x < w - 1; x++) {
      const val =
        gray[prev + x - 1] -
        2 * gray[prev + x] +
        gray[prev + x + 1] -
        2 * gray[cur + x - 1] +
        4 * gray[cur + x] -
        2 * gray[cur + x + 1] +
        gray[next + x - 1] -
        2 * gray[next + x] +
        gray[next + x + 1];
      absSum += Math.abs(val);
    }
  }
  return (absSum * Math.sqrt(Math.PI / 2)) / (6 * (w - 2) * (h - 2));
}

function computeJpegBlockiness(gray: Float32Array, w: number, h: number): number {
  if (w < 24 || h < 24) return 1;
  let hbSum = 0;
  let hbCnt = 0;
  let hiSum = 0;
  let hiCnt = 0;
  let vbSum = 0;
  let vbCnt = 0;
  let viSum = 0;
  let viCnt = 0;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w - 1; x++) {
      const diff = Math.abs(gray[row + x + 1] - gray[row + x]);
      if (x % 8 === 7) {
        hbSum += diff;
        hbCnt++;
      } else {
        hiSum += diff;
        hiCnt++;
      }
    }
  }
  for (let y = 0; y < h - 1; y++) {
    const row = y * w;
    const next = (y + 1) * w;
    const isBoundary = y % 8 === 7;
    for (let x = 0; x < w; x++) {
      const diff = Math.abs(gray[next + x] - gray[row + x]);
      if (isBoundary) {
        vbSum += diff;
        vbCnt++;
      } else {
        viSum += diff;
        viCnt++;
      }
    }
  }

  const bMean = 0.5 * ((hbCnt > 0 ? hbSum / hbCnt : 0) + (vbCnt > 0 ? vbSum / vbCnt : 0));
  const iMean = 0.5 * ((hiCnt > 0 ? hiSum / hiCnt : 0) + (viCnt > 0 ? viSum / viCnt : 0));
  return bMean / (iMean + 1e-3);
}

function locateSubjectSaliency(
  gray: Float32Array,
  w: number,
  h: number
): { cx: number; cy: number; x0: number; y0: number; x1: number; y1: number; areaRatio: number } {
  const gw = 32;
  const gh = 24;
  const cellW = w / gw;
  const cellH = h / gh;
  const grid = new Float32Array(gw * gh);

  let meanAll = 0;
  for (let i = 0; i < gray.length; i++) meanAll += gray[i];
  meanAll /= Math.max(1, gray.length);

  let maxEnergy = 0;
  for (let gy = 0; gy < gh; gy++) {
    const sy = Math.floor(gy * cellH);
    const ey = Math.min(h - 2, Math.floor((gy + 1) * cellH));
    for (let gx = 0; gx < gw; gx++) {
      const sx = Math.floor(gx * cellW);
      const ex = Math.min(w - 2, Math.floor((gx + 1) * cellW));
      let edgeAcc = 0;
      let contrastAcc = 0;
      let cnt = 0;
      for (let y = Math.max(1, sy); y <= ey; y += 2) {
        const row = y * w;
        for (let x = Math.max(1, sx); x <= ex; x += 2) {
          const c = gray[row + x];
          const dx = Math.abs(gray[row + x + 1] - gray[row + x - 1]);
          const dy = Math.abs(gray[(y + 1) * w + x] - gray[(y - 1) * w + x]);
          edgeAcc += dx + dy;
          contrastAcc += Math.abs(c - meanAll);
          cnt++;
        }
      }
      const val = cnt > 0 ? (edgeAcc / cnt) * 1.4 + (contrastAcc / cnt) * 0.4 : 0;
      grid[gy * gw + gx] = val;
      if (val > maxEnergy) maxEnergy = val;
    }
  }

  if (maxEnergy <= 1e-4) {
    return {
      cx: 0.5,
      cy: 0.5,
      x0: Math.floor(w * 0.25),
      y0: Math.floor(h * 0.25),
      x1: Math.floor(w * 0.75),
      y1: Math.floor(h * 0.75),
      areaRatio: 0.25,
    };
  }

  const sorted = Array.from(grid).sort((a, b) => a - b);
  const thresh = sorted[Math.floor(sorted.length * 0.78)];
  let wSum = 0;
  let xSum = 0;
  let ySum = 0;
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const v = grid[gy * gw + gx];
      if (v >= thresh) {
        wSum += v;
        xSum += ((gx + 0.5) / gw) * v;
        ySum += ((gy + 0.5) / gh) * v;
      }
    }
  }

  const cx = wSum > 0 ? Math.max(0, Math.min(1, xSum / wSum)) : 0.5;
  const cy = wSum > 0 ? Math.max(0, Math.min(1, ySum / wSum)) : 0.5;
  const halfW = Math.max(16, Math.round(w * 0.2));
  const halfH = Math.max(16, Math.round(h * 0.2));
  const px = Math.round(cx * w);
  const py = Math.round(cy * h);
  const x0 = Math.max(1, px - halfW);
  const y0 = Math.max(1, py - halfH);
  const x1 = Math.min(w - 2, px + halfW);
  const y1 = Math.min(h - 2, py + halfH);
  const areaRatio = ((x1 - x0) * (y1 - y0)) / Math.max(1, w * h);
  return { cx, cy, x0, y0, x1, y1, areaRatio };
}

/**
 * Extract an 8px-aligned native 1:1 grayscale crop around (cxNorm, cyNorm)
 * so 24-45MP downscaling does not destroy JPEG 8x8 blocks, high-ISO noise, or soft eye focus.
 */
function extractNativeCropGray(
  bitmap: ImageBitmap,
  cxNorm: number,
  cyNorm: number
): { gray: Float32Array; w: number; h: number } | null {
  const cw = Math.min(bitmap.width, NATIVE_CROP_SIDE);
  const ch = Math.min(bitmap.height, NATIVE_CROP_SIDE);
  if (cw < 32 || ch < 32) return null;

  const px = Math.round(cxNorm * bitmap.width);
  const py = Math.round(cyNorm * bitmap.height);
  let sx = Math.max(0, Math.min(bitmap.width - cw, px - Math.floor(cw / 2)));
  let sy = Math.max(0, Math.min(bitmap.height - ch, py - Math.floor(ch / 2)));
  sx = Math.floor(sx / 8) * 8;
  sy = Math.floor(sy / 8) * 8;

  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(bitmap, sx, sy, cw, ch, 0, 0, cw, ch);
  const data = ctx.getImageData(0, 0, cw, ch).data;
  const gray = new Float32Array(cw * ch);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }
  return { gray, w: cw, h: ch };
}

export async function analyzeImageInBrowser(
  file: Blob,
  settings: SessionSettings,
  filename = ""
): Promise<BrowserAnalysisOutput> {
  // Support Camera RAW files (CR2/CR3/NEF/ARW/DNG/RAF/ORF/RW2) via fast embedded JPEG preview
  let decodeBlob: Blob = file;
  if (filename && isRawExtension(filename)) {
    const preview = await extractRawPreviewBlob(file);
    if (!preview) {
      throw new Error(`Preview JPEG tertanam tidak ditemukan pada RAW '${filename}'.`);
    }
    decodeBlob = preview;
  }

  const bitmap = await createImageBitmap(decodeBlob);
  const origW = bitmap.width;
  const origH = bitmap.height;

  try {
    // 1. Generate <= 480px JPEG thumbnail
    const thumbScale = Math.min(1, THUMB_MAX_SIDE / Math.max(origW, origH));
    const tw = Math.max(16, Math.round(origW * thumbScale));
    const th = Math.max(16, Math.round(origH * thumbScale));
    const thumbCanvas = document.createElement("canvas");
    thumbCanvas.width = tw;
    thumbCanvas.height = th;
    const tCtx = thumbCanvas.getContext("2d");
    if (!tCtx) throw new Error("Canvas 2D tidak tersedia di browser.");
    tCtx.drawImage(bitmap, 0, 0, tw, th);
    const thumbBlob = await canvasToJpegBlob(thumbCanvas, 0.82);

    // 2. Working luminance canvas (<= 512px) for fast deterministic CV & MediaPipe Face/Blink
    const workScale = Math.min(1, WORKING_MAX_SIDE / Math.max(origW, origH));
    const ww = Math.max(32, Math.round(origW * workScale));
    const wh = Math.max(32, Math.round(origH * workScale));
    const workCanvas = document.createElement("canvas");
    workCanvas.width = ww;
    workCanvas.height = wh;
    const wCtx = workCanvas.getContext("2d", { willReadFrequently: true });
    if (!wCtx) throw new Error("Canvas 2D tidak tersedia di browser.");
    wCtx.drawImage(bitmap, 0, 0, ww, wh);
    const pixels = wCtx.getImageData(0, 0, ww, wh).data;

    const n = ww * wh;
    const gray = new Float32Array(n);
    const hist256 = new Uint32Array(256);
    const hist64 = new Array<number>(64).fill(0);
    let lumaSum = 0;
    let lumaSqSum = 0;
    let clippedCount = 0;
    let darkCount = 0;

    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const yVal = 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
      gray[i] = yVal;
      const bin = Math.min(255, Math.max(0, Math.round(yVal)));
      hist256[bin]++;
      hist64[bin >> 2]++;
      lumaSum += yVal;
      lumaSqSum += yVal * yVal;
      if (yVal > 250) clippedCount++;
      if (yVal < 40) darkCount++;
    }

    const meanLuma = lumaSum / n;
    const stdLuma = Math.sqrt(Math.max(0, lumaSqSum / n - meanLuma * meanLuma));
    const p05 = percentileFromHist(hist256, n, 5);
    const p50 = percentileFromHist(hist256, n, 50);
    const p95 = percentileFromHist(hist256, n, 95);
    const pctClipped = clippedCount / n;
    const pctDark = darkCount / n;

    let entropy = 0;
    for (let i = 0; i < 256; i++) {
      if (hist256[i] > 0) {
        const pr = hist256[i] / n;
        entropy -= pr * Math.log2(pr);
      }
    }

    // 3. On-device MediaPipe Face Landmarker (Face Box + Eyes Closed + Smile)
    const faceRes = await detectFacesAndBlink(workCanvas);
    const primaryFace = faceRes.primaryFace;

    let subj = locateSubjectSaliency(gray, ww, wh);
    let hasFace = 0;
    if (primaryFace) {
      hasFace = 1;
      const fx0 = Math.max(1, Math.round(primaryFace.x * ww));
      const fy0 = Math.max(1, Math.round(primaryFace.y * wh));
      const fx1 = Math.min(ww - 2, Math.round((primaryFace.x + primaryFace.w) * ww));
      const fy1 = Math.min(wh - 2, Math.round((primaryFace.y + primaryFace.h) * wh));
      subj = {
        cx: primaryFace.x + primaryFace.w / 2,
        cy: primaryFace.y + primaryFace.h / 2,
        x0: fx0,
        y0: fy0,
        x1: Math.max(fx0 + 8, fx1),
        y1: Math.max(fy0 + 8, fy1),
        areaRatio: primaryFace.w * primaryFace.h,
      };
    }

    const globalSharp = computeSharpnessMetrics(gray, ww, wh, 1, 1, ww - 2, wh - 2);
    let subjSharp = computeSharpnessMetrics(gray, ww, wh, subj.x0, subj.y0, subj.x1, subj.y1);

    // 4. Native 1:1 Crop Analysis (Fixes Audit Bug #4 — preserves high-res eye focus, noise, & JPEG blocks)
    let noiseEst = computeImmerkaerNoise(gray, ww, wh);
    let blockiness = computeJpegBlockiness(gray, ww, wh);
    if (Math.max(origW, origH) > WORKING_MAX_SIDE) {
      // Focus native 1:1 crop slightly toward the upper half of a face (eye region)
      const cropCy = primaryFace ? primaryFace.y + primaryFace.h * 0.38 : subj.cy;
      const nativeCrop = extractNativeCropGray(bitmap, subj.cx, cropCy);
      if (nativeCrop) {
        noiseEst = computeImmerkaerNoise(nativeCrop.gray, nativeCrop.w, nativeCrop.h);
        blockiness = computeJpegBlockiness(nativeCrop.gray, nativeCrop.w, nativeCrop.h);
        const nativeSharp = computeSharpnessMetrics(
          nativeCrop.gray,
          nativeCrop.w,
          nativeCrop.h,
          1,
          1,
          nativeCrop.w - 2,
          nativeCrop.h - 2
        );
        if (nativeSharp.lapVar > 0) {
          // v4 capped blend: native 1:1 crop improves subject sharpness, but only
          // up to 2× what the subject patch already shows. This prevents a sharp
          // background (flowers, textures) from masking a soft subject — the old
          // Math.max(subj, native * 1.15) with an uncapped native global value would
          // let a busy scene background pass a blurry subject through the blur check.
          const lapCap = subjSharp.lapVar * 2.0;
          const tenCap = subjSharp.tenengrad * 2.0;
          const nativeBoostLap = Math.min(nativeSharp.lapVar * 1.1, lapCap);
          const nativeBoostTen = Math.min(nativeSharp.tenengrad * 1.1, tenCap);
          subjSharp = {
            lapVar: Math.max(subjSharp.lapVar, nativeBoostLap),
            tenengrad: Math.max(subjSharp.tenengrad, nativeBoostTen),
          };
        }
      }
    }

    // Populate per-face sharpness for Survey Mode & Key-Face strip
    const enrichedFaces: FaceBox[] = faceRes.faces.map((f) => {
      const fx0 = Math.max(1, Math.round(f.x * ww));
      const fy0 = Math.max(1, Math.round(f.y * wh));
      const fx1 = Math.min(ww - 2, Math.round((f.x + f.w) * ww));
      const fy1 = Math.min(wh - 2, Math.round((f.y + f.h) * wh));
      const fs = computeSharpnessMetrics(gray, ww, wh, fx0, fy0, Math.max(fx0 + 4, fx1), Math.max(fy0 + 4, fy1));
      return { ...f, eyeSharpness: Number(fs.lapVar.toFixed(1)) };
    });

    const offsetCenter = Math.hypot(subj.cx - 0.5, subj.cy - 0.5);
    const offsetThirds = Math.min(
      ...RULE_OF_THIRDS_POINTS.map(([tx, ty]) => Math.hypot(subj.cx - tx, subj.cy - ty))
    );
    const hfRatio = Math.min(0.65, Math.sqrt(globalSharp.tenengrad) / 220);

    const features: Record<string, number> = {
      laplacian_var_global: Number(globalSharp.lapVar.toFixed(2)),
      laplacian_var_subject: Number(subjSharp.lapVar.toFixed(2)),
      tenengrad_global: Number(globalSharp.tenengrad.toFixed(2)),
      tenengrad_subject: Number(subjSharp.tenengrad.toFixed(2)),
      high_freq_ratio: Number(hfRatio.toFixed(4)),
      mean_luminance: Number(meanLuma.toFixed(2)),
      std_luminance: Number(stdLuma.toFixed(2)),
      p05_luminance: p05,
      p50_luminance: p50,
      p95_luminance: p95,
      pct_clipped_highlights: Number(pctClipped.toFixed(4)),
      pct_dark_pixels: Number(pctDark.toFixed(4)),
      dynamic_range: p95 - p05,
      hist_entropy: Number(entropy.toFixed(3)),
      subject_cx: Number(subj.cx.toFixed(4)),
      subject_cy: Number(subj.cy.toFixed(4)),
      subject_offset_center: Number(offsetCenter.toFixed(4)),
      subject_offset_thirds: Number(offsetThirds.toFixed(4)),
      has_detected_face: hasFace,
      subject_area_ratio: Number(subj.areaRatio.toFixed(4)),
      noise_estimate: Number(noiseEst.toFixed(2)),
      jpeg_blockiness: Number(blockiness.toFixed(3)),
      resolution_mp: Number(((origW * origH) / 1_000_000).toFixed(2)),
      min_dimension: Math.min(origW, origH),
    };

    const dhash = computeDhashHex(bitmap);
    const evaluation = evaluateFeatures(
      features,
      settings.thresholds,
      settings.compositionMode,
      enrichedFaces
    );
    const { exifSummary, capturedAt } = await extractExifMetadataBrowser(decodeBlob);

    return {
      width: origW,
      height: origH,
      fileSize: file.size,
      exifSummary,
      capturedAt,
      dhash,
      faces: enrichedFaces,
      eyesClosed: faceRes.anyEyesClosed,
      thumbBlob,
      features,
      histogram: hist64,
      evaluation,
      modelVersion: evaluation.modelVersion,
    };
  } finally {
    bitmap.close();
  }
}
