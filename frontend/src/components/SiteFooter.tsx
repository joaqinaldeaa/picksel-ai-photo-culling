import Link from "next/link";

const links = {
  Product: [
    { label: "Overview",          href: "/product"           },
    { label: "Features",          href: "/features"          },
    { label: "How It Works",      href: "/how-it-works"      },
    { label: "For Photographers", href: "/for-photographers" },
  ],
  Workspace: [
    { label: "Start Culling",     href: "/app"              },
    { label: "Dashboard",         href: "/app/dashboard"    },
    { label: "Settings",          href: "/app/settings"     },
  ],
  Company: [
    { label: "About",             href: "/about"            },
    { label: "FAQ",               href: "/faq"              },
    { label: "Contact",           href: "/contact"          },
    { label: "Ethics & Data",     href: "/ethics"           },
  ],
  Legal: [
    { label: "Privacy",           href: "/privacy"          },
    { label: "Terms",             href: "/terms"            },
    { label: "GitHub",            href: "https://github.com/joaqinaldeaa/picksel-ai-photo-culling" },
  ],
};

export default function SiteFooter() {
  return (
    <footer className="bg-[var(--charcoal)] mt-24 relative overflow-hidden">
      {/* Halftone background texture */}
      <div
        className="absolute inset-0 halftone"
        style={{ color: "var(--brass)", backgroundSize: "16px 16px", opacity: 0.05 }}
      />

      {/* Top brass border */}
      <div className="h-1 bg-gradient-to-r from-[var(--brass-deep)] via-[var(--brass)] to-[var(--brass-deep)]" />

      <div className="max-w-7xl mx-auto px-5 py-16 relative z-10">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-10">

          {/* ── Brand ── */}
          <div className="col-span-2 md:col-span-1">
            {/* Aperture logotype */}
            <div className="flex items-center gap-2.5 mb-5">
              <svg width="22" height="22" viewBox="0 0 26 26" fill="none">
                <circle cx="13" cy="13" r="11.5" stroke="var(--brass)" strokeWidth="1.5"/>
                <circle cx="13" cy="13" r="7"    stroke="var(--brass)" strokeWidth="1" opacity="0.5"/>
                <circle cx="13" cy="13" r="3"    fill="var(--brass)"/>
                {[0,60,120,180,240,300].map((a) => (
                  <line key={a} x1="13" y1="6" x2="13" y2="13" stroke="var(--brass)" strokeWidth="1" opacity="0.4" transform={`rotate(${a} 13 13)`} />
                ))}
              </svg>
              <span className="font-display text-xs uppercase tracking-widest text-white">Picksel</span>
            </div>

            <p className="text-xs leading-relaxed text-white/50 max-w-[200px]">
              AI-assisted photo culling laboratory. Runs locally — your photos never leave your machine.
            </p>

            <div className="mt-5 panel-plate inline-block px-2 py-1 text-[10px] leading-relaxed">
              KonIQ-10k · Acc 96.98%<br/>
              Macro-F1 89.60%
            </div>

            {/* Status lights */}
            <div className="mt-5 flex items-center gap-2">
              <span className="indicator" data-on="teal" />
              <span className="crt-amber text-[10px]">SYS ONLINE</span>
            </div>
          </div>

          {/* ── Link columns ── */}
          {Object.entries(links).map(([col, items]) => (
            <div key={col}>
              <p className="stencil text-white/30 mb-4 text-[10px]">{col}</p>
              <ul className="space-y-2.5">
                {items.map((it) => (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      target={it.href.startsWith("http") ? "_blank" : undefined}
                      rel={it.href.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="text-xs text-white/50 hover:text-[var(--brass)] transition-colors font-mono link-underline"
                    >
                      {it.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom rule */}
        <div className="mt-14 h-px bg-gradient-to-r from-transparent via-[var(--brass-deep)]/40 to-transparent" />

        <p className="mt-6 font-mono text-[10px] text-white/25 text-center uppercase tracking-widest">
          © {new Date().getFullYear()} Picksel — Open-source photo culling software.
          Model trained on KonIQ-10k under IQA research license.
        </p>
      </div>
    </footer>
  );
}
