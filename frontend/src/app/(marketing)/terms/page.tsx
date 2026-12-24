import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <div className="bg-[var(--ivory)]">
      <section className="max-w-3xl mx-auto px-5 py-20">
        <p className="section-label mb-6">Legal</p>
        <h1 className="font-display text-4xl text-[var(--charcoal)] mb-10">Terms of Use</h1>

        <div className="space-y-10 text-sm text-[var(--ink-muted)] leading-relaxed">
          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">1. What Picksel is</h2>
            <p>Picksel is an open-source, locally operated photo culling tool. It is provided free of
            charge under the MIT license. The source code is publicly available at
            github.com/joaqinaldeaa/picksel-ai-photo-culling.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">2. No warranty</h2>
            <p>Picksel is provided "as is" without warranty of any kind. The AI quality assessments
            are probabilistic predictions from a machine learning model and may not match human
            judgment or be suitable for professional editorial decisions. We make no guarantee of
            accuracy, completeness, or fitness for any particular purpose.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">3. Your photos and data</h2>
            <p>You retain all rights to your photographs. Picksel processes photos locally on your
            machine. No photo data is transmitted to any server operated by this project. You are
            responsible for maintaining backups of your original files.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">4. Acceptable use</h2>
            <p>You may use Picksel for personal, commercial, educational, or research purposes, subject
            to the MIT license. You may not use Picksel&apos;s codebase or model weights to build a product
            that misrepresents its AI capabilities or deceives end users about the source or accuracy
            of image quality assessments.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">5. Training data license</h2>
            <p>The EnsembleMultiLabel model was trained on KonIQ-10k, an academic image quality
            assessment dataset. Use of the trained model weights for commercial applications should
            be reviewed against the KonIQ-10k dataset license terms. See /ethics for full dataset
            provenance and licensing details.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">6. Limitation of liability</h2>
            <p>In no event shall the Picksel contributors be liable for any direct, indirect, incidental,
            or consequential damages arising out of the use or inability to use this software, including
            but not limited to loss or corruption of photo files.</p>
          </div>

          <p className="text-xs text-[var(--ink-muted)] opacity-60 font-mono">
            Last updated: December 2026
          </p>
        </div>
      </section>
    </div>
  );
}
