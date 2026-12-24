import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "How It Works" };

const STEPS = [
  {
    n: "01",
    title: "Import your photos",
    detail: [
      "Drop a folder or select individual files in the workspace.",
      "Supported formats: JPG, PNG, WebP, HEIC (via FastAPI), RAW (CR2/NEF/ARW/DNG/RAF/ORF/RW2 — embedded preview extracted).",
      "Files are stored locally. Browser engine: IndexedDB. FastAPI backend: local disk under /backend/storage/.",
      "No file size limit in browser mode. FastAPI enforces a 120 MB per-file cap (configurable).",
    ],
  },
  {
    n: "02",
    title: "Analyze the collection",
    detail: [
      "Each photo is processed for 24 computer-vision features using the cvAnalyzer module.",
      "Features include: Laplacian variance, gradient magnitude, FFT high-frequency ratio, edge density, mean luminance, luminance standard deviation, highlight clipping, shadow depth, centroid X/Y, local contrast, JPEG quality estimate, texture entropy, and more.",
      "The EnsembleMultiLabel model (four sub-models voting via soft probabilities) assigns a label probability for each of five defects.",
      "Photos shot within 3 seconds of each other are grouped into burst clusters by the clustering module.",
    ],
  },
  {
    n: "03",
    title: "Review the results",
    detail: [
      "Open the contact-sheet workspace. Every photo shows its quality label and decision state (undecided / keep / reject).",
      "Click any photo to open the loupe view: full-resolution preview, all five label probabilities, raw feature scores.",
      "Use A/B compare mode to place two photos side-by-side — useful for choosing the sharpest frame within a burst.",
      "Keyboard navigation: ← → to advance, K to keep, R to reject, Space to toggle the loupe.",
      "Filter by label type (blur only, overexposed only, etc.) or view all undecided photos.",
      "Adjust per-label thresholds in the settings drawer to increase or decrease sensitivity.",
    ],
  },
  {
    n: "04",
    title: "Export your selections",
    detail: [
      "ZIP archive: downloads only the photos you marked as kept, filenames preserved.",
      "CSV report: one row per photo with all five label probabilities, decision, and ISO timestamp.",
      "XMP sidecars: one .xmp file per kept photo, pre-filled with AI rating and color label — importable by Lightroom and Capture One.",
      "Session data persists between browser sessions (IndexedDB) or as a SQLite database (FastAPI backend).",
    ],
  },
];

export default function HowItWorksPage() {
  return (
    <div className="bg-[var(--ivory)]">
      <section className="max-w-7xl mx-auto px-5 py-20 reveal">
        <p className="section-label mb-6">How it works</p>
        <h1 className="font-display text-5xl md:text-6xl text-[var(--charcoal)] max-w-2xl leading-tight">
          Import, analyze, review, export.
        </h1>
        <p className="mt-5 text-[var(--ink-muted)] max-w-xl leading-relaxed">
          Picksel&apos;s workflow maps to how photographers already work —
          it inserts a one-step AI assessment between import and editing.
        </p>
      </section>

      {STEPS.map((step, idx) => (
        <section
          key={step.n}
          className={`border-t border-[var(--border-warm)] py-16 ${idx % 2 === 1 ? "bg-white" : ""}`}
        >
          <div className="max-w-7xl mx-auto px-5 grid md:grid-cols-[200px_1fr] gap-10 items-start">
            <div className="reveal reveal-left">
              <span className="font-display text-8xl text-[var(--border-warm)] leading-none block">
                {step.n}
              </span>
              <h2 className="font-display text-2xl text-[var(--charcoal)] mt-2 leading-tight">
                {step.title}
              </h2>
            </div>
            <ul className="space-y-3 mt-2">
              {step.detail.map((point, i) => (
                <li key={i} className="flex gap-3 text-sm text-[var(--ink-muted)] leading-relaxed reveal stagger-child">
                  <span className="shrink-0 mt-0.5 text-[var(--accent)] font-mono">→</span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}

      <section className="bg-[var(--charcoal)] py-16">
        <div className="max-w-7xl mx-auto px-5 flex flex-col md:flex-row gap-8 items-center justify-between reveal">
          <div>
            <h2 className="font-display text-3xl text-white">Ready to start?</h2>
            <p className="text-white/60 mt-2 text-sm">
              No account required. No upload. Everything runs on your machine.
            </p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <Link href="/app" className="btn-primary">Open Workspace</Link>
            <Link href="/features" className="btn-ghost border-white/30 text-white/80 hover:border-white/60">
              See all features
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
