"use client";

interface PickselLogoProps {
  theme?: "light" | "dark";
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * Picksel "Optical Aperture-Pixel" bespoke brand mark.
 * Open viewfinder corner brackets framing a 2x2 pixel matrix with an elevated
 * Optical Vermilion picked pixel — encodes Pick + Pixel + Camera without a generic letter.
 * Wordmark uses Bungee (--font-display) to match landing page vintage Fallout aesthetic.
 */
export function PickselLogo({
  theme = "dark",
  size = 28,
  showWordmark = true,
  subtitle,
  className,
}: PickselLogoProps) {
  const ink = theme === "light" ? "#161513" : "#E5B95E";
  const accent = theme === "light" ? "#D94B26" : "#B9633C";
  const wordColor = theme === "light" ? "#161513" : "#E5B95E";
  const subColor = theme === "light" ? "#6E6960" : "rgba(180,154,98,0.6)";

  return (
    <span className={`inline-flex items-center gap-2 select-none ${className ?? ""}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Top-left viewfinder bracket */}
        <path d="M3 12V3H12" stroke={ink} strokeWidth="2.2" strokeLinecap="square" />
        {/* Bottom-right viewfinder bracket */}
        <path d="M29 20V29H20" stroke={ink} strokeWidth="2.2" strokeLinecap="square" />
        {/* 2x2 aperture-pixel matrix */}
        <rect x="7" y="7.5" width="7.2" height="7.2" rx="1.4" fill={ink} fillOpacity="0.28" />
        <rect x="7" y="16.8" width="7.2" height="7.2" rx="1.4" fill={ink} />
        <rect x="16.3" y="16.8" width="7.2" height="7.2" rx="1.4" fill={ink} fillOpacity="0.28" />
        {/* Detached elevated Picked Pixel prism */}
        <rect x="18.2" y="5" width="8.2" height="8.2" rx="1.6" fill={accent} />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            style={{
              fontFamily: "var(--font-display, 'Bungee', Georgia, serif)",
              fontSize: `${Math.round(size * 0.72)}px`,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: wordColor,
              lineHeight: 1,
              textShadow: theme === "dark" ? "0 0 12px rgba(229,185,94,0.25)" : "none",
            }}
          >
            Picksel
          </span>
          {subtitle && (
            <span
              style={{
                marginTop: "2px",
                fontFamily: "var(--font-mono, monospace)",
                fontSize: "8px",
                textTransform: "uppercase",
                letterSpacing: "0.14em",
                color: subColor,
              }}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

export default PickselLogo;
