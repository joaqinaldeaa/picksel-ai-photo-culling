# Picksel — UI/UX Design Process

**Live Application:** https://picksel-tau.vercel.app/

---

## 1. Project Overview

Picksel is a 100% local, professional-grade AI-assisted photo culling web application for photographers. It runs entirely in the browser — no cloud upload, no accounts. The user interface must balance a professional culling workflow (speed, keyboard control, burst management) with a distinctive visual identity that communicates precision, craft, and trust.

**Primary users:** Professional and semi-professional photographers who regularly shoot high-volume sessions (weddings, portraits, sports, events) and need to reduce hundreds or thousands of frames to a final selectable set quickly.

**Primary goal of the UI:** Eliminate friction between upload → AI analysis → review → export while keeping the photographer in control of every decision.

---

## 2. User Problems

| Problem | Picksel's Solution |
|---|---|
| Culling 800+ frames manually is 3–5 hours of work | AI pre-classifies all photos in seconds |
| Cloud-based tools require uploading RAW files (slow, privacy concern) | Fully local: no server, no upload |
| RAW files from SD cards are large and slow to copy | Zero-Copy folder access via `showDirectoryPicker` (Chrome/Edge) |
| Hard to spot blur at small thumbnail size | Laplacian sharpness score per photo + 1:1 Loupe with Key-Face zoom |
| Burst shooting creates 10–20 near-identical frames | dHash + EXIF time proximity burst grouping, auto-picks sharpest open-eyed frame |
| AI tools give opaque verdicts with no explanation | Every flag includes a measured reason (score + threshold) |
| Closed eyes are easy to miss at culling speed | MediaPipe Face Landmarker 478-landmark blink detection |
| Lightroom/Capture One workflows need XMP metadata | XMP sidecar export + ZIP export + CSV report |

---

## 3. User Journey

```
Homepage (/)
  │  "Start Culling" or "Explore the Lab"
  ▼
Upload / Ingest Workspace (/workspace — Upload tab)
  │  Configure: Shoot Preset (Wedding/Portrait/Event/Sports/Architecture)
  │  Configure: Culling Mode (AI Automated / AI Assisted)
  │  Configure: Strictness (Lenient / Balanced / Strict)
  │  Drag-and-drop RAW/JPG folder OR Zero-Copy folder picker
  │  "Start Culling AI" → session created
  ▼
AI Analysis Progress (/workspace — Progress tab)
  │  Live stats: Sharp / Blur / Overexposed / Underexposed / Off-center
  │  Log stream with per-photo scores
  │  Option: "Review Now" (early access) or wait
  ▼
Contact Sheet Review (/workspace — Review tab)
  │  Grid view: all photos with verdict badge + frame number
  │  Left sidebar: filter by label, burst groups, keyboard shortcuts
  │  Loupe: click any photo to expand with full score breakdown
  │  Keyboard: K=Keep, R=Reject, N=Survey mode, F=Face zoom, 1–5=Stars, Ctrl+Z=Undo
  │  Burst mode: compare duplicates side-by-side, swap AI pick
  ▼
Final Selection (/workspace — Export tab)
  │  Summary: kept photos, rejected count, session stats
  │  Export: ZIP of kept photos / CSV report / Adobe XMP sidecar files
  ▼
Session Saved (IndexedDB — persists across browser restarts)
```

> Stages marked with the dual-engine indicator (Browser ML / FastAPI ML) can be toggled from the Settings drawer at any point. The browser engine uses exported Logistic Regression JSON weights. The FastAPI engine uses the full 4-model ensemble (`EnsembleMultiLabel` soft-voting) and runs on the user's machine.

---

## 4. Information Architecture

```
picksel-tau.vercel.app/
├── /                   Marketing homepage: hero + 3D mascot, demo contact sheet,
│                       stats ticker, how-it-works steps, features, CTA
├── /workspace          Culling studio (all 4 tabs: Upload, Progress, Review, Export)
├── /about              Product overview: mission, AI methodology, team
├── /ethics             Dataset provenance (KonIQ-10k), AI ethics, label derivation
├── /features           Full capabilities list
└── /how-it-works       Workflow walkthrough page
```

The studio at `/workspace` is a single-page app with 4 internal tab states: `upload → progress → review → export`. Sessions are stored in `IndexedDB` and resume automatically on next visit.

---

## 5. Low-Fidelity Design

Lo-Fi wireframes were created as reconstructed design documentation based on the implemented application. They show actual screen structure and component placement without the final visual identity.

### 5.1 Homepage

![Lo-Fi: Homepage](lofi/lofi-01-homepage.png)

**Layout decisions:**
- Two-column grid: editorial text left, 3D mascot + contact sheet demo right
- Stats ticker strip in charcoal spans full width below hero (social proof)
- 4-column "How it works" grid with Roman numerals (I–IV) — genuine sequence, not decorative
- Features in 3-column grid, CTA section in walnut-brown full-width band

