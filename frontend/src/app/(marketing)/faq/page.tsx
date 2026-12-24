import type { Metadata } from "next";

export const metadata: Metadata = { title: "FAQ" };

const QUESTIONS = [
  {
    q: "What is Picksel?",
    a: "Picksel is an open-source AI-assisted photo culling tool. It evaluates the technical quality of each photo in your collection — sharpness, exposure, composition — and labels them before you begin editing. It runs locally on your computer: no account, no cloud upload, no external service.",
  },
  {
    q: "How does the AI quality assessment work?",
    a: "Picksel extracts 24 computer-vision features per image (Laplacian sharpness, luminance statistics, composition centroid, edge density, etc.) and passes them through an EnsembleMultiLabel classifier. The ensemble is four independent models (Logistic Regression, Random Forest, Gradient Boosting, and SVM RBF) trained on KonIQ-10k, a dataset of 10,073 real photographs with multi-label quality annotations. Each model votes with a probability score; the ensemble averages them and applies per-label thresholds.",
  },
  {
    q: "Which image formats are supported?",
    a: "In browser mode: JPG, PNG, WebP. With the FastAPI backend running locally: additionally HEIC (via pillow-heif) and camera RAW files (CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2) — the backend extracts the embedded JPEG preview for analysis.",
  },
  {
    q: "How do I upload photographs?",
    a: "Open the workspace at /app. Click 'New Session', then drag and drop files or use the file picker. There is no server upload — files stay on your device. In browser mode, images are stored temporarily in IndexedDB. In FastAPI mode, they are saved to your local /backend/storage/ directory.",
  },
  {
    q: "Does Picksel automatically delete or move photographs?",
    a: "No. Picksel never modifies, moves, or deletes original files. It reads them to extract features and stores assessments in a local database. The original files are never changed.",
  },
  {
    q: "How long does processing take?",
    a: "In browser mode, processing speed depends on your device. A modern laptop typically handles 10–20 photos per second. In FastAPI mode with the full ensemble, expect roughly 1–3 seconds per photo for initial feature extraction; the ensemble inference itself is fast once the model is loaded. Large collections (500+ photos) run well in both modes.",
  },
  {
    q: "How accurate is the model?",
    a: "On the held-out test split (1,986 photos from KonIQ-10k, never seen during training): overall accuracy 96.98%, macro-F1 89.60%, exact-match ratio 85.65%. Per-label F1: blur 93.44%, off-center 98.85%, overexposed 95.57%, underexposed 99.30%, poor quality 60.85%. The 'poor quality' label has the lowest precision because it covers composite cases not easily separated by a single defect.",
  },
  {
    q: "Can I adjust the sensitivity of the detection?",
    a: "Yes. Each label has an independent probability threshold (default: blur 0.52, off-center 0.46, poor quality 0.50, overexposed 0.54, underexposed 0.52). Open the settings drawer in the workspace to adjust them. Lowering a threshold increases sensitivity (more photos flagged); raising it increases precision (fewer false positives).",
  },
  {
    q: "What happens if an upload fails?",
    a: "The workspace shows a per-file error message with the reason (unsupported format, corrupt file, oversized file). You can remove the failed file and retry. Valid files in the same batch are still processed.",
  },
  {
    q: "Is my data sent anywhere?",
    a: "No. Picksel runs entirely on your machine. The browser engine uses a JSON-weight Logistic Regression model and does not make any network requests for analysis. The FastAPI backend, if you run it, listens on localhost only. Neither mode sends photo data to external servers.",
  },
  {
    q: "How do I install the FastAPI backend?",
    a: "Clone the GitHub repository, install Python 3.11+ and the requirements in /backend/requirements.txt, then run 'uvicorn backend.app.main:app' (or use start-backend.ps1 on Windows). The workspace will automatically detect when the backend is running on localhost:8000 and switch to FastAPI mode.",
  },
  {
    q: "Is Picksel free?",
    a: "Yes. Picksel is fully open-source under the MIT license. The model training data (KonIQ-10k) is used under its academic IQA research license. See /ethics for dataset provenance details.",
  },
];

export default function FAQPage() {
  return (
    <div className="bg-[var(--ivory)]">
      <section className="max-w-7xl mx-auto px-5 py-20 reveal">
        <p className="section-label mb-6">FAQ</p>
        <h1 className="font-display text-5xl md:text-5xl text-[var(--charcoal)] max-w-xl leading-tight">
          Common questions.
        </h1>
      </section>

      <section className="max-w-3xl mx-auto px-5 pb-24">
        <div className="space-y-1">
          {QUESTIONS.map((faq, i) => (
            <details key={i} className="group border border-[var(--border-warm)] rounded-sm bg-white overflow-hidden reveal stagger-child">
              <summary className="flex items-center justify-between gap-4 px-6 py-5 cursor-pointer list-none select-none">
                <span className="text-sm font-semibold text-[var(--charcoal)] leading-snug pr-4">
                  {faq.q}
                </span>
                <span className="acc-icon shrink-0 w-5 h-5 flex items-center justify-center rounded-full border border-[var(--border-warm)] text-[var(--ink-muted)] font-light text-lg leading-none">
                  +
                </span>
              </summary>
              <div className="acc-body px-6 pb-5">
                <div className="divider mb-4 opacity-50" />
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{faq.a}</p>
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
