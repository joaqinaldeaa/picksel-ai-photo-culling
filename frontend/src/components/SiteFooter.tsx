import Link from "next/link";
import PickselLogo from "@/components/PickselLogo";

const links = {
  Product: [
    { label: "Overview",         href: "/product"          },
    { label: "Features",         href: "/features"         },
    { label: "How It Works",     href: "/how-it-works"     },
    { label: "For Photographers",href: "/for-photographers"},
  ],
  Workspace: [
    { label: "Start Culling",    href: "/app"             },
    { label: "Dashboard",        href: "/app/dashboard"   },
    { label: "Settings",         href: "/app/settings"    },
  ],
  Company: [
    { label: "About",            href: "/about"           },
    { label: "FAQ",              href: "/faq"             },
    { label: "Contact",          href: "/contact"         },
    { label: "Ethics & Data",    href: "/ethics"          },
  ],
  Legal: [
    { label: "Privacy",          href: "/privacy"         },
    { label: "Terms",            href: "/terms"           },
    { label: "GitHub",           href: "https://github.com/joaqinaldeaa/picksel-ai-photo-culling" },
  ],
};

export default function SiteFooter() {
  return (
    <footer className="bg-[var(--charcoal)] text-[var(--border-warm)] mt-24">
      <div className="max-w-7xl mx-auto px-5 py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-10">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <PickselLogo theme="dark" size={28} showWordmark={false} />
              <span className="text-sm font-semibold text-white">Picksel</span>
            </div>
            <p className="text-xs leading-relaxed opacity-70 max-w-[200px]">
              AI-assisted photo culling. Runs locally on your machine — your photos never leave your computer.
            </p>
            <p className="mt-4 text-xs opacity-50 font-mono">
              EnsembleMultiLabel · KonIQ-10k<br />
              Acc 96.98% · Macro-F1 89.60%
            </p>
          </div>

          {/* Links */}
          {Object.entries(links).map(([col, items]) => (
            <div key={col}>
              <p className="text-xs font-semibold uppercase tracking-widest opacity-50 mb-3">
                {col}
              </p>
              <ul className="space-y-2">
                {items.map((it) => (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      target={it.href.startsWith("http") ? "_blank" : undefined}
                      rel={it.href.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="text-sm opacity-70 hover:opacity-100 transition-opacity link-underline"
                    >
                      {it.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="divider mt-14 opacity-20" />

        <p className="mt-6 text-xs opacity-40 text-center">
          © {new Date().getFullYear()} Picksel. Open-source photo culling software.
          Model trained on KonIQ-10k (10,073 images) under IQA research license.
        </p>
      </div>
    </footer>
  );
}
