"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Upload, Cpu, Grid, CheckSquare, Zap, Shield, Layers, Camera } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { PickselLogo } from "@/components/PickselLogo";

// ── Scroll-reveal hook ──────────────────────────────────────────────────────
function useReveal(rootMargin = "0px") {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("visible");
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);
  return ref;
}

function RevealDiv({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useReveal();
  return (
    <div ref={ref} className={`reveal${delay ? ` delay-${delay}` : ""} ${className}`}>
      {children}
    </div>
  );
}
function RevealLeft({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useReveal();
  return <div ref={ref} className={`reveal-left ${className}`}>{children}</div>;
}
function RevealRight({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useReveal();
  return <div ref={ref} className={`reveal-right ${className}`}>{children}</div>;
}

// ── Feature card data ─────────────────────────────────────────────────────
const FEATURES = [
  { icon: Cpu, label: "On-Device AI", desc: "EnsembleMultiLabel trained on 10,073 real photos. Runs in your browser or local FastAPI server — zero cloud upload." },
  { icon: Zap, label: "Sharpness & Blur", desc: "Laplacian variance, Tenengrad gradient, and FFT high-frequency energy — three independent metrics for reliable focus judgment." },
  { icon: Camera, label: "Exposure Analysis", desc: "Per-channel luminance percentiles, highlight/shadow clipping, and 64-bin histograms to detect overexposed and underexposed frames." },
  { icon: Grid, label: "Composition Check", desc: "Subject offset detection against Center, Rule of Thirds, and Free presets — adapts to wedding, portrait, sports, and architecture." },
  { icon: Layers, label: "Burst Clustering", desc: "dHash fingerprinting clusters near-duplicate bursts. Auto-pick selects the sharpest frame so you review one, not thirty." },
  { icon: Shield, label: "Local-First Privacy", desc: "No API keys. No subscriptions. Client galleries never leave your machine. Works offline — perfect for location shoots." },
];

const STEPS = [
  { num: "01", label: "Drop Your Shoot", body: "Drag a folder or SD card into the browser. Picksel accepts JPG, PNG, WebP, HEIC, and embedded RAW previews — no conversion needed." },
  { num: "02", label: "AI Evaluates Every Frame", body: "24 computer-vision features and the ensemble model score each photo in seconds. Groups appear live as thumbnails are generated." },
  { num: "03", label: "Review the Shortlist", body: "Browse groups: Sharp, Blur, Off-Center, Poor Quality, Overexposed, Underexposed. Open the inspector for a 64-bin histogram and plain-language reason." },
  { num: "04", label: "Export Your Selects", body: "Download a ZIP of kept originals, a CSV log, or Adobe XMP sidecars compatible with Lightroom Classic and Capture One." },
];

const LABEL_PILLS = [
  { label: "Sharp", color: "bg-[#E8F5EE] text-[#1D6648] border-[#B8DFC9]" },
  { label: "Blur", color: "bg-[#FFF3E0] text-[#8B5000] border-[#FFCC80]" },
  { label: "Overexposed", color: "bg-[#FDE8E0] text-[#8B2000] border-[#F4A985]" },
  { label: "Underexposed", color: "bg-[#EDE8F5] text-[#3D2080] border-[#C5B8E0]" },
  { label: "Off-Center", color: "bg-[#E5EEF9] text-[#1A3D6B] border-[#AACAF4]" },
  { label: "Poor Quality", color: "bg-[#F5EBF8] text-[#5A206A] border-[#D4A8E0]" },
];

export default function HomePage() {
  return (
    <div className="bg-paper-canvas text-paper-ink">
      <SiteNav />

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-[120px] pb-16 md:pt-[148px] md:pb-24">
        {/* Subtle radial depth gradient — prevents blank white read on wide screens */}
        <div
          className="pointer-events-none absolute inset-0 select-none"
          aria-hidden
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 50% 110%, rgba(217,75,38,0.04) 0%, transparent 70%)",
          }}
        />

        {/* Faint grid marks — viewfinder metaphor */}
        <div className="pointer-events-none absolute inset-0 select-none" aria-hidden>
          <div className="absolute left-1/2 top-0 h-px w-[40vw] -translate-x-1/2 bg-gradient-to-r from-transparent via-paper-border to-transparent opacity-60" />
          <div className="absolute left-0 top-1/2 h-[40vh] w-px -translate-y-1/2 bg-gradient-to-b from-transparent via-paper-border to-transparent opacity-60" />
          <div className="absolute right-0 top-1/2 h-[40vh] w-px -translate-y-1/2 bg-gradient-to-b from-transparent via-paper-border to-transparent opacity-60" />
        </div>

        <div className="relative mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-2">
            {/* Left — text */}
            <div>
              {/* Eyebrow */}
              <div className="inline-flex items-center gap-2 rounded-full border border-paper-border bg-paper-200 px-3.5 py-1.5 font-mono text-[11px] tracking-wide text-paper-muted mb-8">
                <span className="h-1.5 w-1.5 rounded-full bg-vermilion-500 inline-block" />
                96.98% Accuracy · 10,073 Training Photos · 100% Local
              </div>

              {/* Headline */}
              <h1 className="font-serif text-[2.6rem] leading-[1.08] tracking-tight text-paper-ink md:text-[3.4rem] lg:text-[3.8rem]">
                Your best shots.<br />
                <span className="text-vermilion-600">Found faster.</span>
              </h1>

              <p className="mt-6 max-w-md text-[1.0625rem] leading-relaxed text-paper-muted">
                Picksel evaluates every frame for sharpness, exposure, and composition
                using an ensemble AI model trained on 10,073 real photographs — entirely
                on your device, in your browser.
              </p>

              {/* CTAs */}
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  href="/workspace"
                  className="inline-flex h-11 items-center gap-2.5 rounded-[4px] bg-[#161513] px-6 font-mono text-[13px] font-medium tracking-wide text-[#F4F1EA] shadow-sm transition hover:bg-[#2a2824] hover:shadow-md"
                >
                  Open Studio
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/#how-it-works"
                  className="inline-flex h-11 items-center gap-2 rounded-[4px] border border-paper-border px-5 font-mono text-[13px] text-paper-muted transition hover:border-paper-ink hover:text-paper-ink"
                >
                  How it works
                </Link>
              </div>

              {/* Label pills */}
              <div className="mt-10 flex flex-wrap gap-2">
                {LABEL_PILLS.map((p) => (
                  <span
                    key={p.label}
                    className={`inline-block rounded-[3px] border px-2.5 py-1 font-mono text-[10px] tracking-wide ${p.color}`}
                  >
                    {p.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Right — floating image cards with depth layers */}
            <div className="relative mx-auto h-[380px] w-full max-w-[460px] overflow-hidden lg:mx-0 lg:h-[460px]">
              {/* Background frame */}
              <div className="absolute inset-0 rounded-[8px] border border-paper-border bg-[#EDEAE1]" />

              {/* Scan line */}
              <div className="absolute inset-0 overflow-hidden rounded-[8px]" aria-hidden>
                <div className="scan-line absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-vermilion-500/40 to-transparent" />
              </div>

              {/* Card 1 — back-left (deeper shadow) */}
              <div className="absolute left-6 top-8 float-a" style={{ zIndex: 1 }}>
                <div
                  className="w-[138px] rounded-[6px] border border-paper-border bg-white overflow-hidden"
                  style={{ boxShadow: "0 4px 14px rgba(22,21,19,0.10)" }}
                >
                  <div className="relative h-[88px] bg-paper-200">
                    <Image src="/demo/portrait_blur.jpg" alt="Blurred photo example" fill className="object-cover" sizes="138px" />
                  </div>
                  <div className="px-2.5 py-2">
                    <span className="block font-mono text-[9px] text-[#8B5000]">● Blur</span>
                    <span className="block font-mono text-[9px] text-paper-muted mt-0.5">Lap: 42 · 1/60s</span>
                  </div>
                </div>
              </div>

              {/* Card 2 — mid-right */}
              <div className="absolute right-6 top-14 float-b" style={{ zIndex: 2 }}>
                <div
                  className="w-[128px] rounded-[6px] border border-paper-border bg-white overflow-hidden opacity-90"
                  style={{ boxShadow: "0 6px 20px rgba(22,21,19,0.12)" }}
                >
                  <div className="relative h-[80px] bg-paper-200">
                    <Image src="/demo/portrait_over.jpg" alt="Overexposed photo example" fill className="object-cover" sizes="128px" />
                  </div>
                  <div className="px-2.5 py-2">
                    <span className="block font-mono text-[9px] text-[#8B2000]">● Overexposed</span>
                    <span className="block font-mono text-[9px] text-paper-muted mt-0.5">Clip: 18% · f/4</span>
                  </div>
                </div>
              </div>

              {/* Card 3 — front-center (largest shadow, highest z) */}
              <div className="absolute bottom-10 left-12 float-c" style={{ zIndex: 3 }}>
                <div
                  className="w-[152px] rounded-[6px] border border-paper-border bg-white overflow-hidden"
                  style={{ boxShadow: "0 10px 36px rgba(22,21,19,0.18)" }}
                >
                  <div className="relative h-[96px] bg-paper-200">
                    <Image src="/demo/portrait_sharp.jpg" alt="Sharp portrait example" fill className="object-cover" sizes="152px" />
                  </div>
                  <div className="px-2.5 py-2">
                    <span className="block font-mono text-[9px] text-[#1D6648]">● Sharp</span>
                    <span className="block font-mono text-[9px] text-paper-muted mt-0.5">Lap: 318 · f/1.8</span>
                  </div>
                </div>
              </div>

              {/* AI analysis panel — no shimmer here, clean finished state */}
              <div className="absolute bottom-6 right-4 w-[148px] rounded-[5px] border border-paper-border bg-white/96 p-3 shadow-md backdrop-blur-sm" style={{ zIndex: 4 }}>
                <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-paper-muted mb-2">AI Analysis</p>
                {[
                  { label: "Sharpness", w: 92, color: "#3DAD7A" },
                  { label: "Exposure", w: 88, color: "#3DAD7A" },
                  { label: "Composition", w: 74, color: "#C88A2E" },
                ].map((m) => (
                  <div key={m.label} className="mb-1.5">
                    <div className="flex justify-between font-mono text-[8px] text-paper-muted mb-0.5">
                      <span>{m.label}</span>
                      <span>{m.w}%</span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-paper-200">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${m.w}%`, background: m.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── TRUST BAR ─────────────────────────────────────────────────────── */}
      <section className="border-y border-paper-border bg-paper-200 py-5">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            {[
              "96.98% Test Accuracy",
              "89.60% Macro-F1",
              "10,073 Training Photos",
              "5 Defect Labels",
              "24 CV Features",
              "100% Local — No Upload",
            ].map((t) => (
              <span key={t} className="font-mono text-[11px] text-paper-muted">
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── ANIMATED SHOWCASE ─────────────────────────────────────────────── */}
      <section id="showcase" className="py-24 md:py-32">
        <div className="mx-auto max-w-7xl px-6">
          <RevealDiv className="mx-auto max-w-2xl text-center mb-16">
            <h2 className="font-serif text-[2rem] leading-tight tracking-tight text-paper-ink md:text-[2.5rem]">
              From raw shoot to selects<br />in minutes
            </h2>
            <p className="mt-4 text-base leading-relaxed text-paper-muted">
              Picksel handles the mechanical first-pass — identifying blur, bad exposure,
              and off-center subjects — so you can focus on the creative decisions.
            </p>
          </RevealDiv>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Panel 1 */}
            <RevealLeft className="rounded-[8px] border border-paper-border bg-white p-5 shadow-sm card-lift">
              <div className="mb-4 flex items-center gap-2.5">
                <Upload className="h-4 w-4 text-vermilion-500" />
                <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-paper-muted">01 · Ingest</span>
              </div>
              <div className="rounded-[6px] border-2 border-dashed border-paper-border bg-paper-100 py-10 text-center">
                <div className="mb-2 flex justify-center">
                  <div className="rounded-[4px] bg-paper-200 p-2">
                    <PickselLogo theme="light" size={18} showWordmark={false} />
                  </div>
                </div>
                <p className="font-mono text-[11px] text-paper-muted">Drop folder here</p>
                <p className="mt-1 font-mono text-[9px] text-paper-muted opacity-60">JPG · PNG · HEIC · RAW</p>
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-paper-muted">
                Drop a folder or SD card. EXIF metadata and dHash fingerprints are extracted for burst clustering.
              </p>
            </RevealLeft>

            {/* Panel 2 */}
            <RevealDiv className="rounded-[8px] border border-paper-border bg-white p-5 shadow-sm card-lift" delay={2}>
              <div className="mb-4 flex items-center gap-2.5">
                <Cpu className="h-4 w-4 text-vermilion-500" />
                <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-paper-muted">02 · Analyzing</span>
              </div>
              <div className="space-y-2.5">
                {[
                  { name: "IMG_0241.jpg", cat: "Sharp", pct: 94, color: "#3DAD7A" },
                  { name: "IMG_0242.jpg", cat: "Blur", pct: 23, color: "#D9A14A" },
                  { name: "IMG_0243.jpg", cat: "Overexposed", pct: 11, color: "#E05A34" },
                  { name: "IMG_0244.jpg", cat: "Sharp", pct: 97, color: "#3DAD7A" },
                ].map((photo, i) => (
                  <div key={photo.name} className="flex items-center gap-2.5">
                    <div
                      className="h-8 w-8 shrink-0 rounded-[3px] overflow-hidden"
                      style={{ background: `${photo.color}22` }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between font-mono text-[9px] text-paper-muted mb-1">
                        <span className="truncate">{photo.name}</span>
                        <span className="ml-2 shrink-0">{photo.cat}</span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-paper-200">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${photo.pct}%`,
                            background: photo.color,
                            transition: `width ${0.6 + i * 0.15}s ease ${0.3 + i * 0.1}s`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-paper-muted">
                24 CV features and the ensemble model run in parallel. Live thumbnails appear as each photo is scored.
              </p>
            </RevealDiv>

            {/* Panel 3 */}
            <RevealRight className="rounded-[8px] border border-paper-border bg-white p-5 shadow-sm card-lift">
              <div className="mb-4 flex items-center gap-2.5">
                <CheckSquare className="h-4 w-4 text-vermilion-500" />
                <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-paper-muted">03 · Review</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 mb-4">
                {[
                  { src: "/demo/portrait_sharp.jpg", badge: "K", bc: "#3D8B68" },
                  { src: "/demo/portrait_blur.jpg", badge: "R", bc: "#C84B4B" },
                  { src: "/demo/portrait_over.jpg", badge: "R", bc: "#C84B4B" },
                  { src: "/demo/portrait_under.jpg", badge: "K", bc: "#3D8B68" },
                  { src: "/demo/portrait_offcenter.jpg", badge: "?", bc: "#8E8880" },
                  { src: "/demo/portrait_poor.jpg", badge: "R", bc: "#C84B4B" },
                ].map((photo, i) => (
                  <div key={i} className="relative aspect-square overflow-hidden rounded-[3px] bg-paper-200">
                    <Image src={photo.src} alt="" fill className="object-cover" sizes="80px" />
                    <span
                      className="absolute right-1 top-1 h-4 w-4 rounded-sm font-mono text-[8px] font-bold text-white flex items-center justify-center"
                      style={{ background: photo.bc }}
                    >
                      {photo.badge}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[13px] leading-relaxed text-paper-muted">
                Contact sheet organized into groups. Click any frame to open the inspector — histogram, probabilities, plain-language reasons.
              </p>
            </RevealRight>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────────────────── */}
      <section id="how-it-works" className="border-t border-paper-border bg-paper-200 py-24 md:py-32">
        <div className="mx-auto max-w-7xl px-6">
          <RevealDiv className="mb-16 max-w-xl">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-vermilion-600">Process</p>
            <h2 className="font-serif text-[2rem] leading-tight tracking-tight text-paper-ink md:text-[2.5rem]">
              How Picksel works
            </h2>
          </RevealDiv>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <RevealDiv
                key={step.num}
                className="rounded-[8px] border border-paper-border bg-paper-canvas p-6 card-lift"
                delay={i + 1}
              >
                {/* Large step number — editorial but legible (using muted ink, not faint border color) */}
                <p className="mb-4 font-serif text-[2.4rem] leading-none select-none" style={{ color: "#C8C2B8" }}>
                  {step.num}
                </p>
                <h3 className="mb-2 font-mono text-[13px] font-medium text-paper-ink">
                  {step.label}
                </h3>
                <p className="text-[13px] leading-relaxed text-paper-muted">{step.body}</p>
              </RevealDiv>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ──────────────────────────────────────────────────────── */}
      <section id="features" className="border-t border-paper-border py-24 md:py-32">
        <div className="mx-auto max-w-7xl px-6">
          <RevealDiv className="mx-auto mb-16 max-w-2xl text-center">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-vermilion-600">Capabilities</p>
            <h2 className="font-serif text-[2rem] leading-tight tracking-tight text-paper-ink md:text-[2.5rem]">
              Built for real photographic workflows
            </h2>
            <p className="mt-4 text-base text-paper-muted">
              Every feature is derived from the actual ML pipeline — not invented for marketing.
            </p>
          </RevealDiv>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat, i) => (
              <RevealDiv
                key={feat.label}
                className="rounded-[8px] border border-paper-border bg-white p-6 card-lift"
                delay={(i % 3) + 1}
              >
                <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-paper-100 text-vermilion-500">
                  {/* Fixed icon size using h-[18px] w-[18px] — Tailwind h-4.5 doesn't exist */}
                  <feat.icon className="h-[18px] w-[18px]" />
                </div>
                <h3 className="mb-2 font-mono text-[13px] font-medium text-paper-ink">{feat.label}</h3>
                <p className="text-[13px] leading-relaxed text-paper-muted">{feat.desc}</p>
              </RevealDiv>
            ))}
          </div>
        </div>
      </section>

      {/* ── EDITORIAL SECTION ─────────────────────────────────────────────── */}
      <section className="border-t border-paper-border bg-paper-200 py-24 md:py-32">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
            <RevealLeft>
              <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-vermilion-600">Editorial Quality</p>
              <h2 className="font-serif text-[2rem] leading-tight tracking-tight text-paper-ink md:text-[2.5rem]">
                The studio workflow,<br />redesigned for speed.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-paper-muted">
                Picksel's Calibrated Graphite Darkroom workspace uses strictly neutral tones
                to avoid biasing your color perception during review — the same principle used
                in professional color-grading suites. Every AI suggestion is verifiable: open
                the inspector to see the 64-bin luminance histogram, shutter speed, aperture,
                and the exact reason a frame was flagged.
              </p>
              <ul className="mt-6 space-y-3">
                {[
                  "Keyboard-velocity workflow: K / R / Arrow / Space loupe",
                  "Side-by-side A/B comparison with synchronized zoom",
                  "Export to ZIP, CSV, or Adobe XMP Lightroom sidecars",
                  "Shoot presets: Wedding, Portrait, Sports, Low-light, Architecture",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[13px] text-paper-muted">
                    <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-vermilion-500" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <Link
                  href="/workspace"
                  className="inline-flex h-10 items-center gap-2 rounded-[4px] bg-[#161513] px-5 font-mono text-[12px] font-medium text-[#F4F1EA] transition hover:bg-[#2a2824]"
                >
                  Open Studio Free
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </RevealLeft>

            <RevealRight>
              {/* Mock darkroom workspace UI */}
              <div className="rounded-[8px] border border-[#2E2B27] bg-[#141312] overflow-hidden shadow-2xl">
                {/* Toolbar */}
                <div className="flex h-10 items-center justify-between border-b border-[#2E2B27] px-4">
                  <div className="flex items-center gap-2">
                    <PickselLogo theme="dark" size={16} showWordmark={false} />
                    <span className="font-mono text-[10px] text-[#7A7368]">/ Portfolio 2024 · 348 photos</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[10px] text-[#8E8880]">
                    <span>Contact Sheet</span>
                    <span className="rounded-[3px] bg-[#E05A34] px-2 py-0.5 font-medium text-white">Export 142</span>
                  </div>
                </div>

                {/* 3-pane layout */}
                <div className="flex h-[220px]">
                  {/* Left rail */}
                  <div className="w-[90px] shrink-0 border-r border-[#2E2B27] p-3 font-mono text-[9px]">
                    {[
                      { key: "All", n: 348, active: false },
                      { key: "Sharp", n: 142, active: true },
                      { key: "Blur", n: 87, active: false },
                      { key: "Overexp.", n: 43, active: false },
                      { key: "Underexp.", n: 29, active: false },
                      { key: "Off-ctr.", n: 47, active: false },
                    ].map((g) => (
                      <div
                        key={g.key}
                        className={`flex justify-between rounded-[2px] px-1.5 py-1 mb-0.5 ${
                          g.active ? "bg-[#2a2824] text-[#F4F1EA]" : "text-[#7A7368]"
                        }`}
                      >
                        <span>{g.key}</span>
                        <span>{g.n}</span>
                      </div>
                    ))}
                  </div>

                  {/* Grid center */}
                  <div className="flex-1 overflow-hidden p-2">
                    <div className="grid grid-cols-4 gap-1 h-full">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div
                          key={i}
                          className={`rounded-[2px] bg-[#1B1A18] border flex items-center justify-center ${
                            i === 2 ? "border-vermilion-500" : "border-[#2E2B27]"
                          }`}
                        >
                          {i === 2 && (
                            <span className="font-mono text-[8px] font-medium text-[#3DAD7A]">K</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Inspector panel */}
                  <div className="w-[90px] shrink-0 border-l border-[#2E2B27] p-2.5">
                    <div className="rounded-[2px] bg-[#1B1A18] h-[60px] mb-2 overflow-hidden" />
                    <div className="space-y-1.5">
                      {[
                        { m: "Sharp", pct: 95, color: "#3DAD7A" },
                        { m: "Exposure", pct: 88, color: "#3DAD7A" },
                        { m: "Comp.", pct: 72, color: "#C88A2E" },
                      ].map((s) => (
                        <div key={s.m}>
                          <div className="flex justify-between font-mono text-[7px] text-[#7A7368] mb-0.5">
                            <span>{s.m}</span>
                            <span>{s.pct}%</span>
                          </div>
                          <div className="h-0.5 rounded-full bg-[#2E2B27]">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${s.pct}%`, background: s.color }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Keyboard shortcut bar */}
                <div className="flex h-6 items-center border-t border-[#2E2B27] px-4 font-mono text-[8px] text-[#7A7368]">
                  <span>K keep · R reject · ← → navigate · Space 1:1 loupe · C compare</span>
                </div>
              </div>
            </RevealRight>
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ─────────────────────────────────────────────────────── */}
      <section className="border-t border-paper-border py-24 md:py-32">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <RevealDiv>
            <h2 className="font-serif text-[2.2rem] leading-tight tracking-tight text-paper-ink md:text-[3rem]">
              Spend less time sorting.<br />
              More time creating.
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-paper-muted">
              Picksel is free, open-source, and runs entirely on your computer. No account,
              no subscription, no data leaving your machine.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/workspace"
                className="inline-flex h-12 items-center gap-2.5 rounded-[4px] bg-[#161513] px-8 font-mono text-[13px] font-medium tracking-wide text-[#F4F1EA] shadow transition hover:bg-[#2a2824] hover:shadow-md"
              >
                Open Studio Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-2 rounded-[4px] border border-paper-border px-6 font-mono text-[13px] text-paper-muted transition hover:border-paper-ink hover:text-paper-ink"
              >
                View on GitHub
              </a>
            </div>
          </RevealDiv>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
