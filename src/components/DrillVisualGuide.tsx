import React from 'react';
import type { DrillId } from '../types/ergo';
import { DrillIcon } from './DrillIcon';

interface DrillVisualGuideProps {
  drillId: DrillId;
  compact?: boolean;
}

const GUIDE_STEPS: Record<DrillId, { title: string; steps: string[] }> = {
  path: {
    title: 'How to Solve Path Control',
    steps: [
      'Move your cursor into the glowing Start Gate ring to begin each track.',
      'Stay inside the corridor and keep pace with the moving circle toward the finish dot.',
      'Between tracks, the timer pauses until you enter the next Start Gate.',
    ],
  },
  dexterity: {
    title: 'How to Solve Dexterity Burst',
    steps: [
      'Click the solid active circle before its outer countdown ring finishes closing.',
      'The faint grey circle & dashed line preview where the NEXT target will spawn so you can plan your sweep.',
      'Chaining clean hits unlocks higher tiers with smaller targets and faster timers.',
    ],
  },
  stability: {
    title: 'How to Solve Click Stability',
    steps: [
      'Place your cursor inside the circle and press the prompted mouse button (Left or Right Click).',
      'Brace gently with your thumb so the cursor does not slip sideways during click release.',
      'An arrow shows your exact click-drift distance; keep drift under the tier threshold.',
    ],
  },
  drag_lasso: {
    title: 'How to Solve Drag & Lasso',
    steps: [
      'Precision Dock: Hold left-click on the active circle, drag around amber obstacles, and release in the finish Dock Bay.',
      'Lasso Loop: Hold left-click and draw one closed loop around ALL primary circles while keeping X pins outside.',
      'Release the mouse button to finish the loop.',
    ],
  },
  scroll_thumb: {
    title: 'How to Solve Scroll & Thumb',
    steps: [
      'Scroll your mouse wheel up or down to slide the horizontal needle into the target box.',
      'When the needle highlights IN BAND, press the prompted confirmation button (or Spacebar).',
      'Each scroll wheel notch steps smoothly inside the box so you can fine-tune your stop.',
    ],
  },
  pursuit: {
    title: 'How to Solve Moving Target Pursuit',
    steps: [
      'Hold your pointer inside the moving orb as it glides between curved waypoints.',
      'Stay locked inside the ring across each evaluation window to step up adaptive tiers.',
      'Use smooth forearm sweeps pivoted at your elbow rather than jerky wrist flicks.',
    ],
  },
  double_tap: {
    title: 'How to Solve Rapid Double-Tap',
    steps: [
      'Move inside the ring and perform two fast left-clicks within the cadence countdown.',
      'Keep your thumb gently braced against the spine so Tap 2 lands inside the dashed slip halo.',
      'Exceeding the max slip threshold or clicking too slowly breaks your streak.',
    ],
  },
  micro_slot: {
    title: 'How to Solve Fine UI Slotting',
    steps: [
      'Hold left-click on the handle chip and glide smoothly along the rail toward the center notch.',
      'Watch for ALIGNED · RELEASE to light green inside the millimeter slot before letting go.',
      'Stop cleanly before the red overshoot bumper to avoid an immediate miss.',
    ],
  },
};

