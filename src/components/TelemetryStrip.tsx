import React from 'react';
import type { LiveMetrics } from '../types/ergo';

interface TelemetryStripProps {
  metrics: LiveMetrics;
}

export const TelemetryStrip: React.FC<TelemetryStripProps> = ({ metrics }) => {
  const statusDisplay =
    metrics.statusTone === 'nominal'
      ? { glyph: '●', color: 'text-[var(--ea-ok)]', label: metrics.statusLabel }
      : metrics.statusTone === 'drifting'
      ? { glyph: '▲', color: 'text-[var(--ea-warn)]', label: metrics.statusLabel }
      : { glyph: '✖', color: 'text-[var(--ea-err)]', label: metrics.statusLabel };

  const pts = metrics.sparkline;
  const sparkWidth = 140;
  const sparkHeight = 32;
  const polyline =
    pts.length > 1
      ? pts
          .map((val, idx) => {
            const x = (idx / (pts.length - 1)) * sparkWidth;
            const y =
              sparkHeight -
              (Math.max(0, Math.min(100, val)) / 100) * (sparkHeight - 4) -
              2;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ')
      : `0,${sparkHeight / 2} ${sparkWidth},${sparkHeight / 2}`;

  return (
    <section
      aria-label="Live Telemetry"
      className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-4 grid grid-cols-2 lg:grid-cols-5 gap-4 items-center transition-colors"
    >
      {/* 1. Accuracy */}
      <div>
        <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase tracking-wider">
          Accuracy
        </span>
        <div className="flex items-baseline gap-1 mt-0.5">
          <span className="text-2xl font-semibold font-mono tabular-nums text-[var(--ea-text)]">
            {metrics.accuracyPct.toFixed(1)}
          </span>
          <span className="text-xs font-mono text-[var(--ea-text-muted)]">%</span>
        </div>
        <span className={`block text-xs font-medium mt-0.5 ${statusDisplay.color}`}>
          {statusDisplay.glyph} {statusDisplay.label}
        </span>
      </div>

      {/* 2. Lateral Click / Path Drift */}
      <div>
        <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase tracking-wider">
          Mean Drift
        </span>
        <div className="flex items-baseline gap-1 mt-0.5">
          <span className="text-2xl font-semibold font-mono tabular-nums text-[var(--ea-text)]">
            {metrics.lateralDriftPx.toFixed(2)}
          </span>
          <span className="text-xs font-mono text-[var(--ea-text-muted)]">px</span>
        </div>
        <span className="block text-xs text-[var(--ea-text-secondary)] mt-0.5 font-mono tabular-nums">
          Hits {metrics.hits} · Miss {metrics.misses}
        </span>
      </div>

      {/* 3. Pointer Velocity */}
      <div>
        <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase tracking-wider">
          Pointer Velocity
        </span>
        <div className="flex items-baseline gap-1 mt-0.5">
          <span className="text-2xl font-semibold font-mono tabular-nums text-[var(--ea-text)]">
            {metrics.speedPxPerSec}
          </span>
          <span className="text-xs font-mono text-[var(--ea-text-muted)]">px/s</span>
        </div>
        <span className="block text-xs text-[var(--ea-text-secondary)] mt-0.5 font-mono tabular-nums">
          {metrics.throughputBitsPerSec.toFixed(1)} bits/s
        </span>
      </div>

      {/* 4. Adaptive Level & Timer */}
      <div>
        <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase tracking-wider">
          Adaptive Tier &amp; Time
        </span>
        <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
          <span className="text-2xl font-semibold font-mono tabular-nums text-[var(--ea-accent)]">
            T{metrics.liveTier.toFixed(1)}
          </span>
          <span
            className={`text-xs font-mono tabular-nums font-medium ${
              metrics.liveSpeedFactor > 1.01 || metrics.livePrecisionFactor > 1.01
                ? 'text-[var(--ea-accent)]'
                : 'text-[var(--ea-text-muted)]'
            }`}
            title="Live Tempo / Tightness"
          >
            {metrics.liveSpeedFactor.toFixed(1)}x/{metrics.livePrecisionFactor.toFixed(1)}x
          </span>
          <span className="text-xs font-mono tabular-nums text-[var(--ea-text-secondary)]">
            {metrics.timeRemainingSec}s left
          </span>
        </div>
        <span className="block text-xs text-[var(--ea-text-secondary)] mt-0.5 truncate">
          {metrics.subMetricLabel}: {metrics.subMetricValue}
        </span>
      </div>

      {/* 5. Real-time Accuracy Trend Sparkline */}
      <div className="col-span-2 lg:col-span-1 flex flex-col items-start lg:items-end">
        <span className="text-[11px] font-medium text-[var(--ea-text-muted)] uppercase tracking-wider mb-1">
          Accuracy Trace
        </span>
        <svg
          width={sparkWidth}
          height={sparkHeight}
          viewBox={`0 0 ${sparkWidth} ${sparkHeight}`}
          className="overflow-visible"
          aria-hidden="true"
        >
          <line
            x1={0}
            y1={sparkHeight * 0.2}
            x2={sparkWidth}
            y2={sparkHeight * 0.2}
            stroke="var(--ea-border)"
            strokeDasharray="2 2"
          />
          <polyline
            fill="none"
            stroke="var(--ea-accent)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        </svg>
        <div className="w-full max-w-[140px] h-1 bg-[var(--ea-surface-alt)] rounded-full mt-1.5 overflow-hidden">
          <div
            className="h-full bg-[var(--ea-accent)] transition-all duration-150"
            style={{ width: `${metrics.progressPct}%` }}
          />
        </div>
      </div>
    </section>
  );
};
