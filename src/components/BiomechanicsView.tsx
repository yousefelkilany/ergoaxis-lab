import React, { useState } from 'react';
import { Crosshair, RotateCcw } from 'lucide-react';
import type { InputProfileId } from '../types/ergo';
import { INPUT_PROFILE_CATALOG } from '../utils/storage';

interface ClickSample {
  id: number;
  downX: number;
  downY: number;
  upX: number;
  upY: number;
  driftPx: number;
  lateralX: number;
  button: number;
}

const PROFILE_GUIDES: Record<
  InputProfileId,
  {
    heading: string;
    points: { title: string; body: string }[];
  }
> = {
  vertical_mouse: {
    heading: 'Why vertical mice feel awkward at first—and how to adapt quickly',
    points: [
      {
        title: '01. Countering Lateral Click Drift',
        body: 'On a standard mouse, clicking pushes downward into the desk. On a vertical mouse, pressing the left button pushes sideways toward your thumb. Rest your thumb lightly against the concave spine as an opposing anchor during clicks.',
      },
      {
        title: '02. Forearm Pivot vs. Wrist Flexion',
        body: 'Horizontal cursor sweeps now come from gentle forearm rotation pivoting near your elbow rather than wrist bending. Keep your wrist straight and let the heel of your palm glide smoothly across the mat.',
      },
      {
        title: '03. Recommended DPI & Sensitivity Baseline',
        body: 'Start between 800 and 1200 DPI with OS pointer acceleration disabled during your first week. Slightly lower sensitivity dampens lateral click jitter while your thumb counter-brace becomes automatic.',
      },
    ],
  },
  standard_mouse: {
    heading: 'Calibrating arm-wrist balance and click isolation on standard mice',
    points: [
      {
        title: '01. Vertical Click Isolation',
        body: 'Even downward clicks can pull a lightweight mouse backward or inward if your grip tightens mid-click. Keep fingertip pressure neutral before pressing and isolate index finger travel.',
      },
      {
        title: '02. Arm Sweep + Fingertip Micro-Correction',
        body: 'Use elbow/forearm glide for wide Fitts jumps and reserve small wrist or fingertip adjustments for fine UI slotting and tracking windows.',
      },
      {
        title: '03. Sensor Consistency & Raw Input',
        body: 'Disable OS pointer acceleration (Enhance Pointer Precision) so distance-to-target muscle memory stays linear across Tempo changes.',
      },
    ],
  },
  gyro_controller: {
    heading: 'Eliminating trigger-dip, tremor, and ratcheting drift with gyro aiming',
    points: [
      {
        title: '01. Trigger-Pull Anti-Dip',
        body: 'Squeezing a shoulder trigger tilts the front of the controller downward, producing vertical cursor dip right on click. Anchor your ring and pinky fingers evenly under the grips before pulling.',
      },
      {
        title: '02. Two-Handed Yaw & Pitch Stabilization',
        body: 'Rest your forearms on your lap or desk to filter low-frequency hand tremor while keeping wrist turns fluid across Moving Target Pursuit and Path arcs.',
      },
      {
        title: '03. Gyro Sensitivity & Tightness Scaling',
        body: 'Dial a comfortable natural-scale ratio (e.g., 2x–4x real-world angle) with minimal smoothing or deadzone so micro-slotting nudges respond immediately without stiction.',
      },
    ],
  },
  trackball_touch: {
    heading: 'Breaking static friction and isolating taps on trackballs & touchpads',
    points: [
      {
        title: '01. Overcoming Static Friction (Stiction)',
        body: 'Trackball bearings and touch surfaces resist tiny sub-millimeter starts, causing overshoot on Fine UI Slotting. Roll with a light, relaxed pad contact rather than pressing hard into the socket.',
      },
      {
        title: '02. Thumb- vs. Finger-Actuated Drift',
        body: 'When clicking buttons with one digit while steering the ball or pad with another, maintain independent finger tension so the cursor holds steady through release.',
      },
      {
        title: '03. Edge Re-Centering Cadence',
        body: 'Anticipate target previews in Dexterity and Path drills so you can re-center your finger or thumb cleanly between sweeps without rushing.',
      },
    ],
  },
};

interface BiomechanicsViewProps {
  activeProfileId?: InputProfileId;
}

