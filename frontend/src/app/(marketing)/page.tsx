"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import PickselLogo from "@/components/PickselLogo";

// Demo shoot data — labeled as demonstration content, not live AI output
const DEMO_FRAMES = [
  { id: 1,  src: "/demo/01_arch_bagus.jpg",       verdict: "keep",   label: "Sharp",        frame: "0001" },
  { id: 2,  src: "/demo/02_coast_bagus.jpg",       verdict: "keep",   label: "Sharp",        frame: "0002" },
  { id: 3,  src: "/demo/03_still_sharp.jpg",       verdict: "keep",   label: "Sharp",        frame: "0003" },
  { id: 4,  src: "/demo/04_evening_blur.jpg",      verdict: "blur",   label: "Blur",         frame: "0004" },
  { id: 5,  src: "/demo/05_arch_overexposed.jpg",  verdict: "over",   label: "Overexposed",  frame: "0005" },
  { id: 6,  src: "/demo/06_coast_underexposed.jpg",verdict: "under",  label: "Underexposed", frame: "0006" },
  { id: 7,  src: "/demo/07_still_offcenter.jpg",   verdict: "center", label: "Off-center",   frame: "0007" },
  { id: 8,  src: "/demo/08_still_blur_pair.jpg",   verdict: "blur",   label: "Blur",         frame: "0008" },
  { id: 9,  src: "/demo/portrait_sharp.jpg",       verdict: "keep",   label: "Sharp",        frame: "0009" },
  { id: 10, src: "/demo/portrait_blur.jpg",        verdict: "blur",   label: "Blur",         frame: "0010" },
  { id: 11, src: "/demo/portrait_offcenter.jpg",   verdict: "center", label: "Off-center",   frame: "0011" },
  { id: 12, src: "/demo/portrait_over.jpg",        verdict: "over",   label: "Overexposed",  frame: "0012" },
  { id: 13, src: "/demo/portrait_under.jpg",       verdict: "under",  label: "Underexposed", frame: "0013" },
  { id: 14, src: "/demo/portrait_poor.jpg",        verdict: "blur",   label: "Poor quality", frame: "0014" },
];

const MODEL_STATS = [
  { value: "10,073", unit: "photos", label: "Training corpus (KonIQ-10k)" },
  { value: "96.98%", unit: "",       label: "Test accuracy" },
  { value: "89.60%", unit: "",       label: "Macro-F1 score" },
  { value: "5",      unit: "labels", label: "Defect categories" },
  { value: "24",     unit: "features", label: "Computer vision features" },
];

const HOW_STEPS = [
  { n: "01", title: "Import your photos", body: "Drop a folder of JPGs, PNGs, or RAW files. HEIC and camera RAW (CR2/NEF/ARW/DNG) supported." },
  { n: "02", title: "Analyze the collection", body: "24 computer-vision features per photo — sharpness, luminance, composition, and more. Runs entirely on your machine." },
  { n: "03", title: "Review the assessments", body: "Browse results on a contact sheet. Expand any photo, compare with its burst pair, adjust decision thresholds." },
  { n: "04", title: "Export your selections", body: "ZIP of kept photos, CSV report, or Adobe XMP sidecar files for Lightroom and Capture One." },
];

