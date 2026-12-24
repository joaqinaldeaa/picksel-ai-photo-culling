"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";

// Lazy-load the 3D mascot so Three.js doesn't block the page
const PickselBot = dynamic(() => import("@/components/PickselBot"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center opacity-30">
      <span className="stencil crt-amber text-xs">LOADING...</span>
    </div>
  ),
});

// Demo shoot data
const DEMO_FRAMES = [
  { id: 1,  src: "/demo/01_arch_bagus.jpg",        verdict: "keep",   label: "Sharp",        frame: "0001" },
  { id: 2,  src: "/demo/02_coast_bagus.jpg",        verdict: "keep",   label: "Sharp",        frame: "0002" },
  { id: 3,  src: "/demo/03_still_sharp.jpg",        verdict: "keep",   label: "Sharp",        frame: "0003" },
  { id: 4,  src: "/demo/04_evening_blur.jpg",       verdict: "blur",   label: "Blur",         frame: "0004" },
  { id: 5,  src: "/demo/05_arch_overexposed.jpg",   verdict: "over",   label: "Overexposed",  frame: "0005" },
  { id: 6,  src: "/demo/06_coast_underexposed.jpg", verdict: "under",  label: "Underexposed", frame: "0006" },
  { id: 7,  src: "/demo/07_still_offcenter.jpg",    verdict: "center", label: "Off-center",   frame: "0007" },
  { id: 8,  src: "/demo/08_still_blur_pair.jpg",    verdict: "blur",   label: "Blur",         frame: "0008" },
  { id: 9,  src: "/demo/portrait_sharp.jpg",        verdict: "keep",   label: "Sharp",        frame: "0009" },
  { id: 10, src: "/demo/portrait_blur.jpg",         verdict: "blur",   label: "Blur",         frame: "0010" },
  { id: 11, src: "/demo/portrait_offcenter.jpg",    verdict: "center", label: "Off-center",   frame: "0011" },
  { id: 12, src: "/demo/portrait_over.jpg",         verdict: "over",   label: "Overexposed",  frame: "0012" },
];

const MODEL_STATS = [
  { value: "10,073", unit: "photos",   label: "Training corpus" },
  { value: "96.98%", unit: "",         label: "Test accuracy" },
  { value: "89.60%", unit: "",         label: "Macro-F1 score" },
  { value: "5",      unit: "labels",   label: "Defect categories" },
  { value: "24",     unit: "features", label: "CV features" },
];

const HOW_STEPS = [
  { n: "I",   title: "Load your frames",    body: "Drop a folder of JPGs, PNGs, or RAW files. HEIC and camera RAW (CR2/NEF/ARW/DNG) supported." },
  { n: "II",  title: "Analyze the shoot",   body: "24 computer-vision features per photo: sharpness, luminance, composition, and more. Runs on your machine." },
  { n: "III", title: "Review assessments",  body: "Browse results on a contact sheet. Expand any photo, compare with burst pairs, adjust thresholds." },
  { n: "IV",  title: "Export selections",   body: "ZIP of kept photos, CSV report, or Adobe XMP sidecar files for Lightroom and Capture One." },
];

const FEATURES = [
  { title: "Sharpness & blur detection",  body: "Laplacian variance, gradient energy, and FFT high-frequency energy distinguish motion blur from front-to-back defocus.", icon: "◎" },
  { title: "Exposure assessment",          body: "Luminance statistics, highlight clipping, and shadow depth combine to flag overexposed and underexposed frames.",           icon: "◑" },
  { title: "Composition analysis",         body: "Subject placement relative to frame thirds. Off-center labels flag photos where the main subject falls outside ideal zone.", icon: "⊞" },
  { title: "Ensemble quality score",       body: "Four ML models — Logistic Regression, Random Forest, Gradient Boosting, SVM — vote on a composite quality label.",          icon: "⚙" },
  { title: "Burst grouping",               body: "Photos shot in rapid sequence are automatically clustered into bursts. Compare frames within a burst side-by-side.",        icon: "▦" },
  { title: "Export formats",               body: "ZIP of selected photos, CSV report with per-photo scores, or XMP sidecar files for Lightroom and Capture One.",            icon: "⇑" },
];

