import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DrillId, SessionRecord } from '../types/ergo';
import {
  DRILL_CATALOG,
  getPolygonShapeLabel,
  isSessionQualifiedPass,
  MIN_RADAR_AXES,
  sanitizeSelectedRadarAxes,
} from '../utils/storage';
import { DrillIcon } from './DrillIcon';

export const DRILL_LINE_COLORS: Record<DrillId, string> = {
  path: '#38BDF8',
  pursuit: '#A78BFA',
  dexterity: '#34D399',
  double_tap: '#FB923C',
  stability: '#F472B6',
  micro_slot: '#FACC15',
  drag_lasso: '#2DD4BF',
  scroll_thumb: '#818CF8',
};

interface AccuracyTrendChartProps {
  sessions: SessionRecord[];
  selectedAxes: DrillId[];
  supportedDrills: DrillId[];
  todaysFive: DrillId[];
  profileLabel: string;
  onChangeAxes: (next: DrillId[]) => void;
}

interface ChartPoint {
  x: number;
  y: number;
  idx: number;
  session: SessionRecord;
}

interface AvgPoint {
  x: number;
  y: number;
  idx: number;
  avgAccuracyPct: number;
  avgDriftPx: number;
  avgSpeedPxPerSec: number;
  avgScore: number;
  windowCount: number;
  session: SessionRecord;
}

type HoveredTarget =
  | {
      kind: 'drill';
      drillId: DrillId;
      point: ChartPoint;
      clientX: number;
      clientY: number;
    }
  | {
      kind: 'avg';
      point: AvgPoint;
      clientX: number;
      clientY: number;
    };

const MAX_TREND_SESSIONS = 30;
const AVG_WINDOW = 5;

