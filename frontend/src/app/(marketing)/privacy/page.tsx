import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="bg-[var(--ivory)]">
      <section className="max-w-3xl mx-auto px-5 py-20">
        <p className="section-label mb-6">Privacy</p>
        <h1 className="font-display text-4xl text-[var(--charcoal)] mb-10">Privacy Policy</h1>

        <div className="bg-white border border-[var(--border-warm)] rounded-sm p-6 mb-10">
          <p className="text-sm font-semibold text-[var(--charcoal)] mb-2">Summary</p>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            Picksel does not collect, store, transmit, or sell any personal data or photo data.
            It runs entirely on your local machine. There are no accounts, no analytics trackers,
            no cookies, and no external API calls made by the application.
          </p>
        </div>

        <div className="space-y-10 text-sm text-[var(--ink-muted)] leading-relaxed">
          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">1. Data we do not collect</h2>
            <p>Picksel does not collect: your name, email address, location, device identifiers,
            IP address, photos, photo metadata (EXIF), or any usage analytics. We have no server
            that receives requests from the application other than the GitHub CDN that delivers
            the static website files.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">2. How your photos are processed</h2>
            <p><strong className="text-[var(--charcoal)]">Browser engine mode:</strong> Photos are loaded into browser memory using the File API.
            Computer-vision features are extracted in-browser using JavaScript. The trained model
            weights are a static JSON file served with the page. No photo data or feature data
            leaves the browser. Photos are stored temporarily in IndexedDB on your device.
            Clearing browser storage removes all session data.</p>
            <p className="mt-3"><strong className="text-[var(--charcoal)]">FastAPI backend mode:</strong> When you run the FastAPI server locally on your own machine,
            photos are written to your local /backend/storage/ directory. The server listens on
            localhost only (port 8000 by default) and does not communicate with any external service.
            Running the backend is optional.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">3. Cookies and local storage</h2>
            <p>The website does not set cookies. The application uses browser IndexedDB for session
            persistence in browser mode. This data never leaves your device and is not accessible
            to any server.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">4. Third-party services</h2>
            <p>The application uses no third-party analytics, advertising, or tracking services.
            The deployed website is hosted on Vercel, which may collect standard server access
            logs (IP address, request path, timestamp) as part of its infrastructure operation.
            These logs are subject to Vercel&apos;s own privacy policy and are not shared with the
            Picksel project.</p>
          </div>

          <div>
            <h2 className="font-display text-2xl text-[var(--charcoal)] mb-3">5. Contact</h2>
            <p>Questions about privacy: open a GitHub issue at
            github.com/joaqinaldeaa/picksel-ai-photo-culling/issues.
            </p>
          </div>

          <p className="text-xs text-[var(--ink-muted)] opacity-60 font-mono">
            Last updated: December 2026
          </p>
        </div>
      </section>
    </div>
  );
}
