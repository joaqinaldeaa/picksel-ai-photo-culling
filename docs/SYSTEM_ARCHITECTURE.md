# Picksel — System Architecture

---

## 1. Architecture Overview

Picksel is a **frontend-only production deployment** backed by a local-only Python engine. The Vercel deployment serves a Next.js static site that runs all AI inference in the browser. No photo data is transmitted to any external server.

```mermaid
graph TD
    User["Photographer's Browser"]

    subgraph Vercel["Vercel Production (picksel-tau.vercel.app)"]
        FE["Next.js 14 App Router\n(TypeScript, Tailwind CSS)"]
        BrowserML["Browser CV Engine\n(TypeScript, 24 CV features,\nLogistic Regression JSON weights)"]
        MediaPipe["MediaPipe Face Landmarker\n(WASM/WebGL, in-browser)"]
        IDB["IndexedDB\n(session storage, local browser)"]
    end

    subgraph Local["User's Machine (optional)"]
        FastAPI["FastAPI Backend\nlocalhost:8000\n(Python 3.11, NOT on Vercel)"]
        SQLite["SQLite WAL\n(local session storage)"]
        Ensemble["EnsembleMultiLabel\n(LR + RF + HistGB + SVM\nbest_model.joblib)"]
    end

    GitHub["GitHub\njoaqinaldeaa/picksel-ai-photo-culling"]
    Photos["User's Photos\n(local filesystem — never uploaded)"]

    User --> FE
    FE --> BrowserML
    FE --> MediaPipe
    BrowserML --> IDB
    Photos --> FE

    FE -. "optional:\nfastapi mode" .-> FastAPI
    FastAPI --> Ensemble
    FastAPI --> SQLite

    GitHub -- "auto-deploy on push" --> Vercel
```

**Key architecture constraint:** The FastAPI backend is explicitly **local-only**. It is not deployed to Vercel. The production URL `https://picksel-tau.vercel.app/` serves only the Next.js frontend with the browser-native inference engine. No backend server is involved in production.

---

## 2. Frontend Architecture

**Framework:** Next.js 14 (App Router)
**Language:** TypeScript
**Styling:** Tailwind CSS 3 + CSS custom properties (design tokens)
**Deployment:** Vercel (static export, no server-side rendering needed)

### 2.1 Route Structure

| Route | File | Description |
|---|---|---|
| `/` | `src/app/(marketing)/page.tsx` | Homepage: hero, 3D mascot, demo contact sheet, stats |
| `/workspace` | `src/app/workspace/page.tsx` | Main culling studio (4-tab SPA: upload/progress/review/export) |
| `/app` | `src/app/(app)/app/page.tsx` | Redirect to `/workspace` (legacy route) |
| `/ethics` | `src/app/ethics/page.tsx` | Dataset provenance, AI ethics |
| `/about` | `src/app/about/page.tsx` | Product overview |
| `/features` | `src/app/features/page.tsx` | Full capabilities |
| `/how-it-works` | `src/app/how-it-works/page.tsx` | Workflow walkthrough |

### 2.2 Key Components

```
src/components/
├── PickselBot.tsx          Three.js r128 3D camera mascot
├── PickselLogo.tsx         SVG logo (dual theme: light/dark)
├── UploadView.tsx          Pre-cull config + dropzone + session list
├── AnalysisProgress.tsx    Live analysis stats + log stream
├── ReviewWorkspace.tsx     Contact sheet grid + burst survey + loupe
├── FinalSelectionView.tsx  Export panel (ZIP/CSV/XMP)
└── SettingsDrawer.tsx      Engine mode switcher + threshold controls
```

### 2.3 Browser CV Engine

```
src/lib/engine/
├── scoring.ts              Feature extraction + LR inference (TypeScript)
├── unifiedClient.ts        Unified API: browser vs FastAPI routing
├── idb.ts                  IndexedDB session and decision storage
└── ...

ml/models/
└── browser_model_weights.json   LR weights for in-browser inference
```

### 2.4 Design System

**Fonts:**
- Bungee (Google Fonts) — display headings, logo, stencil labels
- JetBrains Mono — code, metrics, scores, shortcuts
- Space Grotesk — body text, UI labels

**CSS tokens (excerpt):**

```css
--ivory:         #F5F0E8;   /* page background */
--charcoal:      #1E1C18;   /* primary text */
--rust:          #B9633C;   /* primary CTA, active state */
--brass:         #C8A84A;   /* accents, metric values */
--teal:          #4D917E;   /* status indicators, keep verdict */
--walnut:        #6B4E35;   /* panels, secondary actions */
```

