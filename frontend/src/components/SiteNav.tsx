"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";

type NavItem =
  | { label: string; href: string }
  | { label: string; dropdown: Array<{ label: string; href: string; desc: string }> };

const navItems: NavItem[] = [
  {
    label: "Product",
    dropdown: [
      { label: "Overview",     href: "/product",        desc: "What Picksel is and how it works" },
      { label: "Features",     href: "/features",       desc: "AI quality labels, batch review, export" },
      { label: "How It Works", href: "/how-it-works",   desc: "Upload → Analyze → Review → Export" },
    ],
  },
  { label: "For Photographers", href: "/for-photographers" },
  { label: "About",             href: "/about" },
  { label: "FAQ",               href: "/faq" },
];

export default function SiteNav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open,     setOpen]     = useState(false);
  const [openIdx,  setOpenIdx]  = useState<number | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => { setOpen(false); setOpenIdx(null); }, [pathname]);

  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(href));

  return (
    <>
      <header
        className={[
          "fixed top-0 inset-x-0 z-50 transition-all duration-300",
          scrolled
            ? "nav-backdrop bg-[rgba(242,235,221,0.88)] border-b-2 border-[var(--brass-deep)]"
            : "bg-transparent",
        ].join(" ")}
      >
        <div className="max-w-7xl mx-auto px-5 h-14 flex items-center justify-between gap-4">

          {/* ── Logotype ── */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            {/* Aperture icon */}
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none" className="transition-transform duration-300 group-hover:rotate-45">
              <circle cx="13" cy="13" r="11.5" stroke="var(--brass-deep)" strokeWidth="1.5"/>
              <circle cx="13" cy="13" r="7"    stroke="var(--brass-deep)" strokeWidth="1" opacity="0.6"/>
              <circle cx="13" cy="13" r="3"    fill="var(--walnut)"/>
              {/* Aperture blades */}
              {[0,60,120,180,240,300].map((a) => (
                <line
                  key={a}
                  x1="13" y1="6"
                  x2="13" y2="13"
                  stroke="var(--brass-deep)"
                  strokeWidth="1"
                  opacity="0.5"
                  transform={`rotate(${a} 13 13)`}
                />
              ))}
            </svg>
            <span
              className="font-display text-sm tracking-widest text-[var(--charcoal)] uppercase"
            >
              Picksel
            </span>
            <span className="indicator ml-0.5" data-on="teal" style={{ width: 6, height: 6 }} />
          </Link>

          {/* ── Desktop nav ── */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item, idx) => {
              if ("dropdown" in item) {
                return (
                  <div key={idx} className="relative">
                    <button
                      onMouseEnter={() => setOpenIdx(idx)}
                      onMouseLeave={() => setOpenIdx(null)}
                      className={[
                        "flex items-center gap-1 px-3 py-2 font-mono text-xs uppercase tracking-widest rounded transition-colors",
                        openIdx === idx
                          ? "text-[var(--walnut)]"
                          : "text-[var(--ink-muted)] hover:text-[var(--walnut)]",
                      ].join(" ")}
                    >
                      {item.label}
                      <svg width="8" height="5" viewBox="0 0 8 5" fill="none" className="mt-0.5 opacity-40">
                        <path d="M1 1l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                      </svg>
                    </button>

                    <div
                      onMouseEnter={() => setOpenIdx(idx)}
                      onMouseLeave={() => setOpenIdx(null)}
                      className={[
                        "absolute top-full left-1/2 -translate-x-1/2 pt-2 w-56",
                        "transition-all duration-150",
                        openIdx === idx
                          ? "opacity-100 pointer-events-auto translate-y-0"
                          : "opacity-0 pointer-events-none -translate-y-1",
                      ].join(" ")}
                    >
                      <div className="panel-lab overflow-hidden">
                        {item.dropdown.map((sub) => (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            className={[
                              "block px-4 py-3 hover:bg-[var(--ivory-deep)] transition-colors border-b border-[var(--border-warm)] last:border-0",
                              isActive(sub.href) ? "text-[var(--rust)]" : "",
                            ].join(" ")}
                          >
                            <span className="block font-mono text-xs uppercase tracking-widest font-bold text-[var(--charcoal)]">
                              {sub.label}
                            </span>
                            <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                              {sub.desc}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={[
                    "px-3 py-2 font-mono text-xs uppercase tracking-widest rounded transition-colors",
                    isActive(item.href)
                      ? "text-[var(--walnut)] font-bold"
                      : "text-[var(--ink-muted)] hover:text-[var(--walnut)]",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* ── CTA right ── */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/contact"
              className="font-mono text-xs uppercase tracking-widest text-[var(--ink-muted)] hover:text-[var(--walnut)] transition-colors"
            >
              Contact
            </Link>
            <Link href="/app" className="btn-primary text-xs py-1.5 px-4">
              Start Culling
            </Link>
          </div>

          {/* ── Mobile hamburger ── */}
          <button
            onClick={() => setOpen(!open)}
            aria-label={open ? "Close menu" : "Open menu"}
            className="md:hidden p-2 -mr-2 text-[var(--charcoal)]"
          >
            <span className={["block w-5 h-0.5 bg-current transition-all", open ? "rotate-45 translate-y-[6px]" : ""].join(" ")} />
            <span className={["block w-5 h-0.5 bg-current mt-1.5 transition-all", open ? "opacity-0" : ""].join(" ")} />
            <span className={["block w-5 h-0.5 bg-current mt-1.5 transition-all", open ? "-rotate-45 -translate-y-[6px]" : ""].join(" ")} />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <nav className="absolute top-14 right-0 bottom-0 w-72 panel-lab overflow-y-auto px-5 py-6 flex flex-col gap-1 rounded-none border-l border-[var(--brass-deep)]">
            {navItems.map((item, idx) => {
              if ("dropdown" in item) {
                return (
                  <div key={idx}>
                    <button
                      onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
                      className="w-full text-left flex items-center justify-between py-3 font-mono text-xs uppercase tracking-widest font-bold text-[var(--charcoal)]"
                    >
                      {item.label}
                      <span className={`text-[var(--brass)] transition-transform ${openIdx === idx ? "rotate-45" : ""}`}>+</span>
                    </button>
                    {openIdx === idx && (
                      <div className="pl-3 flex flex-col gap-1 pb-2 border-l border-[var(--brass-deep)]/30 ml-2">
                        {item.dropdown.map((sub) => (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            className="py-2 font-mono text-xs uppercase tracking-widest text-[var(--ink-muted)] hover:text-[var(--walnut)]"
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="py-3 font-mono text-xs uppercase tracking-widest font-bold text-[var(--charcoal)] border-b border-[var(--border-warm)] last:border-0"
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-4 flex flex-col gap-3">
              <Link href="/contact" className="btn-ghost text-center justify-center">Contact</Link>
              <Link href="/app" className="btn-primary justify-center text-center">Start Culling</Link>
            </div>
          </nav>
        </div>
      )}

      <div className="h-14" />
    </>
  );
}
