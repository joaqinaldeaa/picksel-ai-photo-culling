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
    icon: "◎",
  },
  {
    name: "Off-center",
    threshold: "0.46",
    f1: "98.85%",
    desc: "Subject placement relative to the rule-of-thirds grid. Flags photos where the dominant subject mass falls outside the central region of the frame.",
    tech: ["Centroid X/Y offset", "Rule-of-thirds grid", "Subject mass distribution"],
    icon: "⊞",
  },
  {
    name: "Poor quality",
    threshold: "0.50",
    f1: "60.85%",
    desc: "A composite label for images that don't clearly fall into a single defect category but score below quality thresholds on multiple signals simultaneously.",
    tech: ["Multi-signal composite", "Ensemble vote agreement", "Soft-voting probability"],
    icon: "⚠",
  },
  {
    name: "Overexposed",
    threshold: "0.54",
    f1: "95.57%",
    desc: "Mean luminance, highlight clipping ratio, and bright pixel density combine to identify frames with significant highlight blowout.",
    tech: ["Mean luminance", "Highlight clipping %", "Bright pixel density"],
    icon: "◑",
  },
  {
    name: "Underexposed",
    threshold: "0.52",
    f1: "99.30%",
    desc: "Shadow depth, dark pixel density, and low-luminance histogram mass flag frames that are too dark for practical use.",
    tech: ["Shadow depth", "Dark pixel ratio", "Low-luminance mass"],
    icon: "◐",
  },
];

const FEATURES = [
  {
    section: "Analysis",
    items: [
      { name: "24 CV features per photo",    desc: "Sharpness, luminance, contrast, texture, edge density, Laplacian, FFT, centroid, and more." },
      { name: "EnsembleMultiLabel model",     desc: "Four models (LR, RF, GBM, SVM RBF) vote via soft-voting on each defect label independently." },
      { name: "Adjustable thresholds",        desc: "Per-label probability thresholds are configurable. Increase sensitivity or reduce false positives." },
      { name: "Burst detection",              desc: "Photos taken within seconds of each other are grouped into burst clusters for comparative review." },
    ],
  },
  {
    section: "Workspace",
    items: [
      { name: "Contact-sheet review",   desc: "Film-contact-sheet grid with keep/reject states, keyboard navigation, and zoom." },
      { name: "Loupe + A/B compare",    desc: "Expand any photo into a full-resolution loupe view. Split-screen comparison between two frames." },
      { name: "Filter and sort",        desc: "Filter by verdict, label, decision, or burst group. Sort by quality score, filename, or defect count." },
      { name: "Session management",     desc: "Sessions persisted locally (SQLite via FastAPI, or IndexedDB via browser engine). Resume any session." },
    ],
  },
  {
    section: "Export",
    items: [
      { name: "ZIP archive",   desc: "Export only the photos you marked as kept, as a ZIP file with the original filenames preserved." },
      { name: "CSV report",    desc: "Per-photo score sheet: filename, all five defect labels, decision, and timestamp." },
      { name: "XMP sidecars", desc: "Adobe Lightroom and Capture One XMP sidecar files with the AI rating and color label pre-filled." },
    ],
  },
  {
    section: "File support",
    items: [
      { name: "JPG, PNG, WebP",  desc: "Standard image formats processed directly in browser or via FastAPI." },
      { name: "HEIC",            desc: "iPhone and Apple device HEIC files via FastAPI backend (requires pillow-heif)." },
      { name: "Camera RAW",      desc: "CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2 — embedded JPEG previews extracted automatically." },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="bg-[var(--ivory)]">

      {/* Header */}
      <section className="bg-[var(--charcoal)] border-b-2 border-[var(--brass-deep)]">
        <div className="max-w-7xl mx-auto px-5 py-20">
          <p className="section-label mb-6" style={{ color: "var(--brass)" }}>
            <span style={{ background: "var(--brass)" }} /> Laboratory Capabilities
          </p>
          <h1 className="font-display text-5xl md:text-6xl text-[var(--ivory)] max-w-2xl leading-tight">
            Every technical assessment your eye would catch.
          </h1>
          <p className="mt-5 text-[var(--ivory-deep)] opacity-60 max-w-xl leading-relaxed">
            Picksel covers the five most common technical rejection reasons in a photo collection —
            with configurable thresholds so the model matches your standards.
          </p>
        </div>
      </section>

      {/* Five defect labels */}
      <section className="max-w-7xl mx-auto px-5 py-16">
        <h2 className="font-display text-3xl text-[var(--charcoal)] mb-10 reveal">
          Five defect labels
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--border-warm)]">
          {DEFECT_LABELS.map((d) => (
            <div key={d.name} className="bg-[var(--ivory)] p-7 reveal stagger-child card-lift">
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl text-[var(--brass)] font-mono leading-none select-none mt-0.5">
                  {d.icon}
                </span>
                <div className="flex-1">
                  <span className="block font-mono font-bold text-xs uppercase tracking-widest text-[var(--charcoal)]">
                    {d.name}
                  </span>
                  <span className="block font-mono text-[10px] text-[var(--ink-muted)] mt-0.5">
                    threshold {d.threshold} · F1 {d.f1}
                  </span>
                </div>
              </div>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed mb-4">{d.desc}</p>
              <div className="flex flex-wrap gap-1.5">
                {d.tech.map((t) => (
                  <span key={t} className="panel-plate text-[10px] px-2 py-0.5">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}

          {/* Training data card */}
          <div className="bg-[var(--charcoal)] p-7 flex flex-col justify-center reveal stagger-child">
            <span className="crt-amber text-xs mb-3 block">Training corpus</span>
            <p className="text-sm text-[var(--ivory-deep)] opacity-70 leading-relaxed">
              All labels derived from KonIQ-10k (10,073 real photographs). Train/val/test split
              63/17/20% using GroupShuffleSplit by VGG-16 deep feature clusters.
            </p>
            <Link href="/ethics" className="mt-4 font-mono text-xs text-[var(--brass)] hover:text-[var(--brass-light)] transition-colors">
              Dataset provenance →
            </Link>
          </div>
        </div>
      </section>

      {/* Feature groups */}
      {FEATURES.map((group) => (
        <section
          key={group.section}
          className="max-w-7xl mx-auto px-5 py-14 border-t border-[var(--border-warm)]"
        >
          <h2 className="font-display text-2xl text-[var(--charcoal)] mb-8 reveal">
            {group.section}
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            {group.items.map((item) => (
              <div key={item.name} className="flex gap-4 reveal stagger-child">
                <span className="shrink-0 mt-1 text-[var(--rust)] font-mono text-xs">→</span>
                <div>
                  <span className="block font-mono font-bold text-xs uppercase tracking-widest text-[var(--charcoal)] mb-1">
                    {item.name}
                  </span>
                  <span className="block text-sm text-[var(--ink-muted)] leading-relaxed">
                    {item.desc}
                  </span>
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
