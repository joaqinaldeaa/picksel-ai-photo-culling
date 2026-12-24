"use client";

import { useEffect, useRef } from "react";

/**
 * Attaches an IntersectionObserver that adds `.in-view` to `.reveal`
 * elements once they enter the viewport. Motion is disabled automatically
 * by the CSS `prefers-reduced-motion` media query.
 */
export default function RevealProvider() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (targets.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);

  return null;
}