export const BiomechanicsView: React.FC<BiomechanicsViewProps> = ({
  activeProfileId = 'vertical_mouse',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [samples, setSamples] = useState<ClickSample[]>([]);
  const [downPos, setDownPos] = useState<{ x: number; y: number; button: number } | null>(
    null
  );
  const profileGuide = PROFILE_GUIDES[activeProfileId] ?? PROFILE_GUIDES.vertical_mouse;
  const profileLabel = INPUT_PROFILE_CATALOG[activeProfileId]?.label ?? 'Pointer';

  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setDownPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      button: e.button,
    });
  };

  const handlePadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!downPos) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const upX = e.clientX - rect.left;
    const upY = e.clientY - rect.top;
    const driftPx = Math.hypot(upX - downPos.x, upY - downPos.y);
    const lateralX = upX - downPos.x;

    setSamples((prev) => [
      {
        id: Date.now(),
        downX: downPos.x,
        downY: downPos.y,
        upX,
        upY,
        driftPx,
        lateralX,
        button: downPos.button,
      },
      ...prev.slice(0, 11),
    ]);
    setDownPos(null);
  };

  const meanDrift =
    samples.length > 0
      ? samples.reduce((sum, s) => sum + s.driftPx, 0) / samples.length
      : 0;
  const meanLateralX =
    samples.length > 0
      ? samples.reduce((sum, s) => sum + s.lateralX, 0) / samples.length
      : 0;

  return (
    <div className="space-y-8">
      <div className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
          <div>
            <span className="text-xs font-mono text-[var(--ea-text-muted)]">
              {profileLabel} · Ergonomic Mechanics &amp; Calibration
            </span>
            <h1 className="text-2xl lg:text-3xl font-bold text-[var(--ea-text)] mt-1 text-balance">
              {profileGuide.heading}
            </h1>
          </div>

          <div className="space-y-4 text-sm text-[var(--ea-text-secondary)] leading-relaxed">
            {profileGuide.points.map((pt) => (
              <div key={pt.title}>
                <h2 className="text-sm font-semibold text-[var(--ea-text)]">
                  {pt.title}
                </h2>
                <p className="mt-1">{pt.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-[var(--ea-border)] bg-[var(--ea-surface-alt)] overflow-hidden flex items-center justify-center min-h-[280px]">
          {!imgFailed ? (
            <img
              src={`${import.meta.env.BASE_URL}src/assets/images/vertical_mouse_ergonomics_1796232959543.jpg`}
              alt="Isometric technical diagram of a hand in a neutral 60-degree handshake grip on an ergonomic vertical mouse showing lateral click stabilization and forearm pivot vectors"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover dark:brightness-90 dark:contrast-95"
            />
          ) : (
            <div className="p-8 text-center space-y-2">
              <Crosshair className="w-8 h-8 text-[var(--ea-accent)] mx-auto" />
              <p className="text-sm font-semibold text-[var(--ea-text)]">
                60° Neutral Handshake Posture
              </p>
              <p className="text-xs text-[var(--ea-text-muted)] max-w-xs">
                Opposing thumb brace neutralizes inward click force while the forearm pivots smoothly.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Live Click-Vector Diagnostic Sandbox */}
      <section className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[var(--ea-text)]">
                Live Click-Drift Diagnostic Pad
              </h2>
              <p className="text-xs text-[var(--ea-text-secondary)] mt-0.5">
                Click normally anywhere inside the grid below (left or right click) to inspect exact sideways cursor slip.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSamples([])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:opacity-90 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <div
            onPointerDown={handlePadDown}
            onPointerUp={handlePadUp}
            onContextMenu={(e) => e.preventDefault()}
            className="relative h-72 rounded-xl border border-[var(--ea-border)] bg-[var(--ea-surface-alt)] cursor-crosshair select-none overflow-hidden"
            style={{
              backgroundImage:
                'linear-gradient(to right, var(--ea-border) 1px, transparent 1px), linear-gradient(to bottom, var(--ea-border) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          >
            {samples.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="text-xs font-mono text-[var(--ea-text-secondary)] bg-[var(--ea-surface)] px-3 py-1.5 rounded border border-[var(--ea-border)]">
                  Click anywhere here to measure lateral push vector
                </span>
              </div>
            )}

            <svg className="w-full h-full pointer-events-none">
              {samples.map((s, idx) => {
                const ampX = s.downX + (s.upX - s.downX) * 5;
                const ampY = s.downY + (s.upY - s.downY) * 5;
                const color =
                  s.driftPx <= 2
                    ? 'var(--ea-ok)'
                    : s.driftPx <= 5
                    ? 'var(--ea-warn)'
                    : 'var(--ea-err)';
                return (
                  <g key={s.id} opacity={idx === 0 ? 1 : 0.45}>
                    <circle cx={s.downX} cy={s.downY} r={4} fill={color} />
                    <line
                      x1={s.downX}
                      y1={s.downY}
                      x2={ampX}
                      y2={ampY}
                      stroke={color}
                      strokeWidth={2}
                    />
                    <circle cx={ampX} cy={ampY} r={2.5} fill={color} />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border)]">
              <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase">
                Mean Total Drift
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
                {meanDrift.toFixed(2)} px
              </span>
            </div>
            <div className="p-4 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border)]">
              <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase">
                Avg Lateral Bias
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
                {meanLateralX >= 0 ? '+' : ''}
                {meanLateralX.toFixed(2)} px
              </span>
            </div>
          </div>

          <div className="border border-[var(--ea-border)] rounded-lg divide-y divide-[var(--ea-border-subtle)] max-h-48 overflow-y-auto">
            {samples.length === 0 ? (
              <div className="p-4 text-xs text-[var(--ea-text-muted)]">
                No diagnostic clicks recorded yet.
              </div>
            ) : (
              samples.map((s) => (
                <div
                  key={s.id}
                  className="px-3.5 py-2 flex items-center justify-between text-xs font-mono tabular-nums"
                >
                  <span className="text-[var(--ea-text-secondary)]">
                    {s.button === 2 ? 'Right Click' : 'Left Click'}
                  </span>
                  <span className="text-[var(--ea-text-muted)]">
                    Δx {s.lateralX >= 0 ? '+' : ''}
                    {s.lateralX.toFixed(1)}px
                  </span>
                  <span
                    className="font-semibold"
                    style={{
                      color:
                        s.driftPx <= 2
                          ? 'var(--ea-ok)'
                          : s.driftPx <= 5
                          ? 'var(--ea-warn)'
                          : 'var(--ea-err)',
                    }}
                  >
                    {s.driftPx.toFixed(2)} px
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
