import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "Cambria", "serif"],
        mono: ["var(--font-mono)", "Consolas", "ui-monospace", "monospace"],
      },
      colors: {
        // ── Paper (Warm Daylight) theme ─────────────────────────────────
        paper: {
          50:      "#FFFFFF",
          100:     "#F4F1EA",   // canvas / bg
          200:     "#E8E3D8",   // card surface
          300:     "#DDD8CE",   // subtle border
          // Semantic aliases used throughout components
          canvas:  "#F4F1EA",
          card:    "#EDEAE1",
          border:  "#D8D3C8",
          ink:     "#161513",
          muted:   "#7A7368",
        },
        // ── Darkroom (Graphite) theme ──────────────────────────────────
        darkroom: {
          950:     "#11100F",
          900:     "#141312",
          850:     "#181715",
          800:     "#1B1A18",
          750:     "#22201D",
          700:     "#292724",
          600:     "#3A3631",
          // Semantic aliases used throughout components
          canvas:  "#141312",
          surface: "#1B1A18",
          elevated:"#242220",
          border:  "#2E2B27",
          ink:     "#F0EDE6",
          muted:   "#7A7368",
        },
        // ── Accent palette ────────────────────────────────────────────
        vermilion: {
          500: "#E05A34",
          600: "#D94B26",
          700: "#BF3D1B",
        },
        sage: {
          400: "#6CC39B",
          500: "#3DAD7A",
          600: "#1D7A56",
        },
        amber: {
          500: "#C88A2E",
          600: "#A6711E",
        },
      },
    },
  },
  plugins: [],
};

export default config;