export default function HomePage() {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const hovered = hoveredId !== null ? DEMO_FRAMES.find((f) => f.id === hoveredId) : null;

  return (
    <div className="bg-[var(--ivory)] min-h-screen overflow-hidden">

      {/* ══════════════════════════════════════════════════════════════════════
          HERO — Picksel Photography Lab
          ══════════════════════════════════════════════════════════════════ */}
      <section className="relative max-w-7xl mx-auto px-5 pt-6 pb-20 md:pt-10 md:pb-24">

        {/* Lab designation label — top of hero */}
        <div className="mb-8 hero-text flex items-center gap-3">
          <span className="stencil text-[var(--rust)] opacity-70">
            PICKSEL PHOTOGRAPHY LAB — EST. 2026
          </span>
          <span className="indicator" data-on="teal" />
          <span className="crt-amber text-xs opacity-60">SYS ONLINE</span>
        </div>

        <div className="grid md:grid-cols-[1fr_1.1fr] gap-10 items-center">

          {/* ── Left: editorial text ── */}
          <div className="hero-text">
            <h1 className="font-display text-5xl md:text-6xl lg:text-7xl leading-[1.06] text-[var(--charcoal)]">
              Every frame
              <br />
              has a story.
              <br />
              <span className="text-[var(--rust)]">Find the ones</span>
              <br />
              worth keeping.
            </h1>

            <p className="mt-7 text-base md:text-lg text-[var(--ink-muted)] max-w-sm leading-relaxed">
              Your intelligent photography assistant. Analyze, organize, and
              select your best photographs with the precision of a laboratory
              instrument.
            </p>

            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/app" className="btn-primary">
                Start Culling
              </Link>
              <Link href="/how-it-works" className="btn-ghost">
                Explore the Lab
              </Link>
            </div>

            {/* Model provenance */}
            <div className="mt-10 panel-lab p-4 inline-flex items-start gap-3 max-w-xs">
              <span className="indicator mt-0.5 shrink-0" data-on="teal" />
              <span className="font-mono text-xs text-[var(--walnut)] leading-relaxed opacity-80">
                EnsembleMultiLabel · KonIQ-10k<br />
                Acc 96.98% · Macro-F1 89.60%<br />
                <span className="opacity-50">Runs locally — no upload</span>
              </span>
            </div>
          </div>

          {/* ── Right: 3D mascot + contact sheet ── */}
          <div className="hero-sheet relative flex flex-col items-center">

            {/* 3D mascot */}
            <div className="hero-mascot w-full flex justify-center relative">
              {/* Lab background ring */}
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background: "radial-gradient(ellipse 60% 40% at 50% 60%, rgba(77,129,126,0.12) 0%, transparent 70%)",
                  pointerEvents: "none",
                }}
              />
              {/* Technical corner marks */}
              <div className="absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2 border-[var(--brass)] opacity-50" />
              <div className="absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2 border-[var(--brass)] opacity-50" />
              <div className="absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2 border-[var(--brass)] opacity-50" />
              <div className="absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2 border-[var(--brass)] opacity-50" />

              <PickselBot size={280} state="idle" />
            </div>

            {/* Click hint */}
            <p className="film-meta opacity-50 -mt-2 mb-4 text-center">
              click the camera to interact
            </p>

            {/* Contact sheet below mascot */}
            <div className="w-full">
              <div className="film-meta opacity-50 text-right mb-1 pr-1">
                Demonstration · hover to inspect
              </div>
              <div
                className="contact-sheet rounded-sm"
                style={{ gridTemplateColumns: "repeat(4, 1fr)" }}
              >
                {DEMO_FRAMES.map((frame, i) => (
                  <div
                    key={frame.id}
                    className="contact-sheet-frame aspect-[4/3] hero-frame"
                    style={{ animationDelay: `${200 + i * 55}ms` }}
                    onMouseEnter={() => setHoveredId(frame.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  >
                    <Image
                      src={frame.src}
                      alt={`Demo photo ${frame.frame}`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 25vw, 15vw"
                    />
                    <span className={`verdict-badge verdict-${frame.verdict}`}>
                      {frame.label}
                    </span>
                    <span className="absolute top-1 right-1 film-meta opacity-40 text-white text-[9px]">
                      #{frame.frame}
                    </span>
                  </div>
                ))}
              </div>

              {/* Hover detail */}
              <div
                className={`mt-2 h-11 flex items-center gap-3 px-4 rounded-sm panel-dark transition-all duration-200 ${
                  hovered ? "opacity-100" : "opacity-0"
                }`}
              >
                {hovered && (
                  <>
                    <span className={`verdict-badge verdict-${hovered.verdict} relative`}
                      style={{ position: "relative", bottom: "auto", left: "auto" }}>
                      {hovered.label}
                    </span>
                    <span className="crt-amber text-xs">Frame #{hovered.frame}</span>
                    <span className="ml-auto text-xs text-white/30 font-mono">demo data</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════════
          INSTRUMENT TICKER — model stats
          ══════════════════════════════════════════════════════════════════ */}
      <div className="bg-[var(--charcoal)] border-y border-[var(--brass-deep)] overflow-hidden py-4">
        <div className="ticker-track flex gap-0 whitespace-nowrap" style={{ width: "200%" }}>
          {[...MODEL_STATS, ...MODEL_STATS].map((s, i) => (
            <div
              key={i}
              className="flex items-center gap-6 px-10 border-r border-[var(--brass-deep)]/30"
            >
              <span className="font-display text-3xl text-[var(--brass)]">{s.value}</span>
              {s.unit && <span className="font-mono text-xs text-white/30">{s.unit}</span>}
              <span className="font-mono text-xs text-white/50 uppercase tracking-widest">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          HOW IT WORKS — numbered process steps
          ══════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-5 py-24">
        <div className="mb-14 reveal">
          <p className="section-label mb-4">Operating procedure</p>
          <h2 className="font-display text-4xl md:text-5xl leading-tight text-[var(--charcoal)] max-w-lg">
            Four steps. Film to final.
          </h2>
        </div>

        <div className="grid md:grid-cols-4 gap-px bg-[var(--border-warm)]">
          {HOW_STEPS.map((step, i) => (
            <div
              key={step.n}
              className="reveal stagger-child bg-[var(--ivory)] p-7 relative"
            >
              {/* Roman numeral */}
              <div className="font-display text-5xl text-[var(--brass)] opacity-50 leading-none mb-5">
                {step.n}
              </div>
              {/* Connector line (all but last) */}
              {i < 3 && (
                <div className="hidden md:block absolute right-0 top-1/2 w-px h-8 bg-[var(--border-warm)] -translate-y-1/2" />
              )}
              <h3 className="text-sm font-semibold text-[var(--charcoal)] mb-2 uppercase tracking-wide font-mono">
                {step.title}
              </h3>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                {step.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-12 reveal">
          <Link href="/how-it-works" className="btn-ghost inline-flex">
            Read the full workflow
          </Link>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════════
          PROBLEM STATEMENT — editorial two-col
          ══════════════════════════════════════════════════════════════════ */}
      <section className="bg-[var(--charcoal)] py-24">
        <div className="max-w-7xl mx-auto px-5 grid md:grid-cols-2 gap-12 items-center">
          <div className="reveal">
            <p className="section-label mb-5" style={{ color: "var(--brass)" }}>
              <span style={{ background: "var(--brass)" }} /> The problem
            </p>
            <h2 className="font-display text-4xl md:text-5xl leading-tight text-[var(--ivory)]">
              A thousand frames<br />after every shoot.
            </h2>
            <p className="mt-5 text-[var(--ivory-deep)] opacity-70 leading-relaxed max-w-md">
              Every photographer knows the feeling: you come home with 800 frames,
              sit down to cull, and three hours later you&apos;ve only gone through 200.
              Blur, overexposure, missed focus — the same problems, over and over,
              identified one photo at a time.
            </p>
            <p className="mt-4 text-[var(--ivory-deep)] opacity-60 leading-relaxed max-w-md">
              Picksel reads all 24 technical quality signals at once and labels each
              photo before you open the folder.
            </p>
          </div>

          {/* Results panel — lab instrument style */}
          <div className="reveal reveal-delay-2">
            <div className="panel-dark rounded p-5">
              <div className="flex items-center gap-2 mb-4 pb-4 border-b border-white/10">
                <span className="indicator" data-on="teal" />
                <span className="crt-amber text-xs">ANALYSIS COMPLETE — 14 FRAMES</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Sharp",         n: 3, color: "var(--olive)" },
                  { label: "Blur",          n: 4, color: "var(--rust)" },
                  { label: "Overexposed",   n: 2, color: "var(--brass)" },
                  { label: "Underexposed",  n: 2, color: "var(--teal)" },
                  { label: "Off-center",    n: 2, color: "var(--moss)" },
                  { label: "Poor quality",  n: 1, color: "var(--walnut)" },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between px-3 py-2 rounded text-xs font-mono"
                    style={{ background: `${row.color}20`, borderLeft: `2px solid ${row.color}` }}
                  >
                    <span style={{ color: row.color }}>{row.label}</span>
                    <span className="text-white/60">{row.n}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-3 border-t border-white/10 font-mono text-xs text-white/40">
                3 recommended · 11 for review · &lt;1 s runtime
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════════
          FEATURES — lab capability cards
          ══════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-5 py-24">
        <div className="mb-14 reveal">
          <p className="section-label mb-4">Laboratory capabilities</p>
          <h2 className="font-display text-4xl md:text-5xl text-[var(--charcoal)] max-w-lg leading-tight">
            Technical quality, measured objectively.
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-px bg-[var(--border-warm)]">
          {FEATURES.map((feat) => (
            <div
              key={feat.title}
              className="reveal stagger-child card-lift bg-[var(--ivory)] p-7 relative overflow-hidden"
            >
              {/* Halftone dot corner decoration */}
              <div
                className="absolute top-0 right-0 w-16 h-16 halftone"
                style={{ color: "var(--brass)", pointerEvents: "none" }}
              />
              <div className="text-2xl mb-4 text-[var(--brass)] font-mono leading-none select-none">
                {feat.icon}
              </div>
              <h3 className="text-sm font-semibold text-[var(--charcoal)] mb-2 uppercase tracking-wide font-mono">
                {feat.title}
              </h3>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                {feat.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10 reveal">
          <Link href="/features" className="btn-ghost inline-flex">
            All capabilities
          </Link>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════════
          FILM CTA — full-width dark section
          ══════════════════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden bg-[var(--walnut)] py-24">
        {/* Background halftone */}
        <div
          className="absolute inset-0 halftone"
          style={{ color: "var(--brass)", backgroundSize: "14px 14px", opacity: 0.08 }}
        />
        {/* Corner marks */}
        <div className="absolute top-6 left-6 w-8 h-8 border-t-2 border-l-2 border-[var(--brass)] opacity-30" />
        <div className="absolute top-6 right-6 w-8 h-8 border-t-2 border-r-2 border-[var(--brass)] opacity-30" />
        <div className="absolute bottom-6 left-6 w-8 h-8 border-b-2 border-l-2 border-[var(--brass)] opacity-30" />
        <div className="absolute bottom-6 right-6 w-8 h-8 border-b-2 border-r-2 border-[var(--brass)] opacity-30" />

        <div className="max-w-7xl mx-auto px-5 grid md:grid-cols-2 gap-12 items-center relative z-10">
          <div className="reveal">
            <h2 className="font-display text-4xl md:text-5xl text-[var(--ivory)] leading-tight">
              Less sorting.<br />More creating.
            </h2>
            <p className="mt-5 text-[var(--ivory-deep)] opacity-70 max-w-md leading-relaxed">
              The photos you spent hours making deserve more than hours of manual
              review. Picksel runs every technical assessment your eye would
              catch — in under a second per photo.
            </p>
            <div className="mt-10 flex gap-3 flex-wrap">
              <Link href="/app" className="btn-primary">
                Experience Picksel
              </Link>
              <Link
                href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-dark"
              >
                View on GitHub
              </Link>
            </div>
          </div>

          {/* Mosaic photo grid */}
          <div className="reveal reveal-delay-2 grid grid-cols-3 gap-1">
            {DEMO_FRAMES.slice(2, 11).map((f) => (
              <div key={f.id} className="relative aspect-square overflow-hidden film-frame">
                <Image
                  src={f.src}
                  alt=""
                  fill
                  className="object-cover opacity-70 mix-blend-luminosity"
                  sizes="20vw"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════════
          PRIVACY NOTE — lab clearance panel
          ══════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-5 py-16 reveal">
        <div className="panel-lab p-8 md:p-12 flex flex-col md:flex-row gap-8 items-start">
          {/* Badge */}
          <div className="shrink-0">
            <div className="panel-plate px-3 py-1 text-center text-xs mt-1 leading-tight">
              LOCAL<br />ONLY
            </div>
          </div>
          <div>
            <h3 className="font-mono font-bold text-sm uppercase tracking-widest text-[var(--walnut)] mb-2">
              Your photos never leave your computer.
            </h3>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed max-w-2xl">
              Picksel runs entirely locally. The browser engine uses a Logistic Regression
              model exported as JSON weights — no server involved. The FastAPI backend, when
              you use it, runs on your own machine and never transmits photo data to external
              servers. No accounts, no cloud upload, no analytics on your images.
            </p>
          </div>
        </div>
      </section>

    </div>
  );
}
