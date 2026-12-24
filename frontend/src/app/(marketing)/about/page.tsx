import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "About Picksel" };

export default function AboutPage() {
  return (
    <div className="bg-[var(--ivory)]">
      <section className="max-w-7xl mx-auto px-5 py-20 reveal">
        <p className="section-label mb-6">About</p>
        <h1 className="font-display text-5xl md:text-6xl text-[var(--charcoal)] max-w-2xl leading-tight">
          Built for photographers who care about their time.
        </h1>
      </section>

      <section className="border-t border-[var(--border-warm)] bg-white py-20">
        <div className="max-w-3xl mx-auto px-5 space-y-6 text-[var(--ink-muted)] leading-relaxed reveal">
          <p>
            Picksel started as a question: how much of a photographer&apos;s culling work is genuinely
            creative, and how much is just eliminating the technically obvious? Blur, overexposure,
            missed focus — these don&apos;t require taste to identify. They require patience.
          </p>
          <p>
            The project trained an ensemble of machine learning models on KonIQ-10k, an academic
            image quality assessment dataset of 10,073 real photographs, each annotated with
            multi-label quality defects. The goal was not to build a model that ranks artistic
            quality — that remains a human judgment. The goal was to automate the technical triage.
          </p>
          <p>
            The result is a five-label classifier that runs either as a Logistic Regression model
            in the browser (no server, no account, offline) or as a full four-model ensemble via
            a local FastAPI server. Test accuracy on 1,986 held-out photos: 96.98%.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 py-20">
        <h2 className="font-display text-3xl text-[var(--charcoal)] mb-10 reveal">Design philosophy</h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              title: "Honest capability",
              body: "Picksel does not claim to understand aesthetics or artistic merit. It measures 24 technical signals and reports what it finds. The thresholds are configurable because the right threshold depends on your standards, not ours.",
            },
            {
              title: "Local first",
              body: "Every photo you take is personal. Picksel runs on your machine. The browser engine uses JSON model weights and never makes a network request. The FastAPI backend listens only on localhost. Your images do not travel anywhere.",
            },
            {
              title: "Transparent model",
              body: "The training data, evaluation methodology, feature schema, and model weights are all in the repository. You can audit every number in the reports and reproduce the training run from the published Colab notebook.",
            },
          ].map((p) => (
            <div key={p.title} className="border-t-2 border-[var(--accent)] pt-5 reveal stagger-child">
              <h3 className="font-semibold text-[var(--charcoal)] mb-2">{p.title}</h3>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[var(--charcoal)] py-14">
        <div className="max-w-7xl mx-auto px-5 flex flex-wrap gap-6 items-center justify-between reveal">
          <div>
            <p className="text-white/60 text-sm mb-1">Source code, model weights, evaluation data</p>
            <Link
              href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white font-semibold text-sm hover:underline"
            >
              github.com/joaqinaldeaa/picksel-ai-photo-culling →
            </Link>
          </div>
          <div className="flex gap-3">
            <Link href="/ethics" className="btn-ghost border-white/30 text-white/80 hover:border-white/60">Ethics & data</Link>
            <Link href="/app" className="btn-primary">Start Culling</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
