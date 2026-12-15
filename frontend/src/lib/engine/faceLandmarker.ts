import type { FaceBox } from "../types";

/**
 * On-device Google AI Edge MediaPipe Face Landmarker wrapper.
 *
 * Model Provenance:
 *   - Pipeline: BlazeFace Short-Range + FaceMesh V2 (478 3D landmarks) + 52 ARKit Blendshapes MLP-Mixer
 *   - License: Apache 2.0 (Google AI Edge / MediaPipe)
 *   - Privacy: Runs 100% locally in browser WASM/WebGL; zero photos leave the user's device.
 *
 * Gracefully degrades to [] if offline or if WebGL/WASM initialization fails.
 */

type FaceLandmarkerInstance = {
  detect: (image: HTMLCanvasElement | ImageBitmap) => {
    faceLandmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    faceBlendshapes?: Array<{
      categories: Array<{ categoryName: string; score: number }>;
    }>;
  };
};

const MEDIAPIPE_WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const FACE_LANDMARKER_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

let landmarkerPromise: Promise<FaceLandmarkerInstance | null> | null = null;
let landmarkerDisabled = false;

async function getFaceLandmarker(): Promise<FaceLandmarkerInstance | null> {
  if (landmarkerDisabled || typeof window === "undefined") return null;
  if (landmarkerPromise) return landmarkerPromise;

  landmarkerPromise = (async () => {
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const instance = await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: FACE_LANDMARKER_MODEL_URL,
          delegate: "GPU",
        },
        runningMode: "IMAGE",
        numFaces: 6,
        minFaceDetectionConfidence: 0.45,
        minFacePresenceConfidence: 0.45,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: false,
      });
      return instance as unknown as FaceLandmarkerInstance;
    } catch {
      // Retry once on CPU delegate if GPU WebGL delegate is unavailable
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
        const instance = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: FACE_LANDMARKER_MODEL_URL,
            delegate: "CPU",
          },
          runningMode: "IMAGE",
          numFaces: 6,
          minFaceDetectionConfidence: 0.45,
          minFacePresenceConfidence: 0.45,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: false,
        });
        return instance as unknown as FaceLandmarkerInstance;
      } catch {
        landmarkerDisabled = true;
        return null;
      }
    }
  })();

  return landmarkerPromise;
}

export interface DetectedFaceResult {
  faces: FaceBox[];
  anyEyesClosed: boolean;
  primaryFace: FaceBox | null;
}

/**
 * Detect up to 6 faces on a working canvas and compute Eyes-Closed (blink)
 * & Smile scores from ARKit Face Blendshapes.
 */
export async function detectFacesAndBlink(
  canvas: HTMLCanvasElement
): Promise<DetectedFaceResult> {
  const empty: DetectedFaceResult = { faces: [], anyEyesClosed: false, primaryFace: null };
  const landmarker = await getFaceLandmarker();
  if (!landmarker) return empty;

  try {
    const res = landmarker.detect(canvas);
    const landmarksList = res.faceLandmarks ?? [];
    const blendshapesList = res.faceBlendshapes ?? [];
    if (landmarksList.length === 0) return empty;

    const faces: FaceBox[] = [];
    for (let i = 0; i < landmarksList.length; i++) {
      const pts = landmarksList[i];
      if (!pts || pts.length < 10) continue;

      let minX = 1;
      let minY = 1;
      let maxX = 0;
      let maxY = 0;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }

      // Add modest 12% framing margin around the mesh for clean Key-Face crops
      const rawW = Math.max(0.02, maxX - minX);
      const rawH = Math.max(0.02, maxY - minY);
      const padX = rawW * 0.14;
      const padY = rawH * 0.18;
      const x = Math.max(0, minX - padX);
      const y = Math.max(0, minY - padY);
      const w = Math.min(1 - x, rawW + padX * 2);
      const h = Math.min(1 - y, rawH + padY * 2);

      let blinkLeft = 0;
      let blinkRight = 0;
      let smileLeft = 0;
      let smileRight = 0;
      const cats = blendshapesList[i]?.categories ?? [];
      for (const c of cats) {
        if (c.categoryName === "eyeBlinkLeft") blinkLeft = c.score;
        else if (c.categoryName === "eyeBlinkRight") blinkRight = c.score;
        else if (c.categoryName === "mouthSmileLeft") smileLeft = c.score;
        else if (c.categoryName === "mouthSmileRight") smileRight = c.score;
      }

      // A blink occurs when both eyes close strongly or average blink >= 0.48
      const blinkMean = 0.5 * (blinkLeft + blinkRight);
      const blinkMin = Math.min(blinkLeft, blinkRight);
      const blinkScore = Number(Math.max(blinkMean, blinkMin * 1.1).toFixed(3));
      const eyesClosed = blinkMean >= 0.48 || (blinkLeft >= 0.55 && blinkRight >= 0.55);
      const smileScore = Number((0.5 * (smileLeft + smileRight)).toFixed(3));

      faces.push({
        x: Number(x.toFixed(4)),
        y: Number(y.toFixed(4)),
        w: Number(w.toFixed(4)),
        h: Number(h.toFixed(4)),
        blinkScore,
        smileScore,
        eyesClosed,
        eyeSharpness: 0,
      });
    }

    // Sort largest/most prominent face first
    faces.sort((a, b) => b.w * b.h - a.w * a.h);
    return {
      faces,
      anyEyesClosed: faces.some((f) => f.eyesClosed),
      primaryFace: faces[0] ?? null,
    };
  } catch {
    return empty;
  }
}
