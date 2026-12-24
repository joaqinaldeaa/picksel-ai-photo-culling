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
        sans:    ["var(--font-sans)",    "Space Grotesk", "Inter", "-apple-system", "sans-serif"],
        serif:   ["var(--font-serif)",   "Georgia", "Cambria", "serif"],
        display: ["var(--font-display)", "Bungee", "var(--font-serif)", "Georgia", "serif"],
        mono:    ["var(--font-mono)",    "JetBrains Mono", "Consolas", "ui-monospace", "monospace"],
      },
      colors: {
        // ── Atomic Age palette ────────────────────────────────────────────
        atomic: {
          ivory:      "#F2EBDD",
          cream:      "#E6D8BD",
          paper:      "#FBF7EB",
          olive:      "#68734D",
          moss:       "#87916B",
          teal:       "#4D817E",
          "teal-deep":"#37615E",
          rust:       "#B9633C",
          "rust-deep":"#9B4E2C",
          walnut:     "#49382C",
          charcoal:   "#272923",
          brass:      "#B49A62",
          "brass-lt": "#CDB683",
          "brass-dk": "#8C7544",
        },
        // ── Lab darkroom (workspace) ────────────────────────────────────
        darkroom: {
          950:      "#11100F",
          900:      "#1F211C",
          850:      "#252720",
          800:      "#2A2D25",
          750:      "#303328",
          700:      "#3A3D30",
          600:      "#4A4D3D",
          canvas:   "#1F211C",
          surface:  "#252720",
          elevated: "#2A2D25",
          border:   "#3A3D30",
          ink:      "#EFE8D8",
          muted:    "#7A7868",
        },
        // ── Paper (legacy, kept for backward compat) ──────────────────────
        paper: {
          50:      "#FFFFFF",
          100:     "#F2EBDD",
          200:     "#E6D8BD",
          300:     "#CFC0A0",
          canvas:  "#F2EBDD",
          card:    "#EFE6D0",
          border:  "#CFC0A0",
          ink:     "#272923",
          muted:   "#5F5B4C",
        },
        // ── Accent palette ────────────────────────────────────────────────
        vermilion: {
          500: "#B9633C",
          600: "#9B4E2C",
          700: "#7E3F24",
        },
        sage: {
          400: "#87916B",
          500: "#68734D",
          600: "#4D5737",
        },
        amber: {
          500: "#B49A62",
          600: "#8C7544",
        },
        // ── Atomic teal for glows ────────────────────────────────────────
        "crt-green": {
          DEFAULT: "#7FD6A3",
          dim:     "#3A8A5E",
        },
        "crt-amber": {
          DEFAULT: "#E5B95E",
          dim:     "#8A6E30",
        },
        vintage: {
          sage:       "#87916B",
          terracotta: "#B9633C",
          mustard:    "#B49A62",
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
