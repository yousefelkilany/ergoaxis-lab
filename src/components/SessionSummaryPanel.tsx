import React from 'react';
import { ArrowRight, Award, RotateCcw } from 'lucide-react';
import type { SessionRecord } from '../types/ergo';
import {
  calculateSkillMasteryPct,
  DRILL_CATALOG,
  isSessionQualifiedPass,
} from '../utils/storage';

interface SessionSummaryPanelProps {
  record: SessionRecord;
  isNewBest: boolean;
  isDailyCircuit: boolean;
  hasNextStage: boolean;
  onNextStage: () => void;
  onRetry: () => void;
  onViewProgress: () => void;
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
  const tempoStart = record.speedFactorStart ?? record.speedFactor ?? 1;
  const tempoReached = record.speedFactor ?? 1;
  const tightStart = record.precisionFactorStart ?? record.precisionFactor ?? 1;
  const tightReached = record.precisionFactor ?? 1;
  const tempoDisplay =
    Math.abs(tempoReached - tempoStart) >= 0.05
      ? `${tempoStart.toFixed(1)}x→${tempoReached.toFixed(1)}x`
      : `${tempoReached.toFixed(1)}x`;
  const tightDisplay =
    Math.abs(tightReached - tightStart) >= 0.05
      ? `${tightStart.toFixed(1)}x→${tightReached.toFixed(1)}x`
      : `${tightReached.toFixed(1)}x`;
  const masteryPct = passed
    ? calculateSkillMasteryPct(record.tierReached, tempoReached, tightReached)
    : 0;

  return (
    <div className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-6 max-w-2xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--ea-border)] pb-4">
        <div>
          <span className="text-xs font-mono text-[var(--ea-text-muted)]">
            {isDailyCircuit ? 'Stage Completed' : 'Calibration Complete'} · {meta.shortName}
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
        ) : null}
      </div>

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
            Tier Reached
          </span>
          <span
            className={`text-2xl font-bold font-mono tabular-nums ${
              passed ? 'text-[var(--ea-accent)]' : 'text-[var(--ea-warn)]'
            }`}
          >
            T{record.tierStart}→{record.tierReached.toFixed(1)}
          </span>
        </div>
      </div>

      <div className="pt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[var(--ea-text-secondary)] font-mono tabular-nums space-y-1">
          <div>
            Speed {record.avgSpeedPxPerSec} px/s · Throughput {record.throughputBitsPerSec.toFixed(2)} bits/s · Hits {record.hits} / Miss {record.misses}
          </div>
          <div className="text-[var(--ea-text-muted)]">
            Settings: Start T{record.tierStart} · Tempo {tempoDisplay} · Tightness {tightDisplay} · Profile Mastery {masteryPct.toFixed(1)}%
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:opacity-90 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry Drill</span>
          </button>

          {isDailyCircuit && hasNextStage ? (
            <button
              type="button"
              onClick={onNextStage}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors cursor-pointer"
            >
              <span>Next Stage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onViewProgress}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors cursor-pointer"
            >
              <span>View Progress Log</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
