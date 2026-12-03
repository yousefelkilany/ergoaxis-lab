import React from 'react';
import type { DrillId } from '../types/ergo';
import {
  ALL_DRILL_ORDER,
  DRILL_CATALOG,
  getPolygonShapeLabel,
  MIN_RADAR_AXES,
  sanitizeSelectedRadarAxes,
} from '../utils/storage';
import { DrillIcon } from './DrillIcon';

interface RadarChartProps {
  values: Record<DrillId, number>; // 0 to 100 calibrated mastery %
  selectedAxes?: DrillId[];
  allowedDrills?: DrillId[];
  size?: number;
}

export const RadarChart: React.FC<RadarChartProps> = ({
  values,
  selectedAxes,
  allowedDrills = ALL_DRILL_ORDER,
  size = 264,
}) => {
  const axes = sanitizeSelectedRadarAxes(selectedAxes ?? allowedDrills, allowedDrills);
  const shapeLabel = getPolygonShapeLabel(axes.length);
  const padX = 76;
  const padY = 34;
  const viewW = size + padX * 2;
  const viewH = size + padY * 2;
  const cx = viewW / 2;
  const cy = viewH / 2;
  const radius = size * 0.34;
  const levels = [20, 40, 60, 80, 100];

  const getPoint = (axisIdx: number, val: number) => {
    const angle = (axisIdx / axes.length) * Math.PI * 2 - Math.PI / 2;
    const clamped = Math.max(0, Math.min(100, val));
    const r = (clamped / 100) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const dataPolygon = axes
    .map((id, idx) => {
      const pt = getPoint(idx, values[id] ?? 0);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="w-full max-w-[360px] h-auto mx-auto"
      role="img"
      aria-label={`${shapeLabel} skill calibration mastery radar across ${axes.length} axes (0 to 100 percent)`}
    >
      {/* Concentric N-gon grid (20% increments up to 100%) */}
      {levels.map((lvl) => {
        const ringPts = axes
          .map((_, idx) => {
            const pt = getPoint(idx, lvl);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={lvl}
            points={ringPts}
            fill="none"
            stroke="var(--ea-border)"
            strokeWidth={lvl === 100 ? '1.25' : '1'}
          />
        );
      })}

      {/* Radial axis lines & directional vertex labels */}
      {axes.map((id, idx) => {
        const edge = getPoint(idx, 100);
        const angle = (idx / axes.length) * Math.PI * 2 - Math.PI / 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const labelR = radius + 14;
        const labelX = cx + cos * labelR;
        const labelY = cy + sin * labelR;
        const textAnchor =
          Math.abs(cos) < 0.22 ? 'middle' : cos > 0 ? 'start' : 'end';
        const dominantBaseline =
          Math.abs(sin) < 0.22 ? 'middle' : sin > 0 ? 'hanging' : 'auto';
        const short = DRILL_CATALOG[id].shortName;
        return (
          <g key={id}>
            <line
              x1={cx}
              y1={cy}
              x2={edge.x}
              y2={edge.y}
              stroke="var(--ea-border)"
              strokeWidth="1"
            />
            <text
              x={labelX}
              y={labelY}
              textAnchor={textAnchor}
              dominantBaseline={dominantBaseline}
              fill="var(--ea-text-secondary)"
              className="text-[9.5px] font-mono"
            >
              {short}
            </text>
          </g>
        );
      })}

      {/* Scale reference ticks along top vertical axis */}
      {[60, 100].map((tick) => {
        const pt = getPoint(0, tick);
        return (
          <text
            key={tick}
            x={pt.x + 6}
            y={pt.y + 3}
            fill="var(--ea-text-muted)"
            className="text-[8px] font-mono"
          >
            {tick}%
          </text>
        );
      })}

      {/* Calibration mastery polygon */}
      <polygon
        points={dataPolygon}
        fill="var(--ea-accent-soft)"
        stroke="var(--ea-accent)"
        strokeWidth="2"
      />

      {/* Vertex markers */}
      {axes.map((id, idx) => {
        const val = values[id] ?? 0;
        const pt = getPoint(idx, val);
        return (
          <circle
            key={id}
            cx={pt.x}
            cy={pt.y}
            r={val > 0 ? 3.5 : 2}
            fill={val > 0 ? 'var(--ea-accent)' : 'var(--ea-text-muted)'}
            stroke="var(--ea-surface)"
            strokeWidth="1.5"
          />
        );
      })}
    </svg>
  );
};

interface RadarAxisSelectorProps {
  selectedAxes: DrillId[];
  todaysFive: DrillId[];
  allowedDrills?: DrillId[];
  onChangeAxes: (next: DrillId[]) => void;
}

export const RadarAxisSelector: React.FC<RadarAxisSelectorProps> = ({
  selectedAxes,
  todaysFive,
  allowedDrills = ALL_DRILL_ORDER,
  onChangeAxes,
}) => {
  const active = sanitizeSelectedRadarAxes(selectedAxes, allowedDrills);
  const shapeLabel = getPolygonShapeLabel(active.length);
  const atMin = active.length <= MIN_RADAR_AXES;
  const isAllAllowed = active.length === allowedDrills.length;
  const isTodaysFive =
    active.length === todaysFive.length &&
    todaysFive.every((id) => active.includes(id));

  const handleToggle = (id: DrillId) => {
    const exists = active.includes(id);
    if (exists) {
      if (atMin) return;
      onChangeAxes(active.filter((x) => x !== id));
    } else {
      const next = allowedDrills.filter((x) => x === id || active.includes(x));
      onChangeAxes(next);
    }
  };

  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-mono text-[var(--ea-text-secondary)]">
          {shapeLabel} · {active.length} of {allowedDrills.length} Axes
          {atMin ? ' (min 3)' : ''}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeAxes([...allowedDrills])}
            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isAllAllowed
                ? 'bg-[var(--ea-accent-soft)] border-[var(--ea-accent-border)] text-[var(--ea-text)]'
                : 'bg-[var(--ea-surface-alt)] border-[var(--ea-border)] text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)]'
            }`}
          >
            All {allowedDrills.length}
          </button>
          <button
            type="button"
            onClick={() => onChangeAxes(sanitizeSelectedRadarAxes(todaysFive, allowedDrills))}
            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isTodaysFive
                ? 'bg-[var(--ea-accent-soft)] border-[var(--ea-accent-border)] text-[var(--ea-text)]'
                : 'bg-[var(--ea-surface-alt)] border-[var(--ea-border)] text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)]'
            }`}
          >
            Today&apos;s {todaysFive.length}
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Select calibration polygon drills"
        className="flex flex-wrap justify-center gap-1.5"
      >
        {allowedDrills.map((id) => {
          const isSelected = active.includes(id);
          const lockedMin = isSelected && atMin;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isSelected}
              disabled={lockedMin}
              title={
                lockedMin
                  ? 'Minimum 3 axes required for polygon'
                  : `Toggle ${DRILL_CATALOG[id].shortName} axis`
              }
              onClick={() => handleToggle(id)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-[var(--ea-accent-soft)] border-[var(--ea-accent-border)] text-[var(--ea-text)]'
                  : 'bg-[var(--ea-surface-alt)] border-[var(--ea-border)] text-[var(--ea-text-muted)] hover:text-[var(--ea-text)]'
              } ${lockedMin ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <DrillIcon drillId={id} className="w-3 h-3 shrink-0" />
              <span>{DRILL_CATALOG[id].shortName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
