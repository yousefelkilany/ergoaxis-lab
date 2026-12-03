import React from 'react';
import { ArrowRight, Play } from 'lucide-react';
import type { DrillId, LabStorage } from '../types/ergo';
import {
  ALL_DRILL_ORDER,
  DRILL_CATALOG,
  getAxisMasteryMap,
  getPolygonShapeLabel,
  sanitizeSelectedRadarAxes,
  selectSmartDailyCircuitDrills,
} from '../utils/storage';
import { RadarAxisSelector, RadarChart } from './RadarChart';

interface DailyOverviewViewProps {
  storage: LabStorage;
  onStartDailyCircuit: () => void;
  onOpenFreeplayDrill: (drillId: DrillId) => void;
  onChangeRadarAxes: (axes: DrillId[]) => void;
}

export const DailyOverviewView: React.FC<DailyOverviewViewProps> = ({
  storage,
  onStartDailyCircuit,
  onOpenFreeplayDrill,
  onChangeRadarAxes,
}) => {
  const todaysFive = selectSmartDailyCircuitDrills(storage);
  const todaysFiveSet = new Set(todaysFive);

  const tierValues = ALL_DRILL_ORDER.map((id) => storage.adaptiveTiers[id] ?? 2);
  const avgTier =
    tierValues.reduce((sum, v) => sum + v, 0) / Math.max(1, tierValues.length);
  const masteryMap = getAxisMasteryMap(storage.axisCalibrations);
  const activeAxes = sanitizeSelectedRadarAxes(storage.selectedRadarAxes);
  const shapeLabel = getPolygonShapeLabel(activeAxes.length);

  const selectedMasteryValues = activeAxes.map((id) => masteryMap[id] ?? 0);
  const selectedMeanMastery =
    selectedMasteryValues.reduce((sum, v) => sum + v, 0) /
    Math.max(1, selectedMasteryValues.length);

  const totalMinutes = Math.round(storage.totalTrainingSeconds / 60);
  const estimatedCircuitMinutes = Math.ceil(
    todaysFive.reduce(
      (sum, id) => sum + DRILL_CATALOG[id].defaultDurationSec,
      0
    ) / 60
  );

  return (
    <div className="space-y-8">
      {/* Hero Split */}
      <section className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ea-text-muted)]">
            <span>Guided Ergonomic Adaptation</span>
            <span aria-hidden="true">·</span>
            <span>Smart 5-of-8 Circuit</span>
            <span aria-hidden="true">·</span>
            <span>~{estimatedCircuitMinutes} min</span>
          </div>

          <h1 className="text-3xl lg:text-4xl font-bold text-[var(--ea-text)] tracking-tight text-balance">
            Build vertical-mouse speed and click stability without lateral drift.
          </h1>

          <p className="text-base text-[var(--ea-text-secondary)] leading-relaxed max-w-2xl">
            Vertical mice rotate your forearm into a neutral handshake grip, shifting cursor sweeps to your elbow pivot and clicks into a sideways thumb-brace motion. Run today&apos;s adaptive 5-drill mix—prioritized by your lowest-mastery skills—or isolate any of the 8 drills in Freeplay Studio.
          </p>

          <div className="pt-1 text-xs font-mono text-[var(--ea-text-muted)]">
            Today&apos;s Queue: {todaysFive.map((id) => DRILL_CATALOG[id].shortName).join(' · ')}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartDailyCircuit}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Start Daily Circuit</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenFreeplayDrill(todaysFive[0] ?? 'path')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:opacity-90 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Open Freeplay Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col items-center justify-center border-t lg:border-t-0 lg:border-l border-[var(--ea-border)] pt-6 lg:pt-0 lg:pl-8 space-y-3">
          <RadarChart
            values={masteryMap}
            selectedAxes={activeAxes}
            size={256}
          />
          <div className="text-center">
            <p className="text-xs font-mono text-[var(--ea-text-muted)]">
              {shapeLabel} Calibration Profile ({selectedMeanMastery.toFixed(0)}% Mean Mastery)
            </p>
            <p className="text-[11px] text-[var(--ea-text-muted)] mt-0.5">
              Weighted by Tier (1–10) × Tempo × Tightness (0.5x–2.0x) · T10 @ 1.0x/1.0x = 50%
            </p>
          </div>
          <div className="w-full pt-2 border-t border-[var(--ea-border-subtle)]">
            <RadarAxisSelector
              selectedAxes={activeAxes}
              todaysFive={todaysFive}
              onChangeAxes={onChangeRadarAxes}
            />
          </div>
        </div>
      </section>

      {/* 4-Column Baseline KPI Strip */}
      <section
        aria-label="Training Baseline"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-5">
          <span className="block text-xs font-medium text-[var(--ea-text-muted)]">
            Daily Workout Streak
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
              {storage.dailyStreak}
            </span>
            <span className="text-xs font-mono text-[var(--ea-text-muted)]">days</span>
          </div>
        </div>

        <div className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-5">
          <span className="block text-xs font-medium text-[var(--ea-text-muted)]">
            Mean Adaptive Tier
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-accent)]">
              {avgTier.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-[var(--ea-text-muted)]">
              / 10 · {selectedMeanMastery.toFixed(0)}% mastery
            </span>
          </div>
        </div>

        <div className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-5">
          <span className="block text-xs font-medium text-[var(--ea-text-muted)]">
            Completed Drills
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
              {storage.sessions.length}
            </span>
            <span className="text-xs font-mono text-[var(--ea-text-muted)]">runs</span>
          </div>
        </div>

        <div className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-5">
          <span className="block text-xs font-medium text-[var(--ea-text-muted)]">
            Active Lab Time
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-[var(--ea-text)]">
              {totalMinutes}
            </span>
            <span className="text-xs font-mono text-[var(--ea-text-muted)]">min</span>
          </div>
        </div>
      </section>

      {/* Full 8-Drill Curriculum */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[var(--ea-text)]">
              8-Drill Ergonomic Curriculum
            </h2>
            <p className="text-sm text-[var(--ea-text-secondary)] mt-0.5">
              Today&apos;s Daily Circuit automatically selects 5 drills prioritizing your lowest calibrated mastery; practice any drill individually below.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {ALL_DRILL_ORDER.map((id, index) => {
            const meta = DRILL_CATALOG[id];
            const best = storage.personalBests[id];
            const tier = storage.adaptiveTiers[id];
            const dailyStageIdx = todaysFive.indexOf(id);
            const isQueuedToday = todaysFiveSet.has(id);

            return (
              <div
                key={id}
                className={`bg-[var(--ea-surface)] border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                  isQueuedToday
                    ? 'border-[var(--ea-accent-border)]'
                    : 'border-[var(--ea-border)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--ea-text-muted)] mb-2">
                    <span className="truncate">
                      0{index + 1}. {meta.biomechanicalFocus}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--ea-text-secondary)] shrink-0">
                      T{tier}
                      {tier >= 10 &&
                      ((storage.adaptiveSpeedFactors?.[id] ?? 1) > 1 ||
                        (storage.adaptivePrecisionFactors?.[id] ?? 1) > 1)
                        ? ` (${(storage.adaptiveSpeedFactors[id] ?? 1).toFixed(1)}/${(
                            storage.adaptivePrecisionFactors[id] ?? 1
                          ).toFixed(1)})`
                        : ''}{' '}
                      · {masteryMap[id].toFixed(0)}%
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[var(--ea-text)]">
                    {meta.name}
                  </h3>
                  {isQueuedToday && (
                    <p className="text-[11px] font-mono text-[var(--ea-accent)] mt-1">
                      Today&apos;s Circuit · Stage 0{dailyStageIdx + 1}
                    </p>
                  )}
                  <p className="text-sm text-[var(--ea-text-secondary)] mt-1.5 leading-relaxed">
                    {meta.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--ea-border-subtle)] flex items-center justify-between gap-3">
                  <span className="text-xs font-mono tabular-nums text-[var(--ea-text-muted)] truncate">
                    {best
                      ? `Best: ${best.score} pts · ${best.accuracyPct}%`
                      : `${meta.defaultDurationSec}s adaptive set`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenFreeplayDrill(id)}
                    className="text-xs font-semibold text-[var(--ea-accent)] hover:text-[var(--ea-accent-hover)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Practice Drill →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