export const DrillVisualGuide: React.FC<DrillVisualGuideProps> = ({
  drillId,
  compact = false,
}) => {
  const info = GUIDE_STEPS[drillId];

  const renderDiagram = () => {
    const svgClass = compact
      ? 'w-full h-20 sm:h-28 bg-[var(--ea-surface-alt)] rounded-lg border border-[var(--ea-border)]'
      : 'w-full h-28 bg-[var(--ea-surface-alt)] rounded-lg border border-[var(--ea-border)]';

    switch (drillId) {
      case 'path':
        return (
          <svg viewBox="0 0 280 110" className={svgClass}>
            <path
              d="M 28 75 C 85 15, 195 95, 250 35"
              fill="none"
              stroke="var(--ea-border)"
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              d="M 28 75 C 85 15, 195 95, 250 35"
              fill="none"
              stroke="var(--ea-text-muted)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <circle
              cx="28"
              cy="75"
              r="14"
              fill="var(--ea-accent-soft)"
              stroke="var(--ea-accent)"
              strokeWidth="2"
            />
            <circle cx="28" cy="75" r="3" fill="var(--ea-accent)" />
            <text
              x="28"
              y="102"
              textAnchor="middle"
              fill="var(--ea-accent)"
              className="text-[8px] font-mono font-semibold"
            >
              START GATE
            </text>
            <circle
              cx="142"
              cy="54"
              r="10"
              fill="var(--ea-accent-soft)"
              stroke="var(--ea-accent)"
              strokeWidth="2"
            />
            <circle cx="142" cy="54" r="3" fill="var(--ea-accent)" />
            <text
              x="142"
              y="84"
              textAnchor="middle"
              fill="var(--ea-text-secondary)"
              className="text-[8px] font-mono"
            >
              FOLLOW PACE
            </text>
            <circle cx="250" cy="35" r="4.5" fill="var(--ea-ok)" />
            <text
              x="250"
              y="22"
              textAnchor="middle"
              fill="var(--ea-ok)"
              className="text-[8px] font-mono font-semibold"
            >
              FINISH
            </text>
          </svg>
        );
      case 'dexterity':
        return (
          <svg viewBox="0 0 280 110" className={svgClass}>
            <line
              x1="78"
              y1="56"
              x2="206"
              y2="46"
              stroke="var(--ea-text-muted)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <circle
              cx="78"
              cy="56"
              r="22"
              fill="none"
              stroke="var(--ea-accent)"
              strokeWidth="2.5"
              strokeDasharray="105 35"
            />
            <circle
              cx="78"
              cy="56"
              r="16"
              fill="var(--ea-accent-soft)"
              stroke="var(--ea-accent)"
              strokeWidth="2"
            />
            <circle cx="78" cy="56" r="4" fill="var(--ea-accent)" />
            <text
              x="78"
              y="94"
              textAnchor="middle"
              fill="var(--ea-accent)"
              className="text-[8px] font-mono font-semibold"
            >
              1. CLICK THIS NOW
            </text>
            <circle
              cx="206"
              cy="46"
              r="11"
              fill="var(--ea-surface)"
              stroke="var(--ea-text-muted)"
              strokeWidth="1.5"
            />
            <text
              x="206"
              y="74"
              textAnchor="middle"
              fill="var(--ea-text-secondary)"
              className="text-[8px] font-mono"
            >
              2. NEXT PREVIEW
            </text>
            <text
              x="142"
              y="34"
              textAnchor="middle"
              fill="var(--ea-text-muted)"
              className="text-[7.5px] font-mono"
            >
              SWEEP PATH
            </text>
          </svg>
        );
      case 'stability':
        return (
          <svg viewBox="0 0 280 110" className={svgClass}>
            <line x1="56" y1="55" x2="124" y2="55" stroke="var(--ea-border)" strokeWidth="1" />
            <line x1="90" y1="22" x2="90" y2="88" stroke="var(--ea-border)" strokeWidth="1" />
            <circle
              cx="90"
              cy="55"
              r="20"
              fill="var(--ea-accent-soft)"
              stroke="var(--ea-accent)"
              strokeWidth="1.75"
            />
            <circle
              cx="90"
              cy="55"
              r="8"
              fill="none"
              stroke="var(--ea-accent)"
              strokeDasharray="3 3"
            />
            <text
              x="90"
              y="20"
              textAnchor="middle"
              fill="var(--ea-accent)"
              className="text-[8px] font-mono font-semibold"
            >
              LEFT / RIGHT CLICK
            </text>
            <circle cx="195" cy="55" r="3.5" fill="var(--ea-ok)" />
            <line x1="195" y1="55" x2="215" y2="55" stroke="var(--ea-err)" strokeWidth="2" />
            <circle cx="215" cy="55" r="2.5" fill="var(--ea-err)" />
            <text
              x="205"
              y="78"
              textAnchor="middle"
              fill="var(--ea-text-secondary)"
              className="text-[8px] font-mono"
            >
              AVOID SIDEWAYS SLIP
            </text>
          </svg>
        );
      case 'drag_lasso':
        return (
          <svg viewBox="0 0 280 110" className={svgClass}>
            <line
              x1="26"
              y1="52"
              x2="112"
              y2="52"
              stroke="var(--ea-text-muted)"
              strokeDasharray="3 3"
            />
            <circle
              cx="69"
              cy="30"
              r="8"
              fill="var(--ea-warn-soft)"
              stroke="var(--ea-warn)"
              strokeWidth="1.5"
            />
            <circle cx="26" cy="52" r="10" fill="var(--ea-accent)" />
            <circle
              cx="112"
              cy="52"
              r="13"
              fill="var(--ea-ok-soft)"
              stroke="var(--ea-ok)"
              strokeWidth="1.75"
            />
            <text
              x="69"
              y="96"
              textAnchor="middle"
              fill="var(--ea-text-secondary)"
              className="text-[8px] font-mono"
            >
              DRAG TO FINISH DOCK
            </text>

            <line x1="140" y1="12" x2="140" y2="98" stroke="var(--ea-border)" strokeWidth="1" />

            <path
              d="M 176 52 C 176 24, 232 24, 232 52 C 232 76, 176 76, 176 52 Z"
              fill="var(--ea-accent-soft)"
              stroke="var(--ea-accent)"
              strokeWidth="1.75"
            />
            <circle
              cx="194"
              cy="48"
              r="6"
              fill="var(--ea-accent-soft)"
              stroke="var(--ea-accent)"
              strokeWidth="1.5"
            />
            <circle
              cx="214"
              cy="54"
              r="6"
              fill="var(--ea-accent-soft)"
              stroke="var(--ea-accent)"
              strokeWidth="1.5"
            />
            <circle
              cx="254"
              cy="36"
              r="7"
              fill="var(--ea-warn-soft)"
              stroke="var(--ea-warn)"
              strokeWidth="1.5"
            />
            <path
              d="M 251 33 L 257 39 M 257 33 L 251 39"
              stroke="var(--ea-warn)"
              strokeWidth="1.5"
            />
            <text
              x="210"
              y="96"
              textAnchor="middle"
              fill="var(--ea-text-secondary)"
              className="text-[8px] font-mono"
            >
              LOOP TARGETS, EXCLUDE X
            </text>
          </svg>
        );
      case 'scroll_thumb':
        return (
          <svg viewBox="0 0 280 110" className={svgClass}>
            <rect
              x="64"
              y="12"
              width="54"
              height="86"
              fill="var(--ea-surface)"
              stroke="var(--ea-border)"
              strokeWidth="1.5"
            />
            <rect
              x="64"
              y="38"
              width="54"
              height="28"
              fill="var(--ea-ok-soft)"
              stroke="var(--ea-ok)"
              strokeWidth="2"
            />
            <line x1="52" y1="52" x2="130" y2="52" stroke="var(--ea-ok)" strokeWidth="3" />
            <text
              x="142"
              y="48"
              fill="var(--ea-ok)"
              className="text-[8.5px] font-mono font-semibold"
            >
              IN BAND
            </text>
            <text
              x="142"
              y="61"
              fill="var(--ea-text-secondary)"
              className="text-[8px] font-mono"
            >
              1. SCROLL WHEEL INTO BOX
            </text>
            <text
              x="142"
              y="74"
              fill="var(--ea-text-secondary)"
              className="text-[8px] font-mono"
            >
              2. CONFIRM (CLICK / SPACE)
            </text>
          </svg>
        );
      case 'pursuit':
        return (
          <svg viewBox="0 0 280 110" className={svgClass}>
            <path
              d="M 46 72 Q 112 20, 178 52 T 236 42"
              fill="none"
              stroke="var(--ea-text-muted)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <circle
              cx="140"
              cy="44"
              r="22"
              fill="none"
              stroke="var(--ea-ok)"
              strokeWidth="2.5"
              strokeDasharray="110 35"
            />
            <circle
              cx="140"
              cy="44"
              r="16"
              fill="var(--ea-ok-soft)"
              stroke="var(--ea-ok)"
              strokeWidth="2"
            />
            <circle cx="140" cy="44" r="4.5" fill="var(--ea-ok)" />
            <circle
              cx="236"
              cy="42"
              r="5"
              fill="var(--ea-surface)"
              stroke="var(--ea-text-muted)"
              strokeWidth="1.5"
            />
            <text
              x="140"
              y="88"
              textAnchor="middle"
              fill="var(--ea-ok)"
              className="text-[8px] font-mono font-semibold"
            >
              HOLD CURSOR INSIDE MOVING ORB
            </text>
            <text
              x="236"
              y="62"
              textAnchor="middle"
              fill="var(--ea-text-secondary)"
              className="text-[7.5px] font-mono"
            >
              WAYPOINT
            </text>
          </svg>
        );
      case 'double_tap':
        return (
          <svg viewBox="0 0 280 110" className={svgClass}>
            <circle
              cx="94"
              cy="54"
              r="23"
              fill="none"
              stroke="var(--ea-ok)"
              strokeWidth="2.5"
              strokeDasharray="115 30"
            />
            <circle
              cx="94"
              cy="54"
              r="17"
              fill="var(--ea-ok-soft)"
              stroke="var(--ea-ok)"
              strokeWidth="1.75"
            />
            <circle
              cx="94"
              cy="54"
              r="7"
              fill="none"
              stroke="var(--ea-ok)"
              strokeDasharray="2.5 2.5"
            />
            <circle cx="94" cy="54" r="3" fill="var(--ea-ok)" />
            <text
              x="94"
              y="96"
              textAnchor="middle"
              fill="var(--ea-ok)"
              className="text-[8px] font-mono font-semibold"
            >
              TAP 1 + TAP 2 INSIDE HALO
            </text>
            <line x1="162" y1="22" x2="162" y2="88" stroke="var(--ea-border)" strokeWidth="1" />
            <text
              x="220"
              y="46"
              textAnchor="middle"
              fill="var(--ea-text)"
              className="text-[8px] font-mono font-semibold"
            >
              CADENCE + LOW DRIFT
            </text>
            <text
              x="220"
              y="60"
              textAnchor="middle"
              fill="var(--ea-text-secondary)"
              className="text-[7.5px] font-mono"
            >
              TWO RAPID LEFT-CLICKS
            </text>
          </svg>
        );
      case 'micro_slot':
        return (
          <svg viewBox="0 0 280 110" className={svgClass}>
            <rect
              x="28"
              y="44"
              width="224"
              height="20"
              fill="var(--ea-surface)"
              stroke="var(--ea-border)"
              strokeWidth="1.5"
            />
            <rect
              x="164"
              y="36"
              width="34"
              height="36"
              fill="var(--ea-ok-soft)"
              stroke="var(--ea-ok)"
              strokeWidth="2"
            />
            <rect
              x="212"
              y="44"
              width="26"
              height="20"
              fill="var(--ea-warn-soft)"
              stroke="var(--ea-err)"
              strokeWidth="1.5"
            />
            <circle cx="72" cy="54" r="11" fill="var(--ea-accent)" />
            <line
              x1="88"
              y1="54"
              x2="156"
              y2="54"
              stroke="var(--ea-text-muted)"
              strokeDasharray="3 3"
              strokeWidth="1.5"
            />
            <text
              x="181"
              y="26"
              textAnchor="middle"
              fill="var(--ea-ok)"
              className="text-[8px] font-mono font-semibold"
            >
              NOTCH SLOT
            </text>
            <text
              x="225"
              y="84"
              textAnchor="middle"
              fill="var(--ea-err)"
              className="text-[7.5px] font-mono font-semibold"
            >
              BUMPER
            </text>
            <text
              x="72"
              y="84"
              textAnchor="middle"
              fill="var(--ea-text-secondary)"
              className="text-[7.5px] font-mono"
            >
              DRAG CHIP
            </text>
          </svg>
        );
    }
  };

  return (
    <div className={compact ? 'space-y-3 text-left' : 'space-y-4 text-left'}>
      {renderDiagram()}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-[var(--ea-text)] inline-flex items-center gap-1.5">
          <DrillIcon
            drillId={drillId}
            className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0"
          />
          <span>{info.title}</span>
        </p>
        <ul className="space-y-1 text-xs text-[var(--ea-text-secondary)] leading-relaxed">
          {info.steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="font-mono text-[11px] text-[var(--ea-accent)] font-semibold mt-0.5">
                {idx + 1}.
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
