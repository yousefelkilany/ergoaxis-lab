import React from 'react';
import { ArrowRight, Award, RotateCcw, TrendingUp } from 'lucide-react';
import type { SessionRecord } from '../types/ergo';
import {
  calculateEffectiveTier,
  calculateSkillMasteryPct,
  DRILL_CATALOG,
  isSessionQualifiedPass,
} from '../utils/storage';
import { DrillIcon } from './DrillIcon';

interface SessionSummaryPanelProps {
  record: SessionRecord;
  isNewBest: boolean;
  isDailyCircuit: boolean;
  hasNextStage: boolean;
  onNextStage: () => void;
  onRetry: () => void;
  onViewProgress: () => void;
}

function formatDelta(delta: number, unit: string, decimals = 1): string {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(decimals)}${unit}`;
}

export const SessionSummaryPanel: React.FC<SessionSummaryPanelProps> = ({
  record,
  isNewBest,
  isDailyCircuit,
  hasNextStage,
  onNextStage,
  onRetry,
  onViewProgress,
}) => {
  const meta = DRILL_CATALOG[record.drillId];
  const passed = isSessionQualifiedPass(record);

  const tierDelta = Number((record.tierReached - record.tierStart).toFixed(1));
  const tempoStart = record.speedFactorStart ?? record.speedFactor ?? 1;
  const tempoReached = record.speedFactor ?? 1;
  const tempoDelta = Number((tempoReached - tempoStart).toFixed(1));

  const tightStart = record.precisionFactorStart ?? record.precisionFactor ?? 1;
  const tightReached = record.precisionFactor ?? 1;
  const tightDelta = Number((tightReached - tightStart).toFixed(1));

  const effectiveTier = calculateEffectiveTier(
    record.tierReached,
    tempoReached,
    tightReached
  );
  const startMasteryPct = calculateSkillMasteryPct(
    record.tierStart,
    tempoStart,
    tightStart
  );
  const masteryPct = passed
    ? calculateSkillMasteryPct(record.tierReached, tempoReached, tightReached)
    : 0;
  const masteryDelta = passed
    ? Number((masteryPct - startMasteryPct).toFixed(1))
    : 0;

  const hasOverdriveProgress = tempoDelta > 0 || tightDelta > 0;
  const tierAtCap = record.tierStart >= 10 && record.tierReached >= 10;

  const valueColorClass = (delta: number, highlightCap = false) => {
    if (delta > 0) return 'text-[var(--ea-ok)]';
    if (delta < 0) return 'text-[var(--ea-warn)]';
    if (highlightCap) return 'text-[var(--ea-accent)]';
    return 'text-[var(--ea-text)]';
  };

  return (
    <div className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-4 sm:p-6 max-w-2xl w-full mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--ea-border)] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--ea-text-muted)]">
            <span>{isDailyCircuit ? 'Stage Completed' : 'Calibration Complete'}</span>
            <span aria-hidden="true">·</span>
            <DrillIcon
              drillId={record.drillId}
              className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0"
            />
            <span className="text-[var(--ea-text-secondary)]">{meta.shortName}</span>
          </span>
          <h3 className="text-2xl font-bold text-[var(--ea-text)] mt-1">
            Session Readout
          </h3>
        </div>
        {isNewBest ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ea-ok)]">
            <Award className="w-4 h-4" />
            <span>New Personal Best</span>
          </div>
        ) : !passed ? (
          <div className="text-xs font-mono font-medium text-[var(--ea-warn)]">
            {record.tierStart >= 10 && (tempoStart > 1 || tightStart > 1)
              ? `T10 Overdrive Not Cleared · Adjusted to ${tempoReached.toFixed(1)}x / ${tightReached.toFixed(1)}x`
              : `Tier T${record.tierStart} Not Cleared · Adjusted to T${record.tierReached.toFixed(1)}`}
          </div>
        ) : hasOverdriveProgress ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ea-accent)]">
            <TrendingUp className="w-4 h-4" />
            <span>Overdrive Calibrated</span>
          </div>
        ) : null}
      </div>

      {/* Primary Run Performance */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-[var(--ea-border)]">
        <div>
          <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase">
            Score
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
            {record.score}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase">
            Accuracy
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
            {record.accuracyPct.toFixed(1)}%
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase">
            Mean Drift
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
            {record.avgDriftPx.toFixed(2)} px
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-medium text-[var(--ea-text-muted)] uppercase">
            Throughput
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
            {record.throughputBitsPerSec.toFixed(1)}
            <span className="text-xs font-normal text-[var(--ea-text-muted)] ml-1">
              b/s
            </span>
          </span>
        </div>
      </div>

      {/* Adaptive Calibration & Dynamics Progression */}
      <div className="py-4 border-b border-[var(--ea-border)]">
        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--ea-text-muted)] uppercase tracking-wider mb-3">
          <span>Adaptive Calibration Shift</span>
          <span className="font-mono normal-case tracking-normal">
            {record.avgSpeedPxPerSec} px/s · Hits {record.hits} / Miss {record.misses}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Tier */}
          <div className="bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-lg p-3">
            <span className="block text-[11px] font-medium text-[var(--ea-text-muted)]">
              Tier (1–10)
            </span>
            <span
              className={`block text-lg font-bold font-mono tabular-nums mt-0.5 ${valueColorClass(
                tierDelta,
                tierAtCap
              )}`}
            >
              {Math.abs(tierDelta) >= 0.05
                ? `T${record.tierStart}→${record.tierReached.toFixed(1)}`
                : `T${record.tierReached.toFixed(1)}`}
            </span>
            <span
              className={`block text-[11px] font-mono tabular-nums mt-0.5 ${
                tierDelta > 0
                  ? 'text-[var(--ea-ok)]'
                  : tierDelta < 0
                  ? 'text-[var(--ea-warn)]'
                  : 'text-[var(--ea-text-muted)]'
              }`}
            >
              {Math.abs(tierDelta) >= 0.05
                ? `${formatDelta(tierDelta, '')} tier`
                : tierAtCap
                ? 'Cap reached'
                : 'Steady'}
            </span>
          </div>

          {/* Tempo */}
          <div className="bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-lg p-3">
            <span className="block text-[11px] font-medium text-[var(--ea-text-muted)]">
              Tempo
            </span>
            <span
              className={`block text-lg font-bold font-mono tabular-nums mt-0.5 ${valueColorClass(
                tempoDelta
              )}`}
            >
              {Math.abs(tempoDelta) >= 0.05
                ? `${tempoStart.toFixed(1)}→${tempoReached.toFixed(1)}x`
                : `${tempoReached.toFixed(1)}x`}
            </span>
            <span
              className={`block text-[11px] font-mono tabular-nums mt-0.5 ${
                tempoDelta > 0
                  ? 'text-[var(--ea-ok)]'
                  : tempoDelta < 0
                  ? 'text-[var(--ea-warn)]'
                  : 'text-[var(--ea-text-muted)]'
              }`}
            >
              {Math.abs(tempoDelta) >= 0.05
                ? `${formatDelta(tempoDelta, 'x')} pace`
                : tempoReached > 1
                ? 'Overdrive active'
                : 'Standard'}
            </span>
          </div>

          {/* Tightness */}
          <div className="bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-lg p-3">
            <span className="block text-[11px] font-medium text-[var(--ea-text-muted)]">
              Tightness
            </span>
            <span
              className={`block text-lg font-bold font-mono tabular-nums mt-0.5 ${valueColorClass(
                tightDelta
              )}`}
            >
              {Math.abs(tightDelta) >= 0.05
                ? `${tightStart.toFixed(1)}→${tightReached.toFixed(1)}x`
                : `${tightReached.toFixed(1)}x`}
            </span>
            <span
              className={`block text-[11px] font-mono tabular-nums mt-0.5 ${
                tightDelta > 0
                  ? 'text-[var(--ea-ok)]'
                  : tightDelta < 0
                  ? 'text-[var(--ea-warn)]'
                  : 'text-[var(--ea-text-muted)]'
              }`}
            >
              {Math.abs(tightDelta) >= 0.05
                ? `${formatDelta(tightDelta, 'x')} margin`
                : tightReached > 1
                ? 'Overdrive active'
                : 'Standard'}
            </span>
          </div>

          {/* Axis Mastery */}
          <div className="bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-lg p-3">
            <span className="block text-[11px] font-medium text-[var(--ea-text-muted)]">
              Axis Mastery
            </span>
            <span
              className={`block text-lg font-bold font-mono tabular-nums mt-0.5 ${
                !passed
                  ? 'text-[var(--ea-warn)]'
                  : masteryDelta > 0
                  ? 'text-[var(--ea-ok)]'
                  : 'text-[var(--ea-accent)]'
              }`}
            >
              {passed ? `${masteryPct.toFixed(1)}%` : 'Unqualified'}
            </span>
            <span
              className={`block text-[11px] font-mono tabular-nums mt-0.5 ${
                passed && masteryDelta > 0
                  ? 'text-[var(--ea-ok)]'
                  : 'text-[var(--ea-text-muted)]'
              }`}
            >
              {passed
                ? masteryDelta > 0
                  ? `${formatDelta(masteryDelta, '%')} · Eff ${effectiveTier.toFixed(1)}`
                  : `Eff ${effectiveTier.toFixed(1)} / 20`
                : `Started ${startMasteryPct.toFixed(0)}%`}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 sm:pt-5 flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:opacity-90 rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retry Drill</span>
        </button>

        {isDailyCircuit && hasNextStage ? (
          <button
            type="button"
            onClick={onNextStage}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors cursor-pointer"
          >
            <span>Next Stage</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onViewProgress}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors cursor-pointer"
          >
            <span>View Progress Log</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

