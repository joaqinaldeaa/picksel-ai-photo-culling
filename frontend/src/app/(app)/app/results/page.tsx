"use client";

import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { useEffect, Suspense } from "react";

function ResultsContent() {
  const params = useSearchParams();
  const router = useRouter();
  const sessionId = params.get("session");

  useEffect(() => {
    const dest = sessionId ? `/workspace?session=${sessionId}` : "/workspace";
    router.replace(dest);
  }, [router, sessionId]);

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center">
      <p className="text-sm text-[var(--ink-muted)] animate-pulse">Opening workspace…</p>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <ResultsContent />
    </Suspense>
  );
}
