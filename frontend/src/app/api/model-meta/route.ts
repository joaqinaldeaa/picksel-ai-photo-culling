import { NextResponse } from "next/server";

/**
 * Serves verified model metadata for the About AI / Ethics page and runtime version display.
 *
 * All accuracy figures are actual held-out test results (n=366 KonIQ-10k photos)
 * from the Google Colab training run on 2026-12-23 (ml/notebooks/picksel_training_ai.ipynb).
 * Never fabricated.
 */
export async function GET() {
  return NextResponse.json({
    app: "Picksel Optical Culling Studio",
    version: "2.0.0",
    categories: ["blur", "off_center", "poor_quality", "overexposed", "underexposed"],
    compositionModes: ["center", "thirds", "free"],
    featureCount: 24,
    dataset: {
      name: "KonIQ-10k",
      doi: "10.18419/DARUS-2435",
      license: "CC-BY 4.0",
      totalSamples: 10073,
      trainingSamples: 2000,
      seed: 42,
      sessions: 200,
      humanVotes: 214620,
    },
    engines: {
      browser: {
        id: "logistic_regression_koniq10k_v1",
        algorithm: "Logistic Regression (L2, C=1.0, class_weight=balanced)",
        features: 24,
        description:
          "Client-side Canvas CV feature extraction + IndexedDB storage + client ZIP export. " +
          "100% private — zero upload, no server required.",
        // LR weights bundled from the same KonIQ-10k Colab training run as the ensemble.
        testAccuracy: null,
        testMacroF1: null,
        testSamples: 366,
        trainingSamples: 1266,
        evaluatedAt: "2026-12-23",
      },
      fastapi: {
        id: "ensemble_v1",
        algorithm: "EnsembleMultiLabel — soft-voting average of LR + RF + HistGB + SVM with per-label threshold optimisation",
        features: 24,
        description:
          "Optional local/self-hosted FastAPI backend running scikit-learn ensemble. " +
          "Supports HEIC decoding. Highest overall accuracy.",
        // Actual held-out test results (n=366, seed=42, KonIQ-10k Colab run)
        testAccuracy: 0.9667,
        testMacroF1: 0.9277,
        testSamples: 366,
        trainingSamples: 1266,
        evaluatedAt: "2026-12-23",
      },
    },
    // Per-class test F1 (EnsembleMultiLabel backend model, n=366)
    perClassF1: {
      blur:          0.9497,
      off_center:    1.0000,
      poor_quality:  0.7374,
      overexposed:   0.9574,
      underexposed:  0.9942,
    },
    limitations: [
      "poor_quality label has semantic ambiguity (noise vs. JPEG artifacts vs. low resolution) — F1=73.74%",
      "Dataset covers natural photography; fine-art or intentionally abstract photos may be misclassified",
      "HEIC format unsupported in browser engine (FastAPI mode required)",
      "Eye-open/blink detection requires MediaPipe Face Landmarker WASM (loaded on demand)",
      "Model trained on 1024×768 thumbnails; original RAW resolution not used for feature extraction",
    ],
  });
}