**Themes:** Light (ivory paper — homepage, upload) and Dark (darkroom CRT — analysis, review)

---

## 3. Backend Architecture (Local Only)

**Framework:** FastAPI 0.111
**Language:** Python 3.11
**Database:** SQLite (WAL mode)
**Port:** localhost:8000

The FastAPI backend loads the full 4-model ensemble (`best_model.joblib`) on startup. It provides REST endpoints for session creation, photo ingestion, analysis, decision recording, and export.

**This backend is NOT deployed to Vercel.** Users who want ensemble inference must run it locally:

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

The frontend automatically detects whether the FastAPI backend is reachable and shows an engine status indicator.

---

## 4. AI Model Artifacts

| File | Location | Used By | Description |
|---|---|---|---|
| `browser_model_weights.json` | `ml/models/` | Browser engine | LR weights: 5 label classifiers × 24 features |
| `best_model.joblib` | `ml/models/` | FastAPI engine | EnsembleMultiLabel (LR+RF+HistGB+SVM) |
| `logistic_regression.joblib` | `ml/models/` | Standalone reference | LR model only |
| `random_forest.joblib` | `ml/models/` | Standalone reference | RF model |
| `hist_gradient_boosting.joblib` | `ml/models/` | Standalone reference | HistGB model |
| `svm_rbf.joblib` | `ml/models/` | Standalone reference | SVM RBF model |
| `evaluation_report.json` | `ml/models/` | Model metadata API | 2k pilot run metrics (see training report) |
| `training_config.json` | `ml/models/` | Reproducibility | Training hyperparameters |
| `feature_schema.json` | `ml/models/` | Type safety | Feature names, types, ranges |

**`.gitignore` coverage:** `.joblib`, `.pt`, `.pth` files and raw dataset CSVs are excluded from git tracking. Only the JSON weight files required for browser inference are tracked.

---

## 5. Database / Persistence

| Engine | Storage | Scope |
|---|---|---|
| Browser ML | IndexedDB (browser) | Local to the user's browser profile |
| FastAPI ML | SQLite WAL (`backend/picksel.db`) | Local to the user's machine |

Sessions, photo metadata, 24 CV scores, verdicts, star ratings, and color labels are all stored locally. Nothing is transmitted to external services.

---

## 6. Deployment Architecture

```mermaid
graph LR
    Dev["Developer Machine\n(git commit)"]
    GitHub["GitHub main branch\njoaqinaldeaa/picksel-ai-photo-culling"]
    Vercel["Vercel Build\n(Next.js static)"]
    CDN["Vercel Edge CDN\npicksel-tau.vercel.app"]
    Browser["User Browser\n(all inference happens here)"]

    Dev -- "git push" --> GitHub
    GitHub -- "webhook (auto)" --> Vercel
    Vercel -- "build + deploy" --> CDN
    CDN --> Browser
    Browser -- "loads JSON weights\nfrom same CDN" --> Browser
```

**CI/CD:** Every push to `main` automatically triggers a Vercel build via GitHub webhook. No manual deployment step is required.

**Build command:** `next build` (from `frontend/` directory)
**Output:** Static HTML/CSS/JS with no server-side functions

---

## 7. Technology Stack Summary

| Layer | Technology | Version | License |
|---|---|---|---|
| Frontend framework | Next.js (App Router) | 14 | MIT |
| Styling | Tailwind CSS | 3 | MIT |
| Language | TypeScript | 5 | Apache 2.0 |
| 3D engine | Three.js | r128 | MIT |
| Face detection | MediaPipe Face Landmarker | Google AI Edge | Apache 2.0 |
| Font: display | Bungee | — | OFL |
| Font: mono | JetBrains Mono | — | OFL |
| Font: body | Space Grotesk | — | OFL |
| Backend framework | FastAPI | 0.111 | MIT |
| ML runtime | scikit-learn | 1.4 | BSD 3-Clause |
| Database (local) | SQLite WAL | — | Public Domain |
| Deployment | Vercel | — | — |
| Source control | GitHub | — | — |
| Training dataset | KonIQ-10k | — | CC-BY 4.0 |

---

*Deployment URL: https://picksel-tau.vercel.app/ — Repository: https://github.com/joaqinaldeaa/picksel-ai-photo-culling*