export const AccuracyTrendChart: React.FC<AccuracyTrendChartProps> = ({
  sessions,
  selectedAxes,
  supportedDrills,
  todaysFive,
  profileLabel,
  onChangeAxes,
}) => {
  const [showAvg, setShowAvg] = useState(true);
  const [hoveredSeries, setHoveredSeries] = useState<DrillId | 'avg' | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<HoveredTarget | null>(null);
  const [tooltipCoords, setTooltipCoords] = useState<{ top: number; left: number } | null>(
    null
  );
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const activeAxes = useMemo(
    () => sanitizeSelectedRadarAxes(selectedAxes, supportedDrills),
    [selectedAxes, supportedDrills]
  );
  const shapeLabel = getPolygonShapeLabel(activeAxes.length);
  const atMinAxes = activeAxes.length <= MIN_RADAR_AXES;
  const isAllSelected = activeAxes.length === supportedDrills.length;
  const isTodaysFive =
    activeAxes.length === todaysFive.length &&
    todaysFive.every((id) => activeAxes.includes(id));

  // Chronological order (oldest -> newest) across recent sessions
  const trendSessions = useMemo(
    () => [...sessions].slice(0, MAX_TREND_SESSIONS).reverse(),
    [sessions]
  );

  const chartW = 600;
  const chartH = 210;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;

  const xForIdx = useCallback(
    (idx: number) =>
      trendSessions.length <= 1
        ? padLeft + plotW * 0.5
        : padLeft + (idx / (trendSessions.length - 1)) * plotW,
    [trendSessions.length, padLeft, plotW]
  );

  const yForAcc = useCallback(
    (pct: number) => {
      const clamped = Math.max(0, Math.min(100, pct));
      return padTop + (1 - clamped / 100) * plotH;
    },
    [padTop, plotH]
  );

  const drillSeries = useMemo(() => {
    const map: Partial<Record<DrillId, ChartPoint[]>> = {};
    for (const id of activeAxes) {
      map[id] = [];
    }
    trendSessions.forEach((session, idx) => {
      const bucket = map[session.drillId];
      if (!bucket) return;
      bucket.push({
        x: xForIdx(idx),
        y: yForAcc(session.accuracyPct),
        idx,
        session,
      });
    });
    return map;
  }, [activeAxes, trendSessions, xForIdx, yForAcc]);

  const avgPoints = useMemo<AvgPoint[]>(() => {
    return trendSessions.map((session, idx) => {
      const startIdx = Math.max(0, idx - AVG_WINDOW + 1);
      const slice = trendSessions.slice(startIdx, idx + 1);
      const count = slice.length;
      const sumAcc = slice.reduce((acc, s) => acc + s.accuracyPct, 0);
      const sumDrift = slice.reduce((acc, s) => acc + s.avgDriftPx, 0);
      const sumSpeed = slice.reduce((acc, s) => acc + s.avgSpeedPxPerSec, 0);
      const sumScore = slice.reduce((acc, s) => acc + s.score, 0);
      const avgAccuracyPct = sumAcc / count;
      return {
        x: xForIdx(idx),
        y: yForAcc(avgAccuracyPct),
        idx,
        avgAccuracyPct,
        avgDriftPx: sumDrift / count,
        avgSpeedPxPerSec: Math.round(sumSpeed / count),
        avgScore: Math.round(sumScore / count),
        windowCount: count,
        session,
      };
    });
  }, [trendSessions, xForIdx, yForAcc]);

  const avgPolyline = useMemo(() => {
    if (avgPoints.length < 2) return '';
    return avgPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }, [avgPoints]);

  const handleToggleAxis = (id: DrillId) => {
    const exists = activeAxes.includes(id);
    if (exists) {
      if (atMinAxes) return;
      onChangeAxes(activeAxes.filter((x) => x !== id));
    } else {
      onChangeAxes(
        supportedDrills.filter((x) => x === id || activeAxes.includes(x))
      );
    }
  };

  // Keep hover summary popover inside viewport with zero layout shift
  useLayoutEffect(() => {
    if (!hoveredTarget || typeof window === 'undefined') {
      setTooltipCoords(null);
      return;
    }
    const desktop = window.innerWidth >= 640;
    setIsDesktop(desktop);
    if (!desktop) {
      setTooltipCoords(null);
      return;
    }
    const tip = tooltipRef.current;
    if (!tip) return;
    const tipRect = tip.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const offset = 14;

    let left = hoveredTarget.clientX + offset;
    if (left + tipRect.width > vw - margin) {
      left = hoveredTarget.clientX - tipRect.width - offset;
    }
    left = Math.max(margin, Math.min(left, vw - tipRect.width - margin));

    let top = hoveredTarget.clientY - tipRect.height - offset;
    if (top < margin) {
      top = hoveredTarget.clientY + offset;
    }
    top = Math.max(margin, Math.min(top, vh - tipRect.height - margin));

    setTooltipCoords({ top, left });
  }, [hoveredTarget]);

  const portalTarget = typeof document !== 'undefined' ? document.body : null;

  return (
    <div className="space-y-3.5">
      {/* Header + Sync Badge */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[var(--ea-text)]">
            Recent Session Accuracy Curve
          </h2>
          <p className="text-xs text-[var(--ea-text-muted)] mt-0.5">
            Per-drill accuracy &amp; {AVG_WINDOW}-run moving average across your last{' '}
            {trendSessions.length || 0} completed drills · Hover any point for stats
          </p>
        </div>

        <span className="text-[11px] font-mono text-[var(--ea-text-secondary)]">
          Synced: {shapeLabel} ({activeAxes.length}/{supportedDrills.length})
        </span>
      </div>

      {/* Synced Drill Selection Group (mirrors Calibration Profile polygon) */}
      <div className="rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border-subtle)] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-[var(--ea-text-secondary)]">
            Chart Drills (Matches {shapeLabel} Profile{atMinAxes ? ' · min 3' : ''})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeAxes([...supportedDrills])}
              className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAllSelected
                  ? 'bg-[var(--ea-accent-soft)] border-[var(--ea-accent-border)] text-[var(--ea-text)]'
                  : 'bg-[var(--ea-surface)] border-[var(--ea-border)] text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)]'
              }`}
            >
              All {supportedDrills.length}
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeAxes(sanitizeSelectedRadarAxes(todaysFive, supportedDrills))
              }
              className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isTodaysFive
                  ? 'bg-[var(--ea-accent-soft)] border-[var(--ea-accent-border)] text-[var(--ea-text)]'
                  : 'bg-[var(--ea-surface)] border-[var(--ea-border)] text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)]'
              }`}
            >
              Today&apos;s {todaysFive.length}
            </button>
          </div>
        </div>

        <div
          role="group"
          aria-label="Select drill lines to display (synced with Calibration Profile)"
          className="flex flex-wrap gap-1.5"
        >
          {supportedDrills.map((id) => {
            const isSelected = activeAxes.includes(id);
            const lockedMin = isSelected && atMinAxes;
            const color = DRILL_LINE_COLORS[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isSelected}
                disabled={lockedMin}
                title={
                  lockedMin
                    ? 'Minimum 3 drills required by Calibration Profile polygon'
                    : `Toggle ${DRILL_CATALOG[id].shortName} line`
                }
                onClick={() => handleToggleAxis(id)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[var(--ea-surface)] border-[var(--ea-border)] text-[var(--ea-text)]'
                    : 'bg-transparent border-[var(--ea-border-subtle)] text-[var(--ea-text-muted)] opacity-60 hover:opacity-100 hover:text-[var(--ea-text)]'
                } ${lockedMin ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    backgroundColor: isSelected ? color : 'var(--ea-text-muted)',
                  }}
                  aria-hidden="true"
                />
                <DrillIcon drillId={id} className="w-3 h-3 shrink-0" />
                <span>{DRILL_CATALOG[id].shortName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-Line Accuracy Chart */}
      {trendSessions.length < 2 ? (
        <div className="h-52 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border-subtle)] flex items-center justify-center text-xs text-[var(--ea-text-muted)] px-4 text-center">
          Complete at least two drills on {profileLabel} to plot your multi-drill accuracy curves.
        </div>
      ) : (
        <div className="space-y-2.5">
          <div
            className="w-full"
            onMouseLeave={() => {
              setHoveredTarget(null);
            }}
          >
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-52 select-none"
              role="img"
              aria-label="Multi-drill accuracy trend chart with overall moving average"
              onClick={() => setHoveredTarget(null)}
            >
              {/* Horizontal accuracy gridlines */}
              {[0, 25, 50, 75, 100].map((pct) => {
                const y = yForAcc(pct);
                return (
                  <g key={pct}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartW - padRight}
                      y2={y}
                      stroke="var(--ea-border)"
                      strokeDasharray={pct === 0 || pct === 100 ? undefined : '3 3'}
                      strokeOpacity={pct === 0 ? 0.9 : 0.65}
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 3}
                      textAnchor="end"
                      fill="var(--ea-text-muted)"
                      className="text-[9.5px] font-mono tabular-nums"
                    >
                      {pct}%
                    </text>
                  </g>
                );
              })}

              {/* X-axis run span captions */}
              <text
                x={padLeft}
                y={chartH - 6}
                textAnchor="start"
                fill="var(--ea-text-muted)"
                className="text-[9.5px] font-mono"
              >
                Run #1
              </text>
              {trendSessions.length > 2 && (
                <text
                  x={padLeft + plotW * 0.5}
                  y={chartH - 6}
                  textAnchor="middle"
                  fill="var(--ea-text-muted)"
                  className="text-[9.5px] font-mono"
                >
                  Run #{Math.ceil(trendSessions.length / 2)}
                </text>
              )}
              <text
                x={chartW - padRight}
                y={chartH - 6}
                textAnchor="end"
                fill="var(--ea-text-muted)"
                className="text-[9.5px] font-mono"
              >
                Latest (#{trendSessions.length})
              </text>

              {/* Vertical guide hairline at hovered point */}
              {hoveredTarget && (
                <line
                  x1={hoveredTarget.point.x}
                  y1={padTop}
                  x2={hoveredTarget.point.x}
                  y2={chartH - padBottom}
                  stroke="var(--ea-border)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {/* Per-drill lines */}
              {activeAxes.map((id) => {
                const pts = drillSeries[id] ?? [];
                if (pts.length === 0) return null;
                const color = DRILL_LINE_COLORS[id];
                const isSpotlit = hoveredSeries === id;
                const isDimmed = hoveredSeries !== null && hoveredSeries !== id;
                const lineStr =
                  pts.length >= 2
                    ? pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
                    : '';

                return (
                  <g
                    key={id}
                    style={{
                      opacity: isDimmed ? 0.2 : 1,
                      transition: 'opacity 140ms ease',
                    }}
                  >
                    {lineStr && (
                      <polyline
                        fill="none"
                        stroke={color}
                        strokeWidth={isSpotlit ? 3 : 2}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={lineStr}
                      />
                    )}
                    {pts.map((pt) => {
                      const isActivePt =
                        hoveredTarget?.kind === 'drill' &&
                        hoveredTarget.point.session.id === pt.session.id;
                      return (
                        <g key={pt.session.id}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isActivePt ? 6 : 3.5}
                            fill={color}
                            stroke="var(--ea-surface)"
                            strokeWidth={isActivePt ? 2 : 1.5}
                          />
                          {/* Larger hit area for effortless hover & touch */}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={10}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={(e) => {
                              setHoveredSeries(id);
                              setHoveredTarget({
                                kind: 'drill',
                                drillId: id,
                                point: pt,
                                clientX: e.clientX,
                                clientY: e.clientY,
                              });
                            }}
                            onMouseMove={(e) => {
                              setHoveredTarget({
                                kind: 'drill',
                                drillId: id,
                                point: pt,
                                clientX: e.clientX,
                                clientY: e.clientY,
                              });
                            }}
                            onMouseLeave={() => {
                              setHoveredSeries(null);
                              setHoveredTarget(null);
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setHoveredTarget({
                                kind: 'drill',
                                drillId: id,
                                point: pt,
                                clientX: e.clientX,
                                clientY: e.clientY,
                              });
                            }}
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Overall Moving Average Line */}
              {showAvg && avgPolyline && (
                <g
                  style={{
                    opacity:
                      hoveredSeries !== null && hoveredSeries !== 'avg' ? 0.28 : 1,
                    transition: 'opacity 140ms ease',
                  }}
                >
                  <polyline
                    fill="none"
                    stroke="var(--ea-text)"
                    strokeWidth={hoveredSeries === 'avg' ? 3 : 2.25}
                    strokeDasharray="6 4"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={avgPolyline}
                  />
                  {avgPoints.map((pt) => {
                    const isActivePt =
                      hoveredTarget?.kind === 'avg' &&
                      hoveredTarget.point.idx === pt.idx;
                    return (
                      <g key={`avg-${pt.idx}`}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isActivePt ? 5.5 : 2.8}
                          fill="var(--ea-text)"
                          stroke="var(--ea-surface)"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={8}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={(e) => {
                            setHoveredSeries('avg');
                            setHoveredTarget({
                              kind: 'avg',
                              point: pt,
                              clientX: e.clientX,
                              clientY: e.clientY,
                            });
                          }}
                          onMouseMove={(e) => {
                            setHoveredTarget({
                              kind: 'avg',
                              point: pt,
                              clientX: e.clientX,
                              clientY: e.clientY,
                            });
                          }}
                          onMouseLeave={() => {
                            setHoveredSeries(null);
                            setHoveredTarget(null);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setHoveredTarget({
                              kind: 'avg',
                              point: pt,
                              clientX: e.clientX,
                              clientY: e.clientY,
                            });
                          }}
                        />
                      </g>
                    );
                  })}
                </g>
              )}
            </svg>
          </div>

          {/* Interactive Chart Legend */}
          <div
            aria-label="Chart line legend"
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--ea-border-subtle)] text-[11px]"
          >
            {/* Avg Line Legend Toggle */}
            <button
              type="button"
              aria-pressed={showAvg}
              onClick={() => setShowAvg((v) => !v)}
              onMouseEnter={() => showAvg && setHoveredSeries('avg')}
              onMouseLeave={() => setHoveredSeries(null)}
              title="Toggle Overall Moving Average line"
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                showAvg
                  ? 'bg-[var(--ea-surface-alt)] border-[var(--ea-border)] text-[var(--ea-text)]'
                  : 'bg-transparent border-[var(--ea-border-subtle)] text-[var(--ea-text-muted)] line-through opacity-60'
              }`}
            >
              <svg width="16" height="6" viewBox="0 0 16 6" aria-hidden="true">
                <line
                  x1="0"
                  y1="3"
                  x2="16"
                  y2="3"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />
              </svg>
              <span className="font-semibold">Avg ({AVG_WINDOW}-run)</span>
              {avgPoints.length > 0 && (
                <span className="font-mono tabular-nums text-[var(--ea-text-muted)]">
                  {avgPoints[avgPoints.length - 1].avgAccuracyPct.toFixed(0)}%
                </span>
              )}
            </button>

            {/* Per-Drill Legend Items */}
            {activeAxes.map((id) => {
              const pts = drillSeries[id] ?? [];
              const latest = pts[pts.length - 1]?.session;
              const color = DRILL_LINE_COLORS[id];
              const isDimmed = hoveredSeries !== null && hoveredSeries !== id;

              return (
                <div
                  key={id}
                  onMouseEnter={() => setHoveredSeries(id)}
                  onMouseLeave={() => setHoveredSeries(null)}
                  className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded transition-opacity cursor-default ${
                    isDimmed ? 'opacity-40' : 'opacity-100'
                  }`}
                >
                  <span
                    className="w-3.5 h-0.5 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <DrillIcon
                    drillId={id}
                    className="w-3 h-3 text-[var(--ea-text-secondary)] shrink-0"
                  />
                  <span className="text-[var(--ea-text-secondary)] font-medium">
                    {DRILL_CATALOG[id].shortName}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--ea-text-muted)]">
                    {latest ? `${latest.accuracyPct.toFixed(0)}%` : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Viewport-Safe Point Hover Summary Portal */}
      {hoveredTarget &&
        portalTarget &&
        createPortal(
          <div
            ref={tooltipRef}
            role="status"
            style={
              isDesktop
                ? tooltipCoords
                  ? {
                      top: tooltipCoords.top,
                      left: tooltipCoords.left,
                      visibility: 'visible',
                    }
                  : { top: 0, left: 0, visibility: 'hidden' }
                : undefined
            }
            className={`fixed z-50 pointer-events-none bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-3 shadow-2xl space-y-2 ${
              isDesktop
                ? 'w-64 max-w-[calc(100vw-24px)]'
                : 'inset-x-4 bottom-16 mx-auto max-w-sm'
            }`}
          >
            {hoveredTarget.kind === 'drill' ? (
              (() => {
                const s = hoveredTarget.point.session;
                const passed = isSessionQualifiedPass(s);
                const color = DRILL_LINE_COLORS[hoveredTarget.drillId];
                return (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ea-text)]">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          <DrillIcon drillId={s.drillId} className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {DRILL_CATALOG[s.drillId]?.shortName ?? s.drillId}
                          </span>
                        </span>
                        <span className="block text-[10px] font-mono text-[var(--ea-text-muted)] mt-0.5">
                          Run #{hoveredTarget.point.idx + 1} · {s.mode} ·{' '}
                          {new Date(s.timestamp).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-semibold shrink-0 ${
                          passed ? 'text-[var(--ea-ok)]' : 'text-[var(--ea-warn)]'
                        }`}
                      >
                        {passed ? 'PASS' : 'MISS'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--ea-border-subtle)] text-[11px] font-mono tabular-nums">
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Accuracy
                        </span>
                        <span className="font-semibold text-[var(--ea-text)]">
                          {s.accuracyPct.toFixed(1)}%
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Score
                        </span>
                        <span className="font-semibold text-[var(--ea-text)]">
                          {s.score} pts{s.isPersonalBest ? ' ★' : ''}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Tier
                        </span>
                        <span className="text-[var(--ea-text-secondary)]">
                          T{s.tierStart} → T{s.tierReached.toFixed(1)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Tempo / Tight
                        </span>
                        <span className="text-[var(--ea-text-secondary)]">
                          {(s.speedFactor ?? 1).toFixed(1)}x /{' '}
                          {(s.precisionFactor ?? 1).toFixed(1)}x
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Mean Drift
                        </span>
                        <span className="text-[var(--ea-text-secondary)]">
                          {s.avgDriftPx.toFixed(2)} px
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Hits / Miss
                        </span>
                        <span className="text-[var(--ea-text-secondary)]">
                          {s.hits} / {s.misses} · {s.durationSec}s
                        </span>
                      </div>
                    </div>
                  </>
                );
              })()
            ) : (
              (() => {
                const pt = hoveredTarget.point;
                const s = pt.session;
                return (
                  <>
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ea-text)]">
                        <svg width="14" height="6" viewBox="0 0 14 6" aria-hidden="true">
                          <line
                            x1="0"
                            y1="3"
                            x2="14"
                            y2="3"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeDasharray="4 2"
                          />
                        </svg>
                        <span>Overall Moving Average</span>
                      </span>
                      <span className="block text-[10px] font-mono text-[var(--ea-text-muted)] mt-0.5">
                        Run #{pt.idx + 1} · Window: {pt.windowCount} run
                        {pt.windowCount === 1 ? '' : 's'} ·{' '}
                        {new Date(s.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--ea-border-subtle)] text-[11px] font-mono tabular-nums">
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Avg Accuracy
                        </span>
                        <span className="font-semibold text-[var(--ea-text)]">
                          {pt.avgAccuracyPct.toFixed(1)}%
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Avg Score
                        </span>
                        <span className="font-semibold text-[var(--ea-text)]">
                          {pt.avgScore} pts
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Avg Drift
                        </span>
                        <span className="text-[var(--ea-text-secondary)]">
                          {pt.avgDriftPx.toFixed(2)} px
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--ea-text-muted)]">
                          Avg Speed
                        </span>
                        <span className="text-[var(--ea-text-secondary)]">
                          {pt.avgSpeedPxPerSec} px/s
                        </span>
                      </div>
                    </div>

                    <p className="text-[10px] text-[var(--ea-text-muted)] pt-1 border-t border-[var(--ea-border-subtle)] truncate">
                      At run: {DRILL_CATALOG[s.drillId]?.shortName ?? s.drillId} (
                      {s.accuracyPct.toFixed(1)}%)
                    </p>
                  </>
                );
              })()
            )}
          </div>,
          portalTarget
        )}
    </div>
  );
};
