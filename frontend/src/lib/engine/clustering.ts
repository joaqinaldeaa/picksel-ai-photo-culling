import type { DefectCategory, FaceBox } from "../types";

export interface ClusterablePhoto {
  id: string;
  filename: string;
  capturedAt?: string | null;
  dhash?: string | null;
  probabilities: Partial<Record<DefectCategory, number>>;
  features: Record<string, number>;
  faces?: FaceBox[];
  eyesClosed?: boolean;
}

export interface ClusterAssignment {
  clusterId: string | null;
  clusterSize: number;
  isClusterPick: boolean;
  qualityScore: number;
}

/** Compute Hamming distance between two 16-char hex 64-bit dHashes. */
export function dhashHammingDistance(a?: string | null, b?: string | null): number {
  if (!a || !b || a.length !== b.length) return 64;
  let dist = 0;
  for (let i = 0; i < a.length; i += 4) {
    const va = parseInt(a.slice(i, i + 4), 16);
    const vb = parseInt(b.slice(i, i + 4), 16);
    if (Number.isNaN(va) || Number.isNaN(vb)) return 64;
    let x = va ^ vb;
    while (x) {
      x &= x - 1;
      dist++;
    }
  }
  return dist;
}

/**
 * Compute a composite photo quality score (0..100) for ranking
 * frames inside a duplicate/burst stack.
 *
 * Prioritizes: Eyes Open > Subject/Eye Sharpness > Absence of Technical Defects > Smile/Expression.
 */
export function computeCompositeQualityScore(photo: ClusterablePhoto): number {
  const pBlur = photo.probabilities.blur ?? 0.5;
  const pPoor = photo.probabilities.poor_quality ?? 0.3;
  const pOver = photo.probabilities.overexposed ?? 0.2;
  const pUnder = photo.probabilities.underexposed ?? 0.2;
  const pOff = photo.probabilities.off_center ?? 0.0;

  const lapSub = photo.features.laplacian_var_subject ?? 0;
  const sharpBonus = Math.min(1, lapSub / 320) * 20;

  const defectPenalty =
    pBlur * 42 + pPoor * 20 + Math.max(pOver, pUnder) * 16 + pOff * 6;

  // Heavy penalty for closed eyes (blinks) — critical for wedding/portrait culling
  const blinkPenalty = photo.eyesClosed ? 26 : 0;

  // Modest reward for open-eyed smile expression when faces are present
  const maxSmile =
    photo.faces && photo.faces.length > 0
      ? Math.max(...photo.faces.map((f) => (f.eyesClosed ? 0 : f.smileScore)))
      : 0;
  const smileBonus = maxSmile * 6;

  const raw = 80 - defectPenalty - blinkPenalty + sharpBonus + smileBonus;
  return Number(Math.max(0, Math.min(100, raw)).toFixed(1));
}

function parseIsoMs(iso?: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Group burst/near-duplicate photos using perceptual 64-bit dHash similarity +
 * EXIF capture time proximity (<= 30 seconds), then auto-pick the single strongest
 * frame per cluster.
 *
 * v2 changes:
 * - Default hammingThreshold raised 10→15: burst frames of moving subjects change
 *   pose between shots, shifting dHash >10 bits even on identical scenes.
 * - Time window extended 20s→30s: event photography sequential bursts.
 * - When capturedAt is unavailable, fallback: compare against ALL recent clusters
 *   purely on dHash (sorted by filename already implies shoot order).
 * - Look-back window extended 14→20 recent clusters to catch long burst sequences.
 */
export function clusterDuplicatesAndAutoPick(
  photos: ClusterablePhoto[],
  hammingThreshold = 15
): Map<string, ClusterAssignment> {
  const ordered = [...photos].sort((a, b) => {
    const ta = parseIsoMs(a.capturedAt);
    const tb = parseIsoMs(b.capturedAt);
    if (ta !== null && tb !== null && ta !== tb) return ta - tb;
    return a.filename.localeCompare(b.filename);
  });

  const clusters: ClusterablePhoto[][] = [];

  for (const photo of ordered) {
    let placed = false;
    if (photo.dhash && clusters.length > 0) {
      const ts = parseIsoMs(photo.capturedAt);
      // Compare against up to the last 20 recent clusters
      const startIdx = Math.max(0, clusters.length - 20);
      for (let i = clusters.length - 1; i >= startIdx; i--) {
        const anchor = clusters[i][0];
        const anchorTs = parseIsoMs(anchor.capturedAt);
        // Time check: allow match when either side has no timestamp (filename-ordered)
        const timeOk = ts === null || anchorTs === null || Math.abs(ts - anchorTs) <= 30_000;
        if (timeOk && dhashHammingDistance(photo.dhash, anchor.dhash) <= hammingThreshold) {
          clusters[i].push(photo);
          placed = true;
          break;
        }
      }
    }
    if (!placed) {
      clusters.push([photo]);
    }
  }

  const result = new Map<string, ClusterAssignment>();
  let burstCounter = 0;

  for (const group of clusters) {
    if (group.length === 1) {
      const p = group[0];
      result.set(p.id, {
        clusterId: null,
        clusterSize: 1,
        isClusterPick: true,
        qualityScore: computeCompositeQualityScore(p),
      });
    } else {
      burstCounter++;
      const cid = `burst_${String(burstCounter).padStart(3, "0")}`;
      const scored = group.map((p) => ({
        photo: p,
        score: computeCompositeQualityScore(p),
      }));
      scored.sort((a, b) => b.score - a.score);
      const winnerId = scored[0].photo.id;

      for (const item of scored) {
        result.set(item.photo.id, {
          clusterId: cid,
          clusterSize: group.length,
          isClusterPick: item.photo.id === winnerId,
          qualityScore: item.score,
        });
      }
    }
  }

  return result;
}
