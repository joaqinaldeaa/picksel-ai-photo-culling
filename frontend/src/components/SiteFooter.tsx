"use client";

import Link from "next/link";
import { PickselLogo } from "@/components/PickselLogo";
import { Github } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-paper-border bg-paper-canvas">
      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand column */}
          <div className="lg:col-span-2">
            <PickselLogo theme="light" size={22} showWordmark />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-paper-muted">
              AI-assisted photo culling for photographers. 100% local — your photos
              never leave your machine.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a
                href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-[4px] border border-paper-border px-3 py-1.5 font-mono text-[11px] text-paper-muted hover:border-paper-ink hover:text-paper-ink transition"
                aria-label="View on GitHub"
              >
                <Github className="h-3.5 w-3.5" />
                Source on GitHub
              </a>
            </div>
          </div>

          {/* Product links */}
          <div>
            <h3 className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-paper-muted">
              Product
            </h3>
            <ul className="space-y-2.5 text-sm text-paper-muted">
              {[
                { label: "Open Studio", href: "/workspace" },
                { label: "How It Works", href: "/#how-it-works" },
                { label: "Features", href: "/#features" },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-paper-ink transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Learn links */}
          <div>
            <h3 className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-paper-muted">
              Learn
            </h3>
            <ul className="space-y-2.5 text-sm text-paper-muted">
              {[
                { label: "About", href: "/about" },
                { label: "Dataset & Ethics", href: "/ethics" },
                { label: "GitHub Repo", href: "https://github.com/joaqinaldeaa/picksel-ai-photo-culling" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="hover:text-paper-ink transition-colors"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col gap-2 border-t border-paper-border pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[11px] text-paper-muted">
            © {new Date().getFullYear()} Picksel. MIT License.
          </p>
          <p className="font-mono text-[11px] text-paper-muted">
            Trained on{" "}
            <a
              href="https://doi.org/10.18419/DARUS-2435"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-paper-ink"
            >
              KonIQ-10k
            </a>{" "}
            · 10,073 photos · Acc 96.98% · Macro-F1 89.60%
          </p>
        </div>
      </div>
    </footer>
  );
}
