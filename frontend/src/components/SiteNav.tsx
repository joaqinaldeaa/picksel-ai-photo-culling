"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PickselLogo } from "@/components/PickselLogo";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Features", href: "/#features" },
  { label: "About", href: "/about" },
  { label: "Dataset & Ethics", href: "/ethics" },
];

export function SiteNav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled || menuOpen
          ? "nav-backdrop border-b border-paper-border shadow-sm"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between px-6">
        {/* Logo */}
        <Link href="/" aria-label="Picksel home" className="shrink-0">
          <PickselLogo theme="light" size={22} showWordmark />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-paper-muted hover:text-paper-ink transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop CTA */}
        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/workspace"
            className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#161513] px-5 font-mono text-[12px] font-medium tracking-wide text-[#F4F1EA] transition hover:bg-[#2a2824]"
          >
            Open Studio
          </Link>
        </div>

        {/* Mobile hamburger */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="md:hidden p-2 text-paper-ink"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          ref={menuRef}
          className="md:hidden border-t border-paper-border bg-paper-canvas px-6 pb-5 pt-4"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-[3px] px-3 py-2.5 text-sm text-paper-muted hover:bg-paper-200 hover:text-paper-ink"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-3 pt-3 border-t border-paper-border">
              <Link
                href="/workspace"
                className="inline-flex w-full justify-center items-center h-10 rounded-[4px] bg-[#161513] font-mono text-[12px] font-medium text-[#F4F1EA]"
              >
                Open Studio
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
