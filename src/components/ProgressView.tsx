import React, { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import type { DrillId, LabStorage } from '../types/ergo';
import {
  ALL_DRILL_ORDER,
  DRILL_CATALOG,
  exportSessionsAsCsv,
  getAxisMasteryMap,
  getPolygonShapeLabel,
  isSessionQualifiedPass,
  sanitizeSelectedRadarAxes,
  selectSmartDailyCircuitDrills,
} from '../utils/storage';
import { RadarAxisSelector, RadarChart } from './RadarChart';

interface ProgressViewProps {
  storage: LabStorage;
  onChangeRadarAxes: (axes: DrillId[]) => void;
  onResetAllData: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  storage,
  onChangeRadarAxes,
  onResetAllData,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDownloadCsv = () => {
    const csv = exportSessionsAsCsv(storage.sessions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ergoaxis_sessions_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Build recent 20 sessions accuracy trend polyline (chronological left->right)
  const trendSessions = [...storage.sessions].slice(0, 20).reverse();
  const chartW = 540;
  const chartH = 160;
  const accLine =
    trendSessions.length > 1
      ? trendSessions
          .map((s, idx) => {
            const x = (idx / (trendSessions.length - 1)) * (chartW - 24) + 12;
            const y = chartH - 16 - (s.accuracyPct / 100) * (chartH - 32);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ')
      : '';

  const masteryMap = getAxisMasteryMap(storage.axisCalibrations);
  const activeAxes = sanitizeSelectedRadarAxes(storage.selectedRadarAxes);
  const activeSet = new Set(activeAxes);
  const shapeLabel = getPolygonShapeLabel(activeAxes.length);
  const todaysFive = selectSmartDailyCircuitDrills(storage);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--ea-text)]">
            Progress Log &amp; Calibration History
          </h1>
          <p className="text-sm text-[var(--ea-text-secondary)] mt-0.5">
            Stored locally in your browser · {storage.sessions.length} recorded drills
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={storage.sessions.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface)] border border-[var(--ea-border)] hover:bg-[var(--ea-surface-alt)] rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--ea-err)] bg-[var(--ea-surface)] border border-[var(--ea-border)] hover:bg-[var(--ea-surface-alt)] rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Local Data</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmReset(false);
                }}
                className="px-3 py-2 text-xs font-semibold text-white bg-[var(--ea-err)] hover:opacity-90 rounded-lg cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 text-xs font-medium text-[var(--ea-text-secondary)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:opacity-90 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Radar + Accuracy Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-6 flex flex-col items-center justify-between gap-4">
          <div className="w-full">
            <h2 className="text-base font-semibold text-[var(--ea-text)]">
              {shapeLabel} Calibration Profile
            </h2>
            <p className="text-xs text-[var(--ea-text-muted)] mt-0.5">
              Skill mastery scaled by Tier (1–10) × Tempo × Tightness (0.5x–2.0x · T10 @ 1.0x/1.0x = 50%)
            </p>
          </div>
          <div className="py-2">
            <RadarChart
              values={masteryMap}
              selectedAxes={activeAxes}
              size={260}
            />
          </div>
          <RadarAxisSelector
            selectedAxes={activeAxes}
            todaysFive={todaysFive}
            onChangeAxes={onChangeRadarAxes}
          />
          <div className="w-full space-y-1.5 pt-3 border-t border-[var(--ea-border-subtle)] text-xs font-mono tabular-nums">
            {ALL_DRILL_ORDER.map((id) => {
              const cal = storage.axisCalibrations[id];
              const isSelected = activeSet.has(id);
              return (
                <div
                  key={id}
                  className={`flex items-center justify-between transition-opacity ${
                    isSelected
                      ? 'text-[var(--ea-text-secondary)]'
                      : 'text-[var(--ea-text-muted)] opacity-55'
                  }`}
                >
                  <span>{DRILL_CATALOG[id].shortName}</span>
                  <span className="text-right">
                    <span className="font-semibold text-[var(--ea-text)]">
                      {cal.masteryPct.toFixed(0)}%
                    </span>
                    <span className="text-[11px] text-[var(--ea-text-muted)] ml-1.5">
                      {cal.masteryPct > 0
                        ? `(T${cal.tier.toFixed(0)} · ${cal.speedFactor.toFixed(1)}x/${cal.precisionFactor.toFixed(1)}x)`
                        : `(Next T${storage.adaptiveTiers[id]} · ${(storage.adaptiveSpeedFactors?.[id] ?? 1).toFixed(1)}x/${(storage.adaptivePrecisionFactors?.[id] ?? 1).toFixed(1)}x)`}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--ea-text)]">
              Recent Session Accuracy Curve
            </h2>
            <p className="text-xs text-[var(--ea-text-muted)] mt-0.5">
              Accuracy (%) across your last {trendSessions.length || 0} completed drills
            </p>
          </div>

          {trendSessions.length < 2 ? (
            <div className="h-44 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border-subtle)] flex items-center justify-center text-xs text-[var(--ea-text-muted)]">
              Complete at least two drills to plot your accuracy curve.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-44 overflow-visible"
              >
                {[25, 50, 75, 100].map((pct) => {
                  const y = chartH - 16 - (pct / 100) * (chartH - 32);
                  return (
                    <g key={pct}>
                      <line
                        x1={12}
                        y1={y}
                        x2={chartW - 12}
                        y2={y}
                        stroke="var(--ea-border)"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={0}
                        y={y + 3}
                        fill="var(--ea-text-muted)"
                        className="text-[10px] font-mono"
                      >
                        {pct}
                      </text>
                    </g>
                  );
                })}
                <polyline
                  fill="none"
                  stroke="var(--ea-accent)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={accLine}
                />
                {trendSessions.map((s, idx) => {
                  const x =
                    (idx / (trendSessions.length - 1)) * (chartW - 24) + 12;
                  const y = chartH - 16 - (s.accuracyPct / 100) * (chartH - 32);
                  return (
                    <circle
                      key={s.id}
                      cx={x}
                      cy={y}
                      r={3.5}
                      fill="var(--ea-accent)"
                      stroke="var(--ea-surface)"
                      strokeWidth="1.5"
                    />
                  );
                })}
              </svg>
            </div>
          )}

          {/* Personal Bests Summary */}
          <div className="border-t border-[var(--ea-border)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ea-text-muted)] mb-3">
              Personal Bests by Drill (All 8 Axes)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ALL_DRILL_ORDER.map((id) => {
                const best = storage.personalBests[id];
                return (
                  <div
                    key={id}
                    className="p-3 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border)]"
                  >
                    <span className="block text-xs font-medium text-[var(--ea-text)]">
                      {DRILL_CATALOG[id].shortName}
                    </span>
                    {best ? (
                      <div className="mt-1 font-mono tabular-nums text-xs text-[var(--ea-text-secondary)] space-y-0.5">
                        <div>
                          <span className="text-sm font-bold text-[var(--ea-text)]">
                            {best.score} pts
                          </span>{' '}
                          · {best.accuracyPct}% · {best.avgDriftPx.toFixed(1)}px
                        </div>
                        <div className="text-[11px] text-[var(--ea-text-muted)]">
                          T{best.tierReached.toFixed(1)} · Tempo {(best.speedFactor ?? 1).toFixed(1)}x · Tight {(best.precisionFactor ?? 1).toFixed(1)}x
                        </div>
                      </div>
                    ) : (
                      <span className="block mt-1 text-xs text-[var(--ea-text-muted)]">
                        No runs yet
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Session History Table */}
      <section className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--ea-border)]">
          <h2 className="text-base font-semibold text-[var(--ea-text)]">
            Recent Drill Log
          </h2>
        </div>

        {storage.sessions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--ea-text-muted)]">
            No completed sessions yet. Start the Daily Circuit or try a Freeplay drill to build your calibration history.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--ea-border)] bg-[var(--ea-surface-alt)] text-xs font-medium text-[var(--ea-text-muted)]">
                  <th className="py-3 px-6">Time</th>
                  <th className="py-3 px-4">Drill</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Tier</th>
                  <th className="py-3 px-4 text-right">Tempo</th>
                  <th className="py-3 px-4 text-right">Tightness</th>
                  <th className="py-3 px-4 text-right">Accuracy</th>
                  <th className="py-3 px-4 text-right">Drift</th>
                  <th className="py-3 px-4 text-right">Speed</th>
                  <th className="py-3 px-6 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ea-border-subtle)]">
                {storage.sessions.slice(0, 25).map((s) => {
                  const passed = isSessionQualifiedPass(s);
                  return (
                    <tr key={s.id} className="hover:bg-[var(--ea-surface-alt)]/60">
                      <td className="py-3 px-6 text-xs text-[var(--ea-text-muted)] font-mono tabular-nums whitespace-nowrap">
                        {new Date(s.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4 font-medium text-[var(--ea-text)] whitespace-nowrap">
                        {DRILL_CATALOG[s.drillId]?.shortName ?? s.drillId}
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--ea-text-secondary)] capitalize">
                        {s.mode}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                          passed ? 'text-[var(--ea-accent)]' : 'text-[var(--ea-warn)]'
                        }`}
                        title={passed ? 'Tier cleared' : 'Tier not cleared'}
                      >
                        T{s.tierStart}→{s.tierReached.toFixed(1)}
                        {!passed ? ' (Miss)' : ''}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text-secondary)] whitespace-nowrap">
                        {s.speedFactorStart !== undefined &&
                        Math.abs((s.speedFactor ?? 1) - s.speedFactorStart) >= 0.05
                          ? `${s.speedFactorStart.toFixed(1)}→${(s.speedFactor ?? 1).toFixed(1)}x`
                          : `${(s.speedFactor ?? 1).toFixed(1)}x`}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text-secondary)] whitespace-nowrap">
                        {s.precisionFactorStart !== undefined &&
                        Math.abs((s.precisionFactor ?? 1) - s.precisionFactorStart) >= 0.05
                          ? `${s.precisionFactorStart.toFixed(1)}→${(s.precisionFactor ?? 1).toFixed(1)}x`
                          : `${(s.precisionFactor ?? 1).toFixed(1)}x`}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text)]">
                        {s.accuracyPct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text-secondary)]">
                        {s.avgDriftPx.toFixed(2)} px
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text-secondary)]">
                        {s.avgSpeedPxPerSec} px/s
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-[var(--ea-text)]">
                        {s.score}
                        {s.isPersonalBest ? ' ★' : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