export default function HomePage() {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);

  // Stagger-reveal on mount
  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), 80);
    return () => clearTimeout(timer);
  }, []);

  // Scroll-reveal for sections
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(".reveal");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in-view");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -8% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const hovered = hoveredId !== null ? DEMO_FRAMES.find((f) => f.id === hoveredId) : null;

  return (
    <div className="bg-[var(--ivory)] min-h-screen">

      {/* ── HERO ────────────────────────────────────────────────────────────── */}
      <section
        ref={heroRef}
        className="max-w-7xl mx-auto px-5 pt-10 pb-20 md:pt-16 md:pb-28
                   grid md:grid-cols-[1fr_1.1fr] gap-10 items-center"
      >
        {/* Left: editorial text */}
        <div className={`transition-all duration-700 ${revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
          <p className="section-label mb-6">AI Photo Culling</p>

          <h1
            className="font-display text-5xl md:text-6xl lg:text-7xl leading-[1.08] text-[var(--charcoal)]"
          >
            Every frame
            <br />
            has a story.
            <br />
            <em className="not-italic text-[var(--accent)]">Find the ones</em>
            <br />
            worth keeping.
          </h1>

          <p className="mt-7 text-base md:text-lg text-[var(--ink-muted)] max-w-sm leading-relaxed">
            Your photography deserves a better workflow. Picksel&apos;s machine learning model
            assesses sharpness, exposure, composition, and blur — so you spend less time
            sorting and more time creating.
          </p>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/app" className="btn-primary">
              Start Culling
            </Link>
            <Link href="/how-it-works" className="btn-ghost">
              See how it works
            </Link>
          </div>

          {/* Model provenance note */}
          <p className="mt-8 text-xs text-[var(--ink-muted)] opacity-60 font-mono">
            Trained on KonIQ-10k · 10,073 real photographs · runs locally
          </p>
        </div>

        {/* Right: interactive contact sheet */}
        <div
          className={`relative transition-all duration-700 delay-150 ${revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}
        >
          {/* Demo label */}
          <div className="absolute -top-5 right-0 film-meta opacity-60 z-10">
            Demonstration · hover to inspect
          </div>

          {/* Contact sheet */}
          <div
            className="contact-sheet rounded-sm"
            style={{ gridTemplateColumns: "repeat(4, 1fr)" }}
          >
            {DEMO_FRAMES.slice(0, 12).map((frame) => (
              <div
                key={frame.id}
                className="contact-sheet-frame aspect-[4/3]"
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
                <span className="absolute top-2 right-2 film-meta opacity-50 text-white">
                  #{frame.frame}
                </span>
              </div>
            ))}
          </div>

          {/* Hover detail panel */}
          <div
            className={`mt-3 h-14 flex items-center gap-4 px-4 rounded-sm transition-all duration-200 ${
              hovered
                ? "bg-[var(--charcoal)] opacity-100"
                : "bg-[var(--ivory-deep)] opacity-0"
            }`}
          >
            {hovered && (
              <>
                <span className={`verdict-badge verdict-${hovered.verdict} relative`} style={{position:"relative",bottom:"auto",left:"auto"}}>
                  {hovered.label}
                </span>
                <span className="text-xs text-white/80 font-mono">
                  Frame #{hovered.frame}
                </span>
                <span className="text-xs text-white/50 ml-auto font-mono">
                  demo data only
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ── MODEL TRUST BAR ─────────────────────────────────────────────────── */}
      <section className="bg-[var(--charcoal)] py-10">
        <div className="max-w-7xl mx-auto px-5">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
            {MODEL_STATS.map((s, i) => (
              <div key={i} className="text-center">
                <span className="block font-display text-3xl md:text-4xl text-white">
                  {s.value}
                </span>
                {s.unit && (
                  <span className="block text-xs text-white/40 font-mono mt-0.5">
                    {s.unit}
                  </span>
                )}
                <span className="block text-xs text-white/60 mt-1 leading-snug">
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PROBLEM STATEMENT ────────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-5 py-24">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="reveal">
            <p className="section-label mb-5">The problem</p>
            <h2 className="font-display text-4xl md:text-5xl leading-tight text-[var(--charcoal)]">
              A thousand frames<br />after every shoot.
            </h2>
            <p className="mt-5 text-[var(--ink-muted)] leading-relaxed max-w-md">
              Every photographer knows the feeling: you come home with 800 frames,
              sit down to cull, and three hours later you&apos;ve only gone through 200.
              Blur, overexposure, missed focus — the same problems, over and over,
              identified one photo at a time.
            </p>
            <p className="mt-4 text-[var(--ink-muted)] leading-relaxed max-w-md">
              Picksel reads all 24 technical quality signals at once and labels each
              photo before you open the folder. You review confident decisions,
              not raw guesses.
            </p>
          </div>

          <div className="reveal reveal-delay-2">
            {/* Visual: before/after label grid */}
            <div className="rounded-sm overflow-hidden border border-[var(--border-warm)]">
              <div className="bg-white px-5 py-4 border-b border-[var(--border-warm)]">
                <span className="text-xs font-mono text-[var(--ink-muted)]">
                  Demo shoot · 14 photos · results in &lt;1 s
                </span>
              </div>
              <div className="p-4 grid grid-cols-2 gap-2">
                {[
                  { label: "Sharp",         n: 3, color: "bg-[var(--sage)]/20 text-[#1D7A56] border border-[#3DAD7A]/30" },
                  { label: "Blur",          n: 4, color: "bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20" },
                  { label: "Overexposed",   n: 2, color: "bg-amber-100 text-amber-800 border border-amber-200" },
                  { label: "Underexposed",  n: 2, color: "bg-blue-50 text-blue-800 border border-blue-200" },
                  { label: "Off-center",    n: 2, color: "bg-orange-50 text-orange-800 border border-orange-200" },
                  { label: "Poor quality",  n: 1, color: "bg-gray-100 text-gray-700 border border-gray-200" },
                ].map((row) => (
                  <div
                    key={row.label}
                    className={`flex items-center justify-between px-3 py-2 rounded text-xs font-medium ${row.color}`}
                  >
                    <span>{row.label}</span>
                    <span className="font-mono opacity-70">{row.n}</span>
                  </div>
                ))}
              </div>
              <div className="px-5 py-3 bg-[var(--ivory)] text-xs text-[var(--ink-muted)] font-mono">
                3 photos recommended · 11 labeled for review
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────────── */}
      <section className="bg-white py-24">
        <div className="max-w-7xl mx-auto px-5">
          <div className="max-w-xl mb-14 reveal">
            <p className="section-label mb-4">How it works</p>
            <h2 className="font-display text-4xl md:text-5xl leading-tight text-[var(--charcoal)]">
              Four steps from folder to final selection.
            </h2>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            {HOW_STEPS.map((step) => (
              <div key={step.n} className="reveal stagger-child">
                <span className="block font-display text-6xl text-[var(--border-warm)] leading-none mb-4">
                  {step.n}
                </span>
                <h3 className="text-base font-semibold text-[var(--charcoal)] mb-2">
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
        </div>
      </section>

      {/* ── FEATURES GRID ────────────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-5 py-24">
        <div className="mb-14 reveal">
          <p className="section-label mb-4">What Picksel assesses</p>
          <h2 className="font-display text-4xl md:text-5xl text-[var(--charcoal)] max-w-lg leading-tight">
            Technical quality, measured objectively.
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-px bg-[var(--border-warm)]">
          {[
            {
              title: "Sharpness & blur detection",
              body: "Laplacian variance, gradient energy, and FFT high-frequency energy distinguish motion blur from front-to-back defocus.",
              badge: "blur",
            },
            {
              title: "Exposure assessment",
              body: "Luminance statistics, highlight clipping, and shadow depth combine to flag overexposed and underexposed frames.",
              badge: "exposure",
            },
            {
              title: "Composition analysis",
              body: "Subject placement relative to frame thirds. Off-center labels flag photos where the main subject falls outside the ideal zone.",
              badge: "composition",
            },
            {
              title: "Overall quality scoring",
              body: "An ensemble of four ML models — Logistic Regression, Random Forest, Gradient Boosting, and SVM — votes on a composite quality label.",
              badge: "quality",
            },
            {
              title: "Burst grouping",
              body: "Photos shot in rapid sequence are automatically clustered into bursts. Compare frames within a burst side-by-side.",
              badge: "burst",
            },
            {
              title: "Export formats",
              body: "ZIP of selected photos, CSV report with per-photo scores, or XMP sidecar files for Lightroom and Capture One.",
              badge: "export",
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="reveal bg-white p-7 stagger-child"
            >
              <h3 className="text-sm font-semibold text-[var(--charcoal)] mb-2">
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
            All features
          </Link>
        </div>
      </section>

      {/* ── FILM EDITORIAL BREAK ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-[var(--charcoal)] py-24">
        <div className="max-w-7xl mx-auto px-5 grid md:grid-cols-2 gap-12 items-center">
          <div className="reveal">
            <h2 className="font-display text-4xl md:text-5xl text-white leading-tight">
              Less sorting.<br />More creating.
            </h2>
            <p className="mt-5 text-white/70 max-w-md leading-relaxed">
              The photos you spent hours making deserve more than hours of manual review.
              Picksel runs every technical assessment your eye would catch — in under a second per photo.
            </p>
            <div className="mt-10 flex gap-3 flex-wrap">
              <Link href="/app" className="btn-primary">
                Experience Picksel
              </Link>
              <Link
                href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost border-white/30 text-white/80 hover:border-white/80"
              >
                View on GitHub
              </Link>
            </div>
          </div>

          {/* Contact-sheet mosaic */}
          <div className="reveal reveal-delay-2 grid grid-cols-3 gap-1">
            {DEMO_FRAMES.slice(2, 11).map((f) => (
              <div key={f.id} className="relative aspect-square overflow-hidden">
                <Image
                  src={f.src}
                  alt=""
                  fill
                  className="object-cover opacity-80"
                  sizes="20vw"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRIVACY NOTE ─────────────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-5 py-16 reveal">
        <div className="rounded-sm border border-[var(--border-warm)] bg-white p-8 md:p-12 flex flex-col md:flex-row gap-8 items-start">
          <div className="shrink-0 mt-1">
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <rect x="2" y="2" width="32" height="32" rx="4" stroke="var(--accent)" strokeWidth="1.5"/>
              <path d="M18 8v10M18 24v2" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--charcoal)] mb-2">
              Your photos never leave your computer.
            </h3>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed max-w-2xl">
              Picksel runs entirely locally. The browser engine uses a Logistic Regression model
              exported as JSON weights — no server involved. The FastAPI backend, when you use it,
              runs on your own machine and never transmits photo data to external servers.
              No accounts, no cloud upload, no analytics on your images.
            </p>
          </div>
        </div>
      </section>

    </div>
  );
}
