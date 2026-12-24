"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Scroll-reveal controller for the whole site.
 *
 * Adds `.in-view` to any `.reveal` element when it enters the viewport.
 * Re-scans on every route change (Next.js keeps the layout mounted across
 * client-side navigation, so a one-shot scan would leave later pages hidden).
 * Motion is opt-in via CSS: all transitions live inside a
 * `prefers-reduced-motion: no-preference` block, so reduced-motion users
 * simply see the final state with no transform.
 */
export default function RevealProvider() {
  const pathname = usePathname();

  useEffect(() => {
    let io: IntersectionObserver | null = null;

    const run = () => {
      const targets = Array.from(
        document.querySelectorAll<HTMLElement>(".reveal:not(.in-view)")
      );
      if (targets.length === 0) return;

      // Graceful fallback: reveal everything if IO is unavailable.
      if (typeof IntersectionObserver === "undefined") {
        targets.forEach((t) => t.classList.add("in-view"));
        return;
      }

      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add("in-view");
              io?.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
      );

      targets.forEach((t) => io?.observe(t));
    };

    // Run after paint so freshly mounted route content exists in the DOM.
    const raf = requestAnimationFrame(run);

    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [pathname]);

  return null;
}
