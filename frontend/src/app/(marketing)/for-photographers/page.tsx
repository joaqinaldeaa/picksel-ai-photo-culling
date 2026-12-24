import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "For Photographers" };

const AUDIENCES = [
  {
    type: "Wedding & event photographers",
    pain: "2,000+ frames per wedding day. Hours of culling before you can start editing.",
    solution: "Import the full card dump. Picksel flags technically poor frames instantly. Focus your review time on creative decisions — which moment, which expression — not which frame is sharp.",
    formats: "JPG, HEIC, RAW (CR2/NEF/ARW/DNG)",
    exportTip: "Use XMP sidecars to pass ratings directly into Lightroom.",
  },
  {
    type: "Portrait photographers",
    pain: "Studio sessions with burst sequences. Finding the sharpest frame in a 10-shot burst takes time.",
    solution: "Burst grouping automatically clusters frames shot within seconds. The sharpness score ranks them. You confirm, don't search.",
    formats: "JPG, PNG, HEIC, any RAW",
    exportTip: "Use the A/B compare view within a burst to check micro-expression differences.",
  },
  {
    type: "Documentary & street photographers",
    pain: "Decisive-moment photography produces many technically similar shots. Exposure and blur are the main reject reasons.",
    solution: "Filter to 'overexposed' or 'blur' labels first. Eliminate the obvious rejects before you spend time on creative selection.",
    formats: "JPG, RAW",
    exportTip: "Export the CSV report to track which conditions produce the most rejects.",
  },
  {
    type: "Architecture & landscape photographers",
    pain: "Long exposure and HDR sequences. Checking sharpness at 100% manually across a 50-frame bracket is tedious.",
    solution: "Sharpness scoring ranks bracket frames by measured quality. Composition analysis checks subject placement.",
    formats: "JPG, TIFF-converted, RAW",
    exportTip: "Use the threshold control to increase sharpness sensitivity for critical technical work.",
  },
  {
    type: "Photography students & enthusiasts",
    pain: "Learning to identify technical faults in your own work takes time and an experienced eye.",
    solution: "Picksel's label explanations show which technical signals triggered each verdict. Use it as a learning tool — not just a productivity one.",
    formats: "JPG, PNG",
    exportTip: "Review the per-feature scores panel to understand what makes a photo sharp or well-exposed.",
  },
];

export default function ForPhotographersPage() {
  return (
    <div className="bg-[var(--ivory)]">
      <section className="max-w-7xl mx-auto px-5 py-20 reveal">
        <p className="section-label mb-6">For photographers</p>
        <h1 className="font-display text-5xl md:text-6xl text-[var(--charcoal)] max-w-2xl leading-tight">
          Built for the photographers who shoot thousands of frames.
        </h1>
        <p className="mt-5 text-[var(--ink-muted)] max-w-xl leading-relaxed">
          Picksel is designed around real photography workflows. Here is how it fits different
          types of work — and what it honestly can and cannot do for each.
        </p>
      </section>

      {AUDIENCES.map((aud, idx) => (
        <section
          key={aud.type}
          className={`border-t border-[var(--border-warm)] py-16 ${idx % 2 === 0 ? "bg-white" : ""}`}
        >
          <div className="max-w-7xl mx-auto px-5 grid md:grid-cols-[300px_1fr] gap-10">
            <div className="reveal reveal-left">
              <h2 className="font-display text-2xl text-[var(--charcoal)] leading-tight mb-3">
                {aud.type}
              </h2>
              <p className="text-xs font-mono text-[var(--ink-muted)] bg-[var(--ivory)] px-3 py-2 rounded-sm border border-[var(--border-warm)]">
                Formats: {aud.formats}
              </p>
            </div>
            <div className="space-y-5 reveal reveal-right">
              <div>
                <span className="text-xs font-semibold text-[var(--ink-muted)] uppercase tracking-wide">The challenge</span>
                <p className="mt-1 text-sm text-[var(--ink-muted)] leading-relaxed">{aud.pain}</p>
              </div>
              <div>
                <span className="text-xs font-semibold text-[var(--accent)] uppercase tracking-wide">How Picksel helps</span>
                <p className="mt-1 text-sm text-[var(--ink-muted)] leading-relaxed">{aud.solution}</p>
              </div>
              <div className="bg-[var(--ivory)] px-4 py-3 rounded-sm border border-[var(--border-warm)]">
                <span className="text-xs font-mono text-[var(--ink-muted)]">Tip: {aud.exportTip}</span>
              </div>
            </div>
          </div>
        </section>
      ))}

      {/* Limitations */}
      <section className="bg-[var(--charcoal)] py-16">
        <div className="max-w-7xl mx-auto px-5">
          <h2 className="font-display text-3xl text-white mb-6 reveal">What Picksel does not do</h2>
          <div className="grid md:grid-cols-2 gap-5">
            {[
              "It does not assess artistic merit, emotional impact, or storytelling quality.",
              "It does not retouch, edit, or modify any photo.",
              "It does not send your photos to any server or cloud service.",
              "It does not replace your creative judgment — it prepares for it.",
              "The 'poor quality' label has lower precision (F1 60.85%) than the other four; use it as a signal, not a verdict.",
              "HEIC and camera RAW support requires the FastAPI backend (Python) — not available in browser-only mode.",
            ].map((point, i) => (
              <div key={i} className="flex gap-3 text-sm text-white/70 reveal stagger-child">
                <span className="shrink-0 mt-0.5 text-white/40 font-mono">×</span>
                {point}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 py-16 text-center reveal">
        <h2 className="font-display text-3xl text-[var(--charcoal)] mb-4">Start with a demo shoot</h2>
        <p className="text-[var(--ink-muted)] mb-7 text-sm">The workspace includes 14 demonstration photos with pre-labeled assessments.</p>
        <Link href="/app" className="btn-primary">Open Workspace</Link>
      </section>
    </div>
  );
}
