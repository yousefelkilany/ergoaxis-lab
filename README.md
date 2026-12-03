<div align="center">

<img src="docs/hero-schematic.svg" alt="ErgoAxis Lab biomechanical calibration schematic" width="100%" />

<br />

[![React 19](https://img.shields.io/badge/React-19-131B33?style=flat-square&logo=react&logoColor=38BDF8)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-131B33?style=flat-square&logo=typescript&logoColor=38BDF8)](https://www.typescriptlang.org/)
[![Vite 8](https://img.shields.io/badge/Vite-8-131B33?style=flat-square&logo=vite&logoColor=39FF88)](https://vite.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-131B33?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![Client-Side Only](https://img.shields.io/badge/Storage-LocalStorage_%2B_CSV%2FZIP-131B33?style=flat-square)](#data-portability--analytics)
[![License: MIT](https://img.shields.io/badge/License-MIT-131B33?style=flat-square)](LICENSE)

</div>

**ErgoAxis Lab** is a biomechanical pointer calibration and ergonomic precision trainer built with React, TypeScript, Tailwind CSS, and a high-DPI 2D HTML5 Canvas engine.

Originally designed to help vertical-mouse users eliminate sideways click drift and build smooth forearm sweeps, it now supports **four isolated pointer hardware profiles** (`Vertical Mouse`, `Standard Mouse`, `Gyro Controller`, and `Trackball / Touch`), **eight specialized drills**, and an **adaptive difficulty engine** that keeps scaling continuously past Tier 10. Everything runs 100% client-side in your browser—no backend, accounts, or API keys required.

---

## Visual Tour & Core Features

### 1. Eight Biomechanical Drills

<p align="center">
  <img src="docs/drills-matrix.svg" alt="Eight biomechanical training drills geometry matrix" width="100%" />
</p>

| # | Drill Module | Biomechanical Focus | Primary Metric | Focus Search Keywords | Default |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **01** | **Path Following & Arc Control** | Smooth forearm sweep & Bezier arc control | `Corridor Adherence` | `precision`, `stability`, `tracking`, `sweep`, `arc` | `35s` |
| **02** | **Moving Target Pursuit** | Continuous low-friction cursor glide | `Time-on-Target` | `speed`, `tracking`, `glide`, `continuous`, `pursuit` | `35s` |
| **03** | **Speed-Precision Dexterity** | Fitts's Law alternating micro-aim bursts | `Throughput (bits/s)` | `speed`, `precision`, `aim`, `flick`, `fitts`, `burst` | `35s` |
| **04** | **Rapid Double-Tap Cadence** | Zero-drift dual-actuation lock | `Dual-Tap Lock` | `speed`, `stability`, `cadence`, `double`, `tap` | `30s` |
| **05** | **Click Stability (Anti-Drift)** | Actuation counter-brace (`Δx` slip suppression) | `Mean Click Drift` | `stability`, `precision`, `anti-drift`, `click`, `brace` | `30s` |
| **06** | **Fine UI Slotting & Micro-Nudge** | Stiction breakaway & crisp release lock | `Slot Alignment` | `precision`, `micro`, `nudge`, `slot`, `stiction` | `35s` |
| **07** | **Drag-and-Drop & Lasso Control** | Sustained hold & closed-loop tracing | `Lock & Loop Accuracy` | `stability`, `drag`, `lasso`, `hold`, `loop`, `trace` | `40s` |
| **08** | **Scroll-Wheel & Thumb Cadence** | Vernier wheel indexing & side-button confirm | `Band Stop Precision` | `precision`, `speed`, `scroll`, `wheel`, `thumb` | `35s` |

> **Searchable Autocomplete Filter**: Both the Overview and Drill Studio include an interactive dropdown search bar—type focus keywords like `precision`, `speed`, `stability`, or `stiction` to get matching focus terms and drills with keyboard navigation (`↑` `↓` `Enter` `Esc`).

---

### 2. Smart 5-Stage Daily Circuit & Post-Tier-10 Adaptive Engine

Instead of running a static list, **Start Daily Circuit** dynamically selects **5 modules** from the active device profile's supported drills—prioritizing your **lowest-mastery skills** first (and least-recently trained drills as a tiebreaker).

```mermaid
flowchart LR
    A[Active Input Profile] --> B{Smart Selector<br/>Lowest Mastery % First}
    B --> C[5-Stage Daily Circuit]
    C --> D[Run Drill on<br/>HTML5 Canvas]
    D --> E{Adaptive Check}
    E -->|Tier 1 to 9<br/>High Accuracy & Low Drift| F[Tier +1]
    E -->|Tier 10 Mastered<br/>Strong Performance| G[Auto-Scale<br/>Tempo & Tightness<br/>0.5x to 2.0x]
    E -->|Below Threshold| H[Step Down Tightness /<br/>Tempo / Tier]
    F --> I[Update Effective Tier<br/>up to 20.0 / 100%]
    G --> I
    H --> I
```

- **Phase 1 — Tiers `1–10`**: Calibrates corridor width, target size, drift tolerance, and movement cadence per trial.
- **Phase 2 — Continuous Post-Tier-10 Scaling**: Once you reach **Tier 10**, adaptive mode automatically scales **Tempo (`0.5x – 2.0x`)** and **Tightness (`0.5x – 2.0x`)** in `0.1x` increments—unlocking an **Effective Tier up to `20.0` (`100%` Skill Mastery)**.
- **Session End Breakdown**: Post-drill cards highlight **Tier**, **Tempo**, and **Tightness** deltas clearly alongside accuracy, drift (`px`), throughput (`bits/s`), and Personal Best indicators.
- **Interactive SVG Visual Guides**: Every drill includes a built-in schematic guide directly inside the canvas idle overlay and Studio header so you know exact win/fail mechanics before clicking Start.

---

### 3. Isolated Input Profiles, Themes & Responsive Workspace

<p align="center">
  <img src="docs/themes-and-profiles.svg" alt="Four isolated input profiles and six multi-theme color palettes" width="100%" />
</p>

- **4 Isolated Hardware Profiles**: Switch between `Vertical Mouse`, `Standard Mouse`, `Gyro Controller`, and `Trackball / Touch` in one click. Each profile maintains separate adaptive tiers, streaks, calibration polygons, session history, and hardware-scoped drill availability (e.g., `Scroll & Thumb` is scoped to mouse profiles).
- **Biomechanics & Live Click-Drift Diagnostic Pad**:
  - Explains **device-specific biomechanics** (`actuation counter-brace`, `stiction breakaway`, `input profile optimization`) through hover/tap info tooltips.
  - Includes a live interactive **Click-Drift Diagnostic Sandbox** that amplifies and plots pointer-down-to-pointer-up slip vectors (`Δx` lateral bias + total drift) in real time.
- **Zero-Scroll Desktop Console & Small-Screen Adaptive UX**:
  - **Desktop (`>= 1024px`)**: Asymmetric split console (`ControlRail` + full-height `DrillCanvas`) engineered to fit cleanly in one viewport without page scrolling.
  - **Phones & Small Tablets (`< 1024px`)**: Switches to a compact quick-action workspace bar with a collapsible `Drills` drawer (auto-collapsing on countdown/run), responsive SVG viewBoxes, viewport-safe bottom tooltips, and a fixed mobile bottom tab bar that hides during active drills.
- **Pre-Paint Theme Engine**: Supports `Light`, `Dark`, and `System` modes with **5 dark palettes** (`Charcoal`, `Slate Electric`, `Muted Pastel`, `Warm Earth`, `Jewel Tones`) hydrated before first paint to prevent light/dark flicker.
- **Navbar GitHub Repo & Live Stars Badge**: Links directly to your repository (`VITE_GITHUB_REPO` or auto-detected on GitHub Pages) and caches live `stargazers_count` from the GitHub REST API.

---

### 4. Data Portability & Analytics

The **Progress Log** view features a **selectable 3–8 axis Calibration Radar** (dynamically morphing between a **Triangle, Square, Pentagon, Hexagon, Heptagon, or Octagon**), accuracy trend curve, Personal Bests grid, and safe local data management:

```mermaid
flowchart TD
    LS[(Browser localStorage<br/>ergoaxis_lab_v1)] -->|Single Profile| CSV[Export Profile .CSV]
    LS -->|All 4 Profiles| ZIP[Export All Profiles .ZIP<br/>4 Separate CSVs]
    IMP[Upload .CSV or .JSON] --> VAL{Schema & Row<br/>Validator}
    VAL -->|Invalid| ERR[Show Explicit Row/Field Error]
    VAL -->|Valid| BKP[Pre-Apply Backup Modal:<br/>Download Current Profile .CSV First?]
    BKP -->|Backup + Apply / Apply| LS
```

---

## Local Development & Deployment

### Prerequisites

- **Node.js** `20+` (CI uses Node `24`) and `npm`

### Run Locally

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Start the development server at http://localhost:3000
npm run dev

# 3. Typecheck the project
npm run lint

# 4. Build production bundle into ./dist
npm run build

# 5. Preview the production bundle locally
npm run preview
```

> **Note:** Always use `npm run preview` (or a static HTTP server) instead of opening `dist/index.html` over `file://`, as ES modules require HTTP(S).

### Environment Variables

No API keys are required. Optional build-time variables in `.env.example`:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `VITE_BASE_PATH` | `/` | Public base path for subpath hosting (set automatically in GitHub Actions). |
| `VITE_GITHUB_REPO` | Auto / fallback | `owner/repo` slug for the navbar GitHub link & live stars badge (set automatically from `${{ github.repository }}` in GitHub Actions and auto-detected on `*.github.io`). |

### Automated GitHub Pages Deployment

The included workflow at `.github/workflows/deploy.yml` automatically typechecks (`npm run lint`), injects `VITE_BASE_PATH` and `VITE_GITHUB_REPO`, builds `./dist`, and deploys to GitHub Pages on every push to `main` or `master`.

1. Push the repository to GitHub (`main` or `master`).
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

---

## Architecture & Project Structure

```text
├── .github/workflows/deploy.yml   # Automated lint, build & GitHub Pages deployment
├── docs/                          # Lightweight vector SVG diagrams for documentation
│   ├── hero-schematic.svg
│   ├── drills-matrix.svg
│   └── themes-and-profiles.svg
├── public/favicon.svg             # App icon
├── src/
│   ├── assets/images/             # Vertical mouse ergonomic posture reference
│   ├── components/
│   │   ├── BiomechanicsView.tsx   # Posture guide, device tooltips & live click-drift pad
│   │   ├── ControlRail.tsx        # Searchable drill selector, Tier 1–10, Tempo & Tightness
│   │   ├── DailyOverviewView.tsx  # Landing KPIs, selectable radar & curriculum cards
│   │   ├── DrillCanvas.tsx        # 60fps HTML5 2D Canvas simulation & scoring engine
│   │   ├── DrillIcon.tsx          # Consistent icon mapping across all 8 drills
│   │   ├── DrillSearchDropdown.tsx# Autocomplete filter by drill name or focus keyword
│   │   ├── DrillVisualGuide.tsx   # Interactive SVG schematics per drill
│   │   ├── InfoTooltip.tsx        # Hover/focus/tap biomechanics & parameter tooltips
│   │   ├── ProgressView.tsx       # Radar, accuracy trend, log table, CSV/ZIP export & import
│   │   ├── RadarChart.tsx         # Responsive 3–8 axis SVG polygon calibration radar
│   │   ├── SessionSummaryPanel.tsx# Post-drill telemetry & adaptive delta readout
│   │   ├── ThemeBar.tsx           # Compact theme & 5-palette dark mode selector
│   │   └── TopBar.tsx             # 3-zone header with GitHub stars badge & mobile tab bar
│   ├── types/ergo.ts              # Shared TypeScript interfaces & drill/profile types
│   ├── utils/
│   │   ├── drillMath.ts           # Bezier splines, Fitts throughput & lasso geometry
│   │   ├── github.ts              # Repo resolver & cached GitHub star count fetcher
│   │   ├── storage.ts             # Drill catalog, smart circuit, CSV/JSON validation & ZIP
│   │   └── theme.ts               # Light + 5 dark palettes & CSS variable hydration
│   ├── App.tsx                    # Top-level state, profile switching & responsive shell
│   ├── index.css                  # Tailwind v4 configuration & semantic CSS variables
│   └── main.tsx                   # React entry point
├── .env.example
├── index.html                     # Metadata & pre-paint theme hydration script
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## License

Released under the [MIT License](LICENSE).
