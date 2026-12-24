"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import PickselLogo from "@/components/PickselLogo";

type NavItem =
  | { label: string; href: string }
  | {
      label: string;
      dropdown: Array<{ label: string; href: string; desc: string }>;
    };

const navItems: NavItem[] = [
  {
    label: "Product",
    dropdown: [
      { label: "Overview",       href: "/product",          desc: "What Picksel is and how it works" },
      { label: "Features",       href: "/features",         desc: "AI quality labels, batch review, export" },
      { label: "How It Works",   href: "/how-it-works",     desc: "Upload → Analyze → Review → Export" },
    ],
  },
  { label: "For Photographers", href: "/for-photographers" },
  { label: "About",             href: "/about" },
  { label: "FAQ",               href: "/faq" },
];

export default function SiteNav() {
  const pathname   = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open,     setOpen]     = useState(false);
  const [openIdx,  setOpenIdx]  = useState<number | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Close mobile nav when navigating */
  useEffect(() => { setOpen(false); setOpenIdx(null); }, [pathname]);

  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(href));

  return (
    <>
      <header
        className={[
          "fixed top-0 inset-x-0 z-50 transition-all duration-300",
          scrolled
            ? "nav-backdrop bg-white/80 border-b border-[var(--border-warm)]"
            : "bg-transparent",
        ].join(" ")}
      >
        <div className="max-w-7xl mx-auto px-5 h-14 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <PickselLogo theme="light" size={28} showWordmark={false} />
            <span
              className="text-sm font-semibold tracking-tight text-[var(--charcoal)]"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              Picksel
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item, idx) => {
              if ("dropdown" in item) {
                return (
                  <div key={idx} className="relative group">
                    <button
                      onMouseEnter={() => setOpenIdx(idx)}
                      onMouseLeave={() => setOpenIdx(null)}
                      className={[
                        "flex items-center gap-1 px-3 py-2 text-sm rounded transition-colors",
                        openIdx === idx
                          ? "text-[var(--charcoal)]"
                          : "text-[var(--ink-muted)] hover:text-[var(--charcoal)]",
                      ].join(" ")}
                    >
                      {item.label}
                      <svg width="10" height="6" viewBox="0 0 10 6" fill="none" className="mt-0.5 opacity-50">
                        <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                      </svg>
                    </button>

                    {/* Dropdown */}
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
                      <div className="bg-white border border-[var(--border-warm)] rounded-md shadow-lg overflow-hidden">
                        {item.dropdown.map((sub) => (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            className={[
                              "block px-4 py-3 hover:bg-[var(--ivory)] transition-colors",
                              isActive(sub.href) ? "text-[var(--accent)]" : "",
                            ].join(" ")}
                          >
                            <span className="block text-sm font-medium text-[var(--charcoal)]">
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
                    "px-3 py-2 text-sm rounded transition-colors",
                    isActive(item.href)
                      ? "text-[var(--charcoal)] font-medium"
                      : "text-[var(--ink-muted)] hover:text-[var(--charcoal)]",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* CTA */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/contact"
              className="text-sm text-[var(--ink-muted)] hover:text-[var(--charcoal)] transition-colors"
            >
              Contact
            </Link>
            <Link href="/app" className="btn-primary text-sm py-1.5 px-4">
              Start Culling
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setOpen(!open)}
            aria-label={open ? "Close menu" : "Open menu"}
            className="md:hidden p-2 -mr-2 text-[var(--charcoal)]"
          >
            <span
              className={[
                "block w-5 h-0.5 bg-current transition-all",
                open ? "rotate-45 translate-y-[6px]" : "",
              ].join(" ")}
            />
            <span
              className={[
                "block w-5 h-0.5 bg-current mt-1.5 transition-all",
                open ? "opacity-0" : "",
              ].join(" ")}
            />
            <span
              className={[
                "block w-5 h-0.5 bg-current mt-1.5 transition-all",
                open ? "-rotate-45 -translate-y-[6px]" : "",
              ].join(" ")}
            />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/20"
            onClick={() => setOpen(false)}
          />
          <nav className="absolute top-14 right-0 bottom-0 w-72 bg-white overflow-y-auto px-5 py-6 flex flex-col gap-1">
            {navItems.map((item, idx) => {
              if ("dropdown" in item) {
                return (
                  <div key={idx}>
                    <button
                      onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
                      className="w-full text-left flex items-center justify-between py-3 text-sm font-medium text-[var(--charcoal)]"
                    >
                      {item.label}
                      <span className={openIdx === idx ? "rotate-45" : ""}>+</span>
                    </button>
                    {openIdx === idx && (
                      <div className="pl-3 flex flex-col gap-1 pb-2">
                        {item.dropdown.map((sub) => (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            className="py-2 text-sm text-[var(--ink-muted)] hover:text-[var(--charcoal)]"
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
                  className="py-3 text-sm font-medium text-[var(--charcoal)] border-b border-[var(--border-warm)] last:border-0"
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-4 flex flex-col gap-3">
              <Link href="/contact" className="btn-ghost text-center justify-center">
                Contact
              </Link>
              <Link href="/app" className="btn-primary justify-center text-center">
                Start Culling
              </Link>
            </div>
          </nav>
        </div>
      )}

      {/* Nav spacer */}
      <div className="h-14" />
    </>
  );
}
