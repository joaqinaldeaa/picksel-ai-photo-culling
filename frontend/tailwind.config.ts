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
        sans:    ["var(--font-sans)",    "Inter", "-apple-system", "sans-serif"],
        serif:   ["var(--font-serif)",   "Georgia", "Cambria", "serif"],
        display: ["var(--font-display)", "var(--font-serif)", "Georgia", "serif"],
        mono:    ["var(--font-mono)",    "Consolas", "ui-monospace", "monospace"],
      },
      colors: {
        // ── Paper (Warm Daylight) ──────────────────────────────────────────
        paper: {
          50:      "#FFFFFF",
          100:     "#F5F1E9",
          200:     "#EDE7DA",
          300:     "#E4DED2",
          canvas:  "#F5F1E9",
          card:    "#EDEAE1",
          border:  "#E4DED2",
          ink:     "#292720",
          muted:   "#777267",
        },
        // ── Darkroom (Graphite) ────────────────────────────────────────────
        darkroom: {
          950:     "#11100F",
          900:     "#141312",
          850:     "#181715",
          800:     "#1B1A18",
          750:     "#22201D",
          700:     "#292724",
          600:     "#3A3631",
          canvas:  "#141312",
          surface: "#1B1A18",
          elevated:"#242220",
          border:  "#2E2B27",
          ink:     "#F0EDE6",
          muted:   "#7A7368",
        },
        // ── Accent palette ─────────────────────────────────────────────────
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
        // ── Vintage editorial palette ──────────────────────────────────────
        vintage: {
          sage:       "#74785D",
          terracotta: "#B66F53",
          mustard:    "#C4A267",
        },
      },
      screens: {
        "3xl": "1920px",
      },
    },
  },
  plugins: [],
};

export default config;