### 5.2 Upload / Ingest Workspace

![Lo-Fi: Upload Workspace](lofi/lofi-02-upload-workspace.png)

**Layout decisions:**
- Two-column split: Pre-Cull Setup panel left, Dropzone right
- Pre-Cull Setup exposes all configuration upfront so the user understands what they're committing to before uploading
- Dropzone uses dashed border and floating upload icon to signal interactivity
- Recent sessions shown below the fold — available but not competing with the primary action

### 5.3 AI Analysis Progress

![Lo-Fi: AI Analysis Progress](lofi/lofi-03-ai-analysis-progress.png)

**Layout decisions:**
- Dark "darkroom" theme activates as soon as the user enters analysis mode
- Live stats cards show real-time counts per label — gives confidence the AI is working
- Log stream below the stats shows individual photo verdicts as they come in
- Two CTAs: "Review Now" (early access) and "Wait" — respects both impatient and methodical users

### 5.4 Photo Review / Keep-Reject

![Lo-Fi: Photo Review](lofi/lofi-04-photo-review.png)

**Layout decisions:**
- Persistent left sidebar for filters and keyboard shortcut reference
- Contact sheet grid is the dominant element — full scan-line dark background
- Selected photo expands in a Loupe panel at the bottom with full score breakdown
- Keep (K) and Reject (R) buttons in high contrast (green/red tinted backgrounds) in Loupe

---

## 6. High-Fidelity Design

Hi-Fi mockups implement the final **Retro-Futuristic Atomic Age** design language.

### Design System

**Color palette:**

| Token | Hex | Usage |
|---|---|---|
| `--ivory` | `#F5F0E8` | Page background (light mode) |
| `--ivory-deep` | `#EDE8DC` | Panel backgrounds, input fields |
| `--charcoal` | `#1E1C18` | Primary text, dark elements |
| `--rust` | `#B9633C` | Primary CTAs, active states |
| `--brass` | `#C8A84A` | Accents, metric values, logo (dark mode) |
| `--brass-deep` | `#8C7542` | Subdued brass, borders (dark mode) |
| `--teal` | `#4D917E` | Status indicators (online/active), "good" verdict |
| `--walnut` | `#6B4E35` | Warm brown panels, secondary CTAs |
| `--walnut-bg` | `#4A3425` | Full-width CTA section background |
| Darkroom bg | `#141412` | Contact sheet and progress screens |

**Typography:**
- **Bungee** (Google Fonts) — Display headings, logo, panel stencil labels. Bold, blocky, mechanical.
- **JetBrains Mono** — Metric values, code labels, scores, shortcuts, log stream. Technical readability.
- **Space Grotesk** — Body copy, descriptions, navigation. Geometric sans with personality.

**Key design elements:**
- Paper grain texture overlay on light screens (CSS `noise` background pattern)
- Halftone dot pattern at low opacity on ivory backgrounds
- Beveled borders (inset 0 1px 0 `--bevel-light`) simulate pressed metal panels
- Corner bracket marks (SVG/CSS) in hero and CTA sections — Atomic Age technical drawing aesthetic
- Scan-line CRT overlay on darkroom screens (`darkroom-crt` CSS class)
- Status indicator dots (`<span class="indicator" data-on="teal"/>`) — analog instrument readout
- Film frame borders on photo containers

### 6.1 Homepage (Hi-Fi)

![Hi-Fi: Homepage](hifi/hifi-01-homepage.png)

The homepage opens with the PICKSEL PHOTOGRAPHY LAB designation and teal status indicator. The headline uses Bungee at 7xl — the display type carries the entire visual weight. The 3D rotating camera mascot (PickselBot, Three.js r128) anchors the right column. Demo contact sheet shows 12 real sample photos with verdict badges.

### 6.2 Upload Workspace (Hi-Fi)

![Hi-Fi: Upload Workspace](hifi/hifi-02-upload-workspace.png)

Warm ivory light theme. The Pre-Cull Setup panel uses mechanical panel styling: beveled borders, gradient top-bar, stencil type labels. Shoot preset buttons use rust orange for the active state. The dropzone has a floating upload icon with a subtle `float` animation (CSS keyframes 3.5s). Scan-line animation appears on the dropzone during drag.

### 6.3 AI Analysis Progress (Hi-Fi)

![Hi-Fi: AI Analysis Progress](hifi/hifi-03-ai-analysis-progress.png)

Darkroom mode: `#141412` background, `darkroom-crt` scan-line overlay. All text in brass/amber tones. Progress bar uses `#6A5A30` amber fill on dark track. Live stat cards styled as dark instrument panels. Log stream shows individual verdicts with color-coded status (teal=keep, rust=blur/overexposed, brass=warning).

