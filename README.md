# ErgoAxis Lab

A precision vertical-mouse training and ergonomic calibration lab built with React, TypeScript, Tailwind CSS, and an HTML5 Canvas simulation engine.

ErgoAxis Lab helps new and experienced vertical-mouse users eliminate sideways click drift, build forearm-pivot path smoothness, and develop speed-precision dexterity across five structured biomechanical drills. All training state, adaptive tiers, and session logs are stored locally in your browser (`localStorage`)—no backend or API keys required.

## Features

- **Two Training Modes**:
  - **Daily 5-Stage Circuit**: Guided progression across all five motor skills (`Path Control`, `Click Stability`, `Dexterity Burst`, `Drag & Lasso`, `Scroll & Thumb`) at standardized `1.0x` Tempo and Tightness.
  - **Freeplay Drill Studio**: Isolate any drill, set Starting Tier (`1–10`), adjust duration (`20–60s`), toggle Adaptive Auto-Scale, and fine-tune difficulty easier (`< 1.0x`) or harder (`> 1.0x`) via **Tempo** and **Tightness**.
- **Five Biomechanical Drills**:
  1. **Path Following & Arc Control**: Spline tracking with a Start Gate staging zone so tracks never jump mid-cursor.
  2. **Speed-Precision Dexterity**: Fitts's Law target-acquisition bursts with look-ahead target previews and timer rings.
  3. **Click Stability (Anti-Drift)**: Measures exact pointer-down-to-up slip (`Δx` lateral bias and total drift vector) on left and right clicks.
  4. **Drag-and-Drop & Lasso Control**: Alternates between obstacle-lane block docking and closed-loop target lassos around amber hazards.
  5. **Scroll-Wheel & Thumb Cadence**: Precision vernier gauge alignment using wheel-notch normalization and middle/thumb button confirmation.
- **Built-In Visual Guides & Info Tooltips**: Interactive SVG schematics show how each drill works before starting, with inline explainers for Tempo and Tightness.
- **Ergonomics & Click-Drift Diagnostic Pad**: Isometric grip posture breakdown paired with an interactive sandbox pad that plots amplified click-slip vectors in real time.
- **Progress Log & CSV Export**: Five-axis calibration radar, accuracy trend curve, Personal Bests, full drill history (including Starting/Reached Tier, Tempo, and Tightness), and one-click CSV export.
- **Multi-Palette Dark & Light Themes**: Defaults to Dark mode with a **Theme Config** popup supporting `Light`, `Dark`, and `System` modes plus five dark palettes (`Charcoal`, `Slate Electric`, `Muted Pastel`, `Warm Earth`, `Jewel Tones`).

## Tech Stack

- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite 8
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **Simulation**: Custom HTML5 2D Canvas engine (`requestAnimationFrame` + high-DPI scaling)

## Local Development

```bash
# Install dependencies
npm install --legacy-peer-deps

# Start local dev server on http://localhost:3000
npm run dev

# Typecheck
npm run lint

# Build production bundle into ./dist
npm run build

# Preview production bundle locally (required instead of opening dist/index.html directly)
npm run preview
```

> **Note:** Always preview production builds with `npm run preview` (or any static HTTP server) rather than opening `dist/index.html` over `file://`, as ES module scripts require HTTP(S) serving.

## Environment Variables

ErgoAxis Lab runs completely client-side and requires **no API keys**. See `.env.example` for the optional build variable:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_BASE_PATH` | `/` | Public base path for subpath hosting (automatically set during GitHub Pages builds). |

## Deploying to GitHub Pages

This repository includes `.github/workflows/deploy.yml`, which automatically typechecks, builds with the detected GitHub Pages `base_path`, and publishes `./dist` whenever you push to `main` or `master` (or trigger **Run workflow** manually).

To enable live deployments in your GitHub repository:

1. Push this repository to GitHub (`main` or `master` branch).
2. Open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

## Project Structure

```text
├── .github/workflows/deploy.yml   # Automated GitHub Pages build & deploy workflow
├── public/favicon.svg             # App icon
├── src/
│   ├── assets/images/             # Ergonomic grip reference illustration
│   ├── components/
│   │   ├── BiomechanicsView.tsx   # Grip posture guide & live click-drift diagnostic pad
│   │   ├── ControlRail.tsx        # Drill selector, Tier 1–10, Duration, Tempo & Tightness controls
│   │   ├── DailyOverviewView.tsx  # Landing overview, baseline KPIs & curriculum cards
│   │   ├── DrillCanvas.tsx        # 2D Canvas simulation & scoring engine
│   │   ├── DrillVisualGuide.tsx   # Interactive SVG how-to-play schematics
│   │   ├── ProgressView.tsx       # Radar, accuracy trend, personal bests, log table & CSV export
│   │   ├── RadarChart.tsx         # Five-axis Tier 1–10 SVG calibration radar
│   │   ├── SessionSummaryPanel.tsx# Post-drill telemetry & settings readout
│   │   ├── TelemetryStrip.tsx     # Real-time accuracy, drift, speed & throughput HUD
│   │   ├── ThemeBar.tsx           # Compact Theme Config button & popup selector
│   │   └── TopBar.tsx             # 3-zone primary navigation header
│   ├── types/ergo.ts              # Core TypeScript types
│   ├── utils/
│   │   ├── drillMath.ts           # Spline generation, geometry & point-in-polygon helpers
│   │   ├── storage.ts             # Drill catalog, localStorage persistence & CSV export
│   │   └── theme.ts               # Light + 5 dark palettes and CSS variable hydration
│   ├── App.tsx                    # Top-level state, circuit flow & theme orchestration
│   ├── index.css                  # Tailwind v4 setup & semantic CSS variables
│   └── main.tsx                   # React entry point
├── index.html                     # Document metadata & pre-paint theme hydration
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## License

This project is licensed under the [MIT License](LICENSE).
