import Link from "next/link";
import { ArrowLeft, Cpu, Database, Eye, ShieldCheck } from "lucide-react";
import { PickselLogo } from "@/components/PickselLogo";

export default function EthicsPage() {
  return (
    <div className="min-h-screen bg-paper-canvas text-paper-ink">
      <header className="border-b border-paper-border bg-paper-card">
        <div className="mx-auto flex h-[53px] max-w-5xl items-center justify-between px-6">
          <Link href="/" className="focus:outline-none">
            <PickselLogo theme="light" size={24} />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-paper-muted hover:text-paper-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Studio
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-6 py-12">
        <div className="space-y-2 border-b border-paper-border pb-6">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion-600">
            Transparansi Dataset, Model AI & Privasi
          </span>
          <h1 className="font-serif text-4xl text-paper-ink">
            Bagaimana Picksel Melatih & Menjalankan AI Secara Lokal
          </h1>
          <p className="text-sm leading-relaxed text-paper-muted">
            Fotografer berhak mengetahui sumber dataset, algoritma yang dilatih, angka evaluasi asli,
            serta batasan artistik dari sistem seleksi otomatis.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <section className="space-y-2 rounded-[4px] border border-paper-border bg-paper-card p-5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-vermilion-600">
              <Database className="h-4 w-4" /> Dataset Terverifikasi (KonIQ-10k)
            </div>
            <h2 className="font-serif text-xl">KonIQ-10k — University of Konstanz</h2>
            <p className="text-xs leading-relaxed text-paper-muted">
              Model klasifikasi teknis Picksel dilatih menggunakan dataset publik terverifikasi{" "}
              <strong>KonIQ-10k</strong> (Hosu et al., <em>IEEE Transactions on Image Processing</em>, 2020;
              DOI <code>10.1109/TIP.2020.2967829</code>; Arsip DaRUS <code>10.18419/DARUS-2435</code>; lisensi CC-BY 4.0)
              yang terdiri dari 10.073 foto fotografi nyata dengan 1,2+ juta penilaian kualitas manusia.
              Pembagian <code>train / val / test</code> dikelompokkan berdasarkan klaster semantik VGG-16 sehingga
              adegan serupa tidak pernah bocor ke set evaluasi.
            </p>
          </section>

          <section className="space-y-2 rounded-[4px] border border-paper-border bg-paper-card p-5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-vermilion-600">
              <Eye className="h-4 w-4" /> Deteksi Wajah & Mata Tertutup
            </div>
            <h2 className="font-serif text-xl">Google AI Edge MediaPipe Face Landmarker</h2>
            <p className="text-xs leading-relaxed text-paper-muted">
              Deteksi wajah, <em>Key-Face Crop</em>, skor senyum, dan deteksi mata tertutup (<em>blink</em>)
              menggunakan pipeline pra-latih resmi <strong>MediaPipe Face Landmarker</strong> (BlazeFace Short-Range +
              FaceMesh V2 478 landmark 3D + 52 ARKit Blendshapes MLP-Mixer, lisensi Apache 2.0) yang dilatih pada
              30.000+ foto beragam lintas demografi global, berjalan 100% lokal via WebAssembly/WebGL di browser.
            </p>
          </section>

          <section className="space-y-2 rounded-[4px] border border-paper-border bg-paper-card p-5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-vermilion-600">
              <Cpu className="h-4 w-4" /> 5 Algoritma ML + Grouping Burst
            </div>
            <h2 className="font-serif text-xl">Perbandingan Multi-Model & 64-bit dHash</h2>
            <p className="text-xs leading-relaxed text-paper-muted">
              Pipeline <code>ml/train.py</code> melatih dan membandingkan 5 algoritma pada 24 fitur CV
              (termasuk crop 1:1 resolusi asli): <strong>Rule-Based Baseline</strong>,{" "}
              <strong>Logistic Regression (L2)</strong>, <strong>Random Forest</strong>,{" "}
              <strong>HistGradientBoosting</strong>, dan <strong>RBF SVM</strong>. Pengelompokan duplikat
              menggunakan 64-bit perceptual <code>dHash</code> + selisih waktu EXIF <code>DateTimeOriginal</code>.
            </p>
          </section>

          <section className="space-y-2 rounded-[4px] border border-paper-border bg-paper-card p-5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-sage-600">
              <ShieldCheck className="h-4 w-4" /> Privasi & Kendali Artistik
            </div>
            <h2 className="font-serif text-xl">100% Lokal, Non-Destruktif, Manusia Memutuskan</h2>
            <p className="text-xs leading-relaxed text-paper-muted">
              Foto klien tidak pernah dikirim ke server eksternal atau dipakai melatih ulang model pihak ketiga.
              File asli tidak pernah dihapus — ekspor ke Lightroom menggunakan sidecar <code>.xmp</code> non-destruktif.
              Gaya artistik seperti <em>motion blur</em> kreatif, <em>low-key portrait</em>, atau <em>bokeh</em> ekstrem
              selalu dapat dipertahankan lewat tombol Override, preset pemotretan, dan keputusan akhir fotografer.
            </p>
          </section>
        </div>

        <div className="rounded-[4px] border border-paper-border bg-paper-card p-5 text-xs text-paper-muted">
          Laporan lengkap sumber dataset, checksum MD5/SHA-256, kurva & tabel hasil training 5 algoritma,
          confusion matrix, serta audit bias subgrup tersedia terbuka di repositori GitHub:{" "}
          <a
            href="https://github.com/joaqinaldeaa/picksel-ai-photo-culling/blob/main/docs/ML_TRAINING_AND_DATASET.md"
            target="_blank"
            rel="noreferrer"
            className="font-mono text-vermilion-600 underline"
          >
            docs/ML_TRAINING_AND_DATASET.md
          </a>
          .
        </div>
      </main>
    </div>
  );
}
