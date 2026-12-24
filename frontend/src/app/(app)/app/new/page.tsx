"use client";

import { useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

export default function NewSessionPage() {
  const [dragging, setDragging] = useState(false);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback((_files: FileList | null) => {
    // Store file refs in sessionStorage then open workspace
    // The workspace checks for a "pendingFiles" flag and opens the ingest panel
    sessionStorage.setItem("picksel_start_new", "1");
    router.push("/workspace");
  }, [router]);

  return (
    <div className="min-h-[calc(100vh-56px)] bg-[var(--ivory)] flex items-center justify-center px-5">
      <div className="max-w-xl w-full">
        <p className="section-label justify-center mb-6">New session</p>
        <h1 className="font-display text-4xl text-[var(--charcoal)] text-center mb-3">
          Drop your photos to start.
        </h1>
        <p className="text-sm text-[var(--ink-muted)] text-center mb-10">
          JPG, PNG, WebP — or RAW/HEIC via the FastAPI backend.
        </p>

        {/* Drop zone */}
        <div
          onDragEnter={() => setDragging(true)}
          onDragLeave={() => setDragging(false)}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={[
            "border-2 border-dashed rounded-sm py-16 px-8 text-center cursor-pointer transition-colors",
            dragging
              ? "border-[var(--accent)] bg-[var(--accent)]/5"
              : "border-[var(--border-warm)] bg-white hover:border-[var(--charcoal)]/30",
          ].join(" ")}
        >
          <svg
            width="40" height="40" viewBox="0 0 40 40" fill="none"
            className="mx-auto mb-4 text-[var(--ink-muted)] opacity-40"
          >
            <rect x="4" y="4" width="32" height="32" rx="4" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M20 13v14M13 20l7-7 7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <p className="text-sm font-medium text-[var(--charcoal)]">
            {dragging ? "Release to open" : "Drop photos here"}
          </p>
          <p className="text-xs text-[var(--ink-muted)] mt-1">or click to browse files</p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,.heic,.heif,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2"
            className="sr-only"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>

        <p className="mt-6 text-xs text-center text-[var(--ink-muted)] opacity-60">
          Files stay on your device — no upload to any server.
        </p>
      </div>
    </div>
  );
}
