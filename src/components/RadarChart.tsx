import React from 'react';
import type { DrillId } from '../types/ergo';
import { DAILY_CIRCUIT_ORDER, DRILL_CATALOG } from '../utils/storage';

interface RadarChartProps {
  values: Record<DrillId, number>; // 0 to 100 calibrated mastery %
  size?: number;
}

export const RadarChart: React.FC<RadarChartProps> = ({ values, size = 260 }) => {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const axes = DAILY_CIRCUIT_ORDER;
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
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="mx-auto overflow-visible"
      role="img"
      aria-label="Five-axis vertical mouse skill calibration mastery radar (0 to 100 percent)"
    >
      {/* Concentric pentagon grid (20% increments up to 100%) */}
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

      {/* Radial axis lines & labels */}
      {axes.map((id, idx) => {
        const edge = getPoint(idx, 100);
        const angle = (idx / axes.length) * Math.PI * 2 - Math.PI / 2;
        const labelR = radius * 1.26;
        const labelX = cx + Math.cos(angle) * labelR;
        const labelY = cy + Math.sin(angle) * labelR;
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
              textAnchor="middle"
              dominantBaseline="middle"
              fill="var(--ea-text-secondary)"
              className="text-[10px] font-mono"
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
