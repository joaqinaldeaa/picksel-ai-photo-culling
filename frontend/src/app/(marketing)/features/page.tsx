import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Features" };

const DEFECT_LABELS = [
  {
    name: "Blur",
    threshold: "0.52",
    f1: "93.44%",
    desc: "Detected using Laplacian variance, gradient energy magnitude, FFT high-frequency energy, and edge density. Catches both motion blur and front-to-back defocus.",
    tech: ["Laplacian variance", "Gradient energy", "FFT HF ratio", "Edge density"],
  },
  {
    name: "Off-center",
    threshold: "0.46",
    f1: "98.85%",
    desc: "Subject placement relative to the rule-of-thirds grid. Flags photos where the dominant subject mass falls outside the central region of the frame.",
    tech: ["Centroid X/Y offset", "Rule-of-thirds grid", "Subject mass distribution"],
  },
  {
    name: "Poor quality",
    threshold: "0.50",
    f1: "60.85%",
    desc: "A composite label for images that don't clearly fall into a single defect category but score below quality thresholds on multiple signals simultaneously.",
    tech: ["Multi-signal composite", "Ensemble vote agreement", "Soft-voting probability"],
  },
  {
    name: "Overexposed",
    threshold: "0.54",
    f1: "95.57%",
    desc: "Mean luminance, highlight clipping ratio, and bright pixel density combine to identify frames with significant highlight blowout.",
    tech: ["Mean luminance", "Highlight clipping %", "Bright pixel density"],
  },
  {
    name: "Underexposed",
    threshold: "0.52",
    f1: "99.30%",
    desc: "Shadow depth, dark pixel density, and low-luminance histogram mass flag frames that are too dark for practical use.",
    tech: ["Shadow depth", "Dark pixel ratio", "Low-luminance mass"],
  },
];

const FEATURES = [
  {
    section: "Analysis",
    items: [
      { name: "24 CV features per photo",    desc: "Sharpness, luminance, contrast, texture, edge density, Laplacian, FFT, centroid, and more." },
      { name: "EnsembleMultiLabel model",     desc: "Four models (LR, RF, GBM, SVM RBF) vote via soft-voting on each defect label independently." },
      { name: "Adjustable thresholds",       desc: "Per-label probability thresholds are configurable. Increase sensitivity or reduce false positives for your shooting style." },
      { name: "Burst detection",             desc: "Photos taken within seconds of each other are grouped into burst clusters for comparative review." },
    ],
  },
  {
    section: "Workspace",
    items: [
      { name: "Contact-sheet review",   desc: "Film-contact-sheet grid with keep/reject states, keyboard navigation (←→ to advance, K/R to decide), and zoom." },
      { name: "Loupe + A/B compare",    desc: "Expand any photo into a full-resolution loupe view. Split-screen comparison between two frames." },
      { name: "Filter and sort",        desc: "Filter by verdict, label, decision, or burst group. Sort by quality score, filename, or defect count." },
      { name: "Session management",     desc: "Sessions are persisted locally (SQLite via FastAPI, or IndexedDB via browser engine). Resume any session." },
    ],
  },
  {
    section: "Export",
    items: [
      { name: "ZIP archive",    desc: "Export only the photos you marked as kept, as a ZIP file with the original filenames preserved." },
      { name: "CSV report",     desc: "Per-photo score sheet: filename, all five defect labels, decision, and timestamp. Import into Lightroom catalog notes." },
      { name: "XMP sidecars",  desc: "Adobe Lightroom and Capture One XMP sidecar files with the AI rating and color label pre-filled." },
    ],
  },
  {
    section: "File support",
    items: [
      { name: "JPG, PNG, WebP",    desc: "Standard image formats processed directly in browser or via FastAPI." },
      { name: "HEIC",              desc: "iPhone and Apple device HEIC files via FastAPI backend (requires pillow-heif)." },
      { name: "Camera RAW",        desc: "CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2 — embedded JPEG previews extracted automatically." },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="bg-[var(--ivory)]">
      <section className="max-w-7xl mx-auto px-5 py-20 reveal">
        <p className="section-label mb-6">Features</p>
        <h1 className="font-display text-5xl md:text-6xl text-[var(--charcoal)] max-w-2xl leading-tight">
          Every technical assessment your eye would catch.
        </h1>
        <p className="mt-5 text-[var(--ink-muted)] max-w-xl leading-relaxed">
          Picksel covers the five most common technical rejection reasons in a photo collection —
          and gives you configurable thresholds so the model matches your standards.
        </p>
      </section>

      {/* Defect labels */}
      <section className="bg-white border-t border-b border-[var(--border-warm)] py-16">
        <div className="max-w-7xl mx-auto px-5">
          <h2 className="font-display text-3xl text-[var(--charcoal)] mb-10 reveal">Five defect labels</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {DEFECT_LABELS.map((d) => (
              <div key={d.name} className="bg-[var(--ivory)] rounded-sm p-6 reveal stagger-child">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-sm font-semibold text-[var(--charcoal)]">{d.name}</span>
                  <span className="ml-auto text-xs font-mono text-[var(--ink-muted)]">
                    threshold {d.threshold} · F1 {d.f1}
                  </span>
                </div>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed mb-3">{d.desc}</p>
                <div className="flex flex-wrap gap-1.5">
                  {d.tech.map((t) => (
                    <span key={t} className="text-xs font-mono bg-white border border-[var(--border-warm)] px-2 py-0.5 rounded">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            <div className="bg-[var(--ivory)] rounded-sm p-6 flex flex-col justify-center items-start reveal stagger-child">
              <span className="text-xs font-mono text-[var(--accent)] mb-3 block">Training data</span>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                All labels derived from KonIQ-10k (10,073 real photographs). Train/val/test split 63/17/20% 
                using GroupShuffleSplit by VGG-16 deep feature clusters.
              </p>
              <Link href="/ethics" className="mt-4 text-xs text-[var(--accent)] underline">
                Dataset provenance →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature sections */}
      {FEATURES.map((group) => (
        <section key={group.section} className="max-w-7xl mx-auto px-5 py-16 border-b border-[var(--border-warm)]">
          <h2 className="font-display text-2xl text-[var(--charcoal)] mb-8 reveal">{group.section}</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {group.items.map((item) => (
              <div key={item.name} className="flex gap-4 reveal stagger-child">
                <span className="shrink-0 mt-1 text-[var(--accent)] font-mono text-xs">→</span>
                <div>
                  <span className="block text-sm font-semibold text-[var(--charcoal)] mb-1">{item.name}</span>
                  <span className="block text-sm text-[var(--ink-muted)] leading-relaxed">{item.desc}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="max-w-7xl mx-auto px-5 py-16 text-center reveal">
        <Link href="/app" className="btn-primary">Start using Picksel</Link>
      </section>
    </div>
  );
}
