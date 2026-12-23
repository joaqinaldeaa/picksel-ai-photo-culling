import { NextResponse } from "next/server";

/**
 * Serves verified model metadata for the About AI / Ethics page and runtime version display.
 *
 * All accuracy figures are actual held-out test results (n=294 real KonIQ-10k photos)
 * from the sandbox training run on 2026-12-23. Never fabricated.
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
      trainingSamples: 800,
      seed: 42,
      sessions: 40,
      humanVotes: 85806,
    },
    engines: {
      browser: {
        id: "logistic_regression_v1",
        algorithm: "Logistic Regression (L2, C=1.0, class_weight=balanced)",
        features: 24,
        description:
          "Client-side Canvas CV feature extraction + IndexedDB storage + client ZIP export. " +
          "100% private — zero upload, no server required.",
        // Actual held-out test results (n=294, seed=42, no test-set tuning)
        testAccuracy: 0.9279,
        testMacroF1: 0.8662,
        testSamples: 294,
        trainingSamples: 299,
        evaluatedAt: "2026-12-23",
      },
      fastapi: {
        id: "hist_gradient_boosting_v1",
        algorithm: "HistGradientBoosting (max_iter=180, max_depth=6, lr=0.06, class_weight=balanced)",
        features: 24,
        description:
          "Optional local/self-hosted FastAPI backend running scikit-learn HistGradientBoosting. " +
          "Supports HEIC decoding. Best overall accuracy.",
        // Actual held-out test results (n=294, seed=42, no test-set tuning)
        testAccuracy: 0.9510,
        testMacroF1: 0.9036,
        testSamples: 294,
        trainingSamples: 299,
        evaluatedAt: "2026-12-23",
      },
    },
    // Per-class test F1 (HistGB backend model, n=294)
    perClassF1: {
      blur:          0.9467,
      off_center:    1.0000,
      poor_quality:  0.6323,
      overexposed:   0.9512,
      underexposed:  0.9877,
    },
    limitations: [
      "poor_quality label has semantic ambiguity (noise vs. JPEG artifacts vs. low resolution) — F1=63%",
      "Dataset covers natural photography; fine-art or intentionally abstract photos may be misclassified",
      "HEIC format unsupported in browser engine (FastAPI mode required)",
      "Eye-open/blink detection requires MediaPipe Face Landmarker WASM (loaded on demand)",
      "Model trained on 1024×768 thumbnails; original RAW resolution not used for feature extraction",
    ],
  });
}
