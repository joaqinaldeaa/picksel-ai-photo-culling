"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ArrowRight } from "lucide-react";

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { el.classList.add("visible"); observer.disconnect(); } },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}

function RevealBlock({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useReveal();
  return <div ref={ref} className={`reveal ${className}`}>{children}</div>;
}

const STACK = [
  { label: "Frontend", value: "Next.js 15 · React 19 · Tailwind CSS" },
  { label: "Backend", value: "FastAPI · SQLite WAL · ProcessPoolExecutor" },
  { label: "ML Model", value: "EnsembleMultiLabel · LR + RF + HistGB + SVM" },
  { label: "Dataset", value: "KonIQ-10k · 10,073 photos · CC-BY 4.0" },
  { label: "Face Analysis", value: "MediaPipe Face Landmarker (on-device)" },
  { label: "License", value: "MIT · Open Source" },
];

export default function AboutPage() {
  return (
    <div className="bg-paper-canvas text-paper-ink">
      <SiteNav />

      <main className="pt-[120px] pb-24">
        <div className="mx-auto max-w-3xl px-6">
          {/* Header */}
          <RevealBlock className="visible">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-vermilion-600">About</p>
            <h1 className="font-serif text-[2.4rem] leading-[1.1] tracking-tight text-paper-ink md:text-[3rem]">
              Built by photographers,<br />for photographers.
            </h1>
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-paper-muted">
              Picksel was built to solve a familiar problem: coming home from a shoot with
              hundreds or thousands of frames and spending hours on the mechanical first-pass
              before any creative work can begin. It is a fully local AI assistant for that
              first pass — evaluating technical quality only, and always leaving the final
              creative decision to you.
            </p>
          </RevealBlock>

          {/* Mission */}
          <RevealBlock className="mt-16">
            <h2 className="mb-4 font-serif text-[1.6rem] tracking-tight">Our approach</h2>
            <p className="text-base leading-relaxed text-paper-muted">
              Picksel does not attempt to replace a photographer's taste. Instead, it removes the
              mechanical bottleneck: identifying technically soft, mis-exposed, or badly framed
              shots that no client would ever receive anyway. Every judgement it makes is
              inspectable — you can open any photo and see the exact histogram, feature values,
              and plain-language reason behind the flag. When you disagree, your override always wins.
            </p>
          </RevealBlock>

          {/* Technology */}
          <RevealBlock className="mt-16">
            <h2 className="mb-4 font-serif text-[1.6rem] tracking-tight">How the AI works</h2>
            <p className="text-base leading-relaxed text-paper-muted">
              The core model is a soft-voting ensemble of Logistic Regression, Random Forest,
              HistGradientBoosting, and an RBF SVM — trained on the KonIQ-10k image-quality
              dataset of 10,073 real photographs with MOS ratings from 1,459 human raters. From
              each photo, 24 computer-vision features are extracted (Laplacian variance,
              Tenengrad, FFT energy, luminance percentiles, subject offset, face position, noise
              estimates, resolution) and evaluated against five defect labels: blur, off-center,
              poor quality, overexposed, and underexposed. On a held-out test set of 1,986
              photos, the ensemble reaches 96.98% accuracy and 89.60% macro-F1.
            </p>
          </RevealBlock>

          {/* Privacy */}
          <RevealBlock className="mt-16">
            <h2 className="mb-4 font-serif text-[1.6rem] tracking-tight">Local-first, always</h2>
            <p className="text-base leading-relaxed text-paper-muted">
              Client galleries are sensitive. Picksel runs its entire pipeline — thumbnailing,
              feature extraction, and model inference — on your own machine, either fully in the
              browser using exported model weights, or through a local FastAPI server. No photo,
              thumbnail, or metadata is ever transmitted to a third-party server.
            </p>
          </RevealBlock>

          {/* Stack table */}
          <RevealBlock className="mt-16">
            <h2 className="mb-6 font-serif text-[1.6rem] tracking-tight">Technology</h2>
            <div className="overflow-hidden rounded-[8px] border border-paper-border bg-white">
              <table className="w-full text-sm">
                <tbody>
                  {STACK.map((row, i) => (
                    <tr key={row.label} className={i % 2 === 0 ? "bg-transparent" : "bg-paper-100/50"}>
                      <td className="w-[140px] px-5 py-3.5 font-mono text-[11px] uppercase tracking-wide text-paper-muted">
                        {row.label}
                      </td>
                      <td className="px-5 py-3.5 text-paper-ink">{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </RevealBlock>

          {/* CTA */}
          <RevealBlock className="mt-16 rounded-[8px] border border-paper-border bg-paper-200 p-8 text-center">
            <p className="font-serif text-[1.5rem] tracking-tight">Try it yourself</p>
            <p className="mt-3 text-sm text-paper-muted">
              Open the studio and run the one-click demo shoot — no photos required.
            </p>
            <Link
              href="/workspace"
              className="mt-6 inline-flex h-11 items-center gap-2.5 rounded-[4px] bg-[#161513] px-6 font-mono text-[13px] font-medium tracking-wide text-[#F4F1EA] transition hover:bg-[#2a2824]"
            >
              Open Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </RevealBlock>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
