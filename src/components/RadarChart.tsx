import React from 'react';
import type { DrillId } from '../types/ergo';
import { DAILY_CIRCUIT_ORDER, DRILL_CATALOG } from '../utils/storage';

interface RadarChartProps {
  tiers: Record<DrillId, number>;
  size?: number;
}

export const RadarChart: React.FC<RadarChartProps> = ({ tiers, size = 260 }) => {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const axes = DAILY_CIRCUIT_ORDER;
  const levels = [2, 4, 6, 8, 10];

  const getPoint = (axisIdx: number, val: number) => {
    const angle = (axisIdx / axes.length) * Math.PI * 2 - Math.PI / 2;
    const r = (val / 10) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const dataPolygon = axes
    .map((id, idx) => {
      const pt = getPoint(idx, Math.max(1, Math.min(10, tiers[id] ?? 1)));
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
      aria-label="Five-axis vertical mouse skill calibration radar"
    >
      {/* Concentric pentagon grid */}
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
            strokeWidth="1"
          />
        );
      })}

      {/* Radial axis lines & labels */}
      {axes.map((id, idx) => {
        const edge = getPoint(idx, 10);
        const labelPt = getPoint(idx, 12.6);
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
              x={labelPt.x}
              y={labelPt.y}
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

      {/* Calibration polygon */}
      <polygon
        points={dataPolygon}
        fill="var(--ea-accent-soft)"
        stroke="var(--ea-accent)"
        strokeWidth="2"
      />

      {/* Vertex markers */}
      {axes.map((id, idx) => {
        const pt = getPoint(idx, Math.max(1, Math.min(10, tiers[id] ?? 1)));
        return (
          <circle
            key={id}
            cx={pt.x}
            cy={pt.y}
            r={3.5}
            fill="var(--ea-accent)"
            stroke="var(--ea-surface)"
            strokeWidth="1.5"
          />
        );
      })}
    </svg>
  );
};
