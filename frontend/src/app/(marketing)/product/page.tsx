import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Product" };

export default function ProductPage() {
  return (
    <div className="bg-[var(--ivory)]">

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-5 py-20 md:py-28 reveal">
        <p className="section-label mb-6">Product overview</p>
        <h1 className="font-display text-5xl md:text-6xl text-[var(--charcoal)] max-w-2xl leading-tight">
          An AI assistant that reads every photo you shot.
        </h1>
        <p className="mt-6 text-lg text-[var(--ink-muted)] max-w-xl leading-relaxed">
          Picksel is an open-source photo culling tool that evaluates the technical quality
          of each image in your collection and labels it before you open your editing software.
        </p>
      </section>

      {/* Problem / solution */}
      <section className="border-t border-[var(--border-warm)] bg-white py-20">
        <div className="max-w-7xl mx-auto px-5 grid md:grid-cols-2 gap-16 items-start">
          <div className="reveal reveal-left">
            <h2 className="font-display text-3xl text-[var(--charcoal)] mb-5">The problem Picksel solves</h2>
            <p className="text-[var(--ink-muted)] leading-relaxed mb-4">
              After a full-day shoot, photographers face hundreds or thousands of frames that all
              need manual review before editing can begin. This sorting work — identifying blur,
              exposure failures, and missed focus — is repetitive but requires sustained attention.
            </p>
            <p className="text-[var(--ink-muted)] leading-relaxed">
              Picksel reads the technical signals that make a photo unsuitable and labels them
              automatically, so you spend your review time on creative decisions rather than
              technical triage.
            </p>
          </div>
          <div className="reveal reveal-right">
            <h2 className="font-display text-3xl text-[var(--charcoal)] mb-5">What Picksel actually does</h2>
            <ul className="space-y-3 text-sm text-[var(--ink-muted)]">
              {[
                "Accepts JPG, PNG, WebP, HEIC, and camera RAW (CR2/NEF/ARW/DNG) files",
                "Extracts 24 computer-vision features per image: sharpness, luminance, composition, contrast, texture",
                "Runs an EnsembleMultiLabel classifier (four models) to assign quality labels",
                "Returns five defect labels per photo: blur, off-center, poor quality, overexposed, underexposed",
                "Groups burst sequences automatically for side-by-side comparison",
                "Exports selections as ZIP, CSV report, or XMP sidecars",
              ].map((point, i) => (
                <li key={i} className="flex gap-3">
                  <span className="shrink-0 mt-0.5 text-[var(--accent)] font-mono text-xs">→</span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* AI accuracy section */}
      <section className="max-w-7xl mx-auto px-5 py-20">
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { stat: "96.98%", label: "Test accuracy", desc: "Measured on 1,986 held-out photos from KonIQ-10k, never seen during training." },
            { stat: "89.60%", label: "Macro-F1", desc: "Averaged across all five defect categories, weighted equally regardless of class size." },
            { stat: "85.65%", label: "Exact-match ratio", desc: "Percentage of photos where every label prediction matched ground truth exactly." },
          ].map((s) => (
            <div key={s.stat} className="border border-[var(--border-warm)] rounded-sm p-7 reveal stagger-child">
              <span className="font-display text-5xl text-[var(--charcoal)] block">{s.stat}</span>
              <span className="block text-xs font-mono text-[var(--ink-muted)] mt-1 mb-3">{s.label}</span>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-xs text-[var(--ink-muted)] opacity-60 font-mono">
          Source: ml/reports/evaluation_summary.json — EnsembleMultiLabel test split, GroupShuffleSplit by VGG-16 cluster
        </p>
      </section>

      {/* Architecture */}
      <section className="bg-white border-t border-[var(--border-warm)] py-20">
        <div className="max-w-7xl mx-auto px-5">
          <h2 className="font-display text-3xl text-[var(--charcoal)] mb-10 reveal">Two analysis modes</h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-[var(--ivory)] rounded-sm p-7 reveal stagger-child">
              <span className="text-xs font-mono text-[var(--accent)] mb-3 block">Browser Local ML</span>
              <h3 className="font-semibold text-[var(--charcoal)] mb-2">Logistic Regression in-browser</h3>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                A Logistic Regression model exported as JSON weights runs directly in the browser
                using JavaScript. No server required — photos are never uploaded anywhere.
                Works offline. Processing speed depends on your device&apos;s CPU.
              </p>
            </div>
            <div className="bg-[var(--ivory)] rounded-sm p-7 reveal stagger-child">
              <span className="text-xs font-mono text-[var(--accent)] mb-3 block">FastAPI Backend</span>
              <h3 className="font-semibold text-[var(--charcoal)] mb-2">Full ensemble on your machine</h3>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                When you run the FastAPI server locally, Picksel uses the full four-model ensemble
                (LR + Random Forest + Gradient Boosting + SVM). Higher accuracy, processes HEIC and RAW,
                supports XMP export. Requires Python 3.11+ and the installed model artifacts.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 py-16 text-center reveal">
        <h2 className="font-display text-3xl text-[var(--charcoal)] mb-4">Ready to try it?</h2>
        <div className="flex justify-center gap-3 flex-wrap">
          <Link href="/app" className="btn-primary">Start Culling</Link>
          <Link href="/how-it-works" className="btn-ghost">How It Works</Link>
        </div>
      </section>
    </div>
  );
}
