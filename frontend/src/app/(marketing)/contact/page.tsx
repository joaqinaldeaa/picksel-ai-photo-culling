import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="bg-[var(--ivory)]">
      <section className="max-w-7xl mx-auto px-5 py-20 reveal">
        <p className="section-label mb-6">Contact</p>
        <h1 className="font-display text-5xl text-[var(--charcoal)] max-w-lg leading-tight">
          Questions, feedback, or issues?
        </h1>
        <p className="mt-5 text-[var(--ink-muted)] max-w-md leading-relaxed">
          Picksel is an open-source project. The best way to reach us is via GitHub — either through
          an issue (bug reports, feature requests) or a discussion (general questions).
        </p>
      </section>

      <section className="max-w-7xl mx-auto px-5 pb-24 grid md:grid-cols-2 gap-8">
        <div className="bg-white border border-[var(--border-warm)] rounded-sm p-8 reveal stagger-child">
          <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">GitHub Issues</h2>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed mb-5">
            Bug reports and feature requests. Please include your browser/OS, the error message
            if any, and what you expected to happen.
          </p>
          <Link
            href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary"
          >
            Open an issue
          </Link>
        </div>

        <div className="bg-white border border-[var(--border-warm)] rounded-sm p-8 reveal stagger-child">
          <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">GitHub Discussions</h2>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed mb-5">
            General questions, workflow ideas, and community conversation. No bug required —
            just open a discussion.
          </p>
          <Link
            href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling/discussions"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost"
          >
            Start a discussion
          </Link>
        </div>

        <div className="md:col-span-2 bg-[var(--charcoal)] rounded-sm p-8 reveal stagger-child">
          <h2 className="font-display text-2xl text-white mb-3">View the source code</h2>
          <p className="text-sm text-white/70 leading-relaxed mb-5">
            Picksel is fully open-source. The ML training code, model weights, evaluation reports,
            and frontend source are all in the repository.
          </p>
          <Link
            href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary"
          >
            View on GitHub
          </Link>
        </div>
      </section>
    </div>
  );
}