### 6.4 Photo Review (Hi-Fi)

![Hi-Fi: Photo Review](hifi/hifi-04-photo-review.png)

Full darkroom contact sheet. The left sidebar is `#1A1A17` with label filters as dark instrument rows. Photo thumbnails have verdict badges (position: absolute, bottom-right) with label-specific colors. Selected frame is highlighted with a 2px brass border. The Loupe panel at the bottom shows the full score breakdown in JetBrains Mono. Keep/Reject action buttons use deep green and deep red tinted panels.

---

## 7. Lo-Fi to Hi-Fi Comparison

| Screen | Lo-Fi Structure | Hi-Fi Resolution |
|---|---|---|
| Homepage | Two-col: text left, mascot+sheet right; ticker strip; 4-col steps; 3-col features | Bungee headline dominates left; PickselBot 3D + 4×3 contact sheet right; charcoal ticker with brass stats; walnut CTA band |
| Upload Workspace | Pre-Cull Setup panel (presets + mode + strictness) + Dropzone | Ivory paper background; mechanical beveled panel; rust active preset; floating icon dropzone; grain + halftone texture |
| AI Analysis Progress | Dark screen; progress bar; stats grid; log stream | `#141412` CRT background; brass progress bar; instrument-panel stat cards; amber log stream |
| Photo Review | Left sidebar filters; contact sheet grid; bottom Loupe | Dark sidebar with label rows; full scan-line grid; brass-bordered selection; bottom Loupe with full score + K/R actions |

---

## 8. Interaction and Animation Design

All animations described below are implemented in the production application. The browser engine runs at ~60fps on modern hardware.

**3D Camera Mascot (PickselBot)**
- Rendered with Three.js r128 as a custom camera-shaped geometry
- **Idle state:** Slow rotation on the Y axis, subtle floating oscillation on Y position (sine wave, ~3s cycle)
- **Mouse tracking:** Camera tracks the mouse cursor position on the homepage — rotates toward the pointer within ±25° range
- **Hover response:** On `mouseenter`, rotation speed increases and a subtle glow effect activates
- **Click:** Triggers a "shutter" animation — camera briefly snaps forward and back (spring-like CSS transform), status badge flashes

**Upload dropzone:**
- Upload icon has a `float` CSS keyframe animation (3.5s, ease-in-out) — gentle vertical bob
- On `dragover`: dashed border changes to solid rust orange + scan-line animation appears across the zone (CRT sweep effect)
- On `drop`: immediate transition to progress state

**Contact sheet thumbnails:**
- Entrance: `hero-frame` staggered fade-in, 55ms delay per frame (`animationDelay: 200 + i * 55ms`)
- Hover: subtle 1:1 scale + border highlight
- Click: selection state with brass border ring

**Progress screen:**
- Progress bar fills with a CSS transition (smooth, not stepped)
- Stat counters increment in real-time as photos are processed
- Log stream auto-scrolls to latest entry

**Dark mode (darkroom-crt class):**
- CSS `darkroom-crt` applies a subtle repeating horizontal gradient to simulate CRT scanlines
- All `pulse-light` indicators (teal dots) animate with a subtle glow pulse (2.4s cycle)
- Background is flat `#11100F` with no grain (the CRT scanline replaces the paper texture)

**Responsive motion:**
- Respects `prefers-reduced-motion: reduce` — animations and 3D rotation are disabled when this media query is active

---

## 9. Final Design Evaluation

**Speed:** The Pre-Cull Setup panel lets the photographer configure their session before uploading, eliminating a separate "settings" step. Zero-Copy folder access means large RAW sessions start analyzing immediately without copying gigabytes to browser storage. The contact sheet shows all photos at once — no pagination — with keyboard navigation at full speed.

**Trust:** Every AI flag includes measured scores and thresholds. The darkroom CRT aesthetic visually communicates that this is a precision instrument, not a consumer app. The local-only badge and privacy panel on the homepage address the primary photographer concern (photo security) directly and without hedging.

**Control:** The photographer always has the final say. AI Automated mode pre-marks photos but every verdict can be individually overridden. AI Assisted mode never marks anything — the AI only provides labels and scores. Ctrl+Z undo, bulk actions, star ratings, and color labels give full professional control.

**Academic context:** This project was built as a PKM (Program Kreativitas Mahasiswa) submission. The design process documented here — from user problem identification through wireframing to high-fidelity implementation — follows the full UX design lifecycle appropriate for an academic submission, while implementing a fully functional production application rather than a mockup.

---

*Reconstructed design documentation — Picksel v2 (Dec 2024/2025). Lo-Fi wireframes reconstructed from the implemented application; Hi-Fi mockups rendered from the actual production design system.*
