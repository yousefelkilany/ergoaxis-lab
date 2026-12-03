import React, { useMemo, useState } from 'react';
import { ArrowRight, Play, Search, X } from 'lucide-react';
import type { DrillId, LabStorage } from '../types/ergo';
import {
  DRILL_CATALOG,
  getActiveProfileData,
  getAxisMasteryMap,
  getPolygonShapeLabel,
  getSupportedDrillsForProfile,
  INPUT_PROFILE_CATALOG,
  matchesDrillSearch,
  sanitizeSelectedRadarAxes,
  selectSmartDailyCircuitDrills,
} from '../utils/storage';
import { DrillIcon } from './DrillIcon';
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
  const [drillFilter, setDrillFilter] = useState('');

  const profileData = getActiveProfileData(storage);
  const profileMeta = INPUT_PROFILE_CATALOG[storage.activeProfileId];
  const supportedDrills = getSupportedDrillsForProfile(storage.activeProfileId);

  const filteredCurriculum = useMemo(
    () => supportedDrills.filter((id) => matchesDrillSearch(id, drillFilter)),
    [supportedDrills, drillFilter]
  );

  const todaysFive = selectSmartDailyCircuitDrills(storage);
  const todaysFiveSet = new Set(todaysFive);

  const tierValues = supportedDrills.map((id) => profileData.adaptiveTiers[id] ?? 2);
  const avgTier =
    tierValues.reduce((sum, v) => sum + v, 0) / Math.max(1, tierValues.length);
  const masteryMap = getAxisMasteryMap(profileData.axisCalibrations);
  const activeAxes = sanitizeSelectedRadarAxes(
    profileData.selectedRadarAxes,
    supportedDrills
  );
  const shapeLabel = getPolygonShapeLabel(activeAxes.length);

  const selectedMasteryValues = activeAxes.map((id) => masteryMap[id] ?? 0);
  const selectedMeanMastery =
    selectedMasteryValues.reduce((sum, v) => sum + v, 0) /
    Math.max(1, selectedMasteryValues.length);

  const totalMinutes = Math.round(profileData.totalTrainingSeconds / 60);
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
            <span className="font-medium text-[var(--ea-accent)]">
              {profileMeta.label}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Smart {todaysFive.length}-of-{supportedDrills.length} Circuit
            </span>
            <span aria-hidden="true">·</span>
            <span>~{estimatedCircuitMinutes} min</span>
          </div>

          <h1 className="text-3xl lg:text-4xl font-bold text-[var(--ea-text)] tracking-tight text-balance">
            Build pointer speed and actuation stability without drift.
          </h1>

          <p className="text-base text-[var(--ea-text-secondary)] leading-relaxed max-w-2xl">
            Active profile focus: {profileMeta.ergonomicFocus}. Run today&apos;s adaptive {todaysFive.length}-drill mix—prioritized by your lowest-mastery skills—or practice any of the {supportedDrills.length} supported drills individually.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono text-[var(--ea-text-muted)]">
            <span>Today&apos;s Queue:</span>
            {todaysFive.map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1 text-[var(--ea-text-secondary)]"
              >
                <DrillIcon
                  drillId={id}
                  className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0"
                />
                <span>{DRILL_CATALOG[id].shortName}</span>
              </span>
            ))}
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
              <span>Practice Single Drill</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col items-center justify-center border-t lg:border-t-0 lg:border-l border-[var(--ea-border)] pt-6 lg:pt-0 lg:pl-8 space-y-3">
          <RadarChart
            values={masteryMap}
            selectedAxes={activeAxes}
            allowedDrills={supportedDrills}
            size={256}
          />
          <div className="text-center">
            <p className="text-xs font-mono text-[var(--ea-text-muted)]">
              {shapeLabel} Profile · {profileMeta.shortLabel} ({selectedMeanMastery.toFixed(0)}% Mean Mastery)
            </p>
            <p className="text-[11px] text-[var(--ea-text-muted)] mt-0.5">
              Weighted by Tier (1–10) × Tempo × Tightness (0.5x–2.0x) · T10 @ 1.0x/1.0x = 50%
            </p>
          </div>
          <div className="w-full pt-2 border-t border-[var(--ea-border-subtle)]">
            <RadarAxisSelector
              selectedAxes={activeAxes}
              todaysFive={todaysFive}
              allowedDrills={supportedDrills}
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
              {profileData.dailyStreak}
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
              {profileData.sessions.length}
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

      {/* Supported Drill Curriculum with Search Input */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[var(--ea-text)]">
              {supportedDrills.length}-Drill {profileMeta.label} Curriculum
            </h2>
            <p className="text-sm text-[var(--ea-text-secondary)] mt-0.5">
              Today&apos;s Daily Circuit selects {todaysFive.length} drills prioritizing your lowest calibrated mastery; hardware-specific drills adapt to your active profile.
            </p>
          </div>

          <div className="relative w-full sm:w-72 shrink-0">
            <Search
              className="w-3.5 h-3.5 text-[var(--ea-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={drillFilter}
              onChange={(e) => setDrillFilter(e.target.value)}
              placeholder="Filter drills (name, precision, speed...)"
              aria-label="Filter curriculum drills by name or primary training focus"
              className="w-full h-9 pl-8 pr-8 text-xs rounded-lg bg-[var(--ea-surface)] border border-[var(--ea-border)] text-[var(--ea-text)] placeholder:text-[var(--ea-text-muted)] focus:outline-none focus:border-[var(--ea-accent)]"
            />
            {drillFilter && (
              <button
                type="button"
                onClick={() => setDrillFilter('')}
                aria-label="Clear drill filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[var(--ea-text-muted)] hover:text-[var(--ea-text)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {filteredCurriculum.length === 0 ? (
          <div className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-8 text-center space-y-2">
            <p className="text-sm text-[var(--ea-text-secondary)]">
              No drills match &ldquo;{drillFilter}&rdquo; in {profileMeta.label}.
            </p>
            <button
              type="button"
              onClick={() => setDrillFilter('')}
              className="text-xs font-semibold text-[var(--ea-accent)] hover:underline cursor-pointer"
            >
              Show all {supportedDrills.length} drills
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredCurriculum.map((id) => {
              const meta = DRILL_CATALOG[id];
              const best = profileData.personalBests[id];
              const tier = profileData.adaptiveTiers[id];
              const sf = profileData.adaptiveSpeedFactors?.[id] ?? 1;
              const pf = profileData.adaptivePrecisionFactors?.[id] ?? 1;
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
                      <span className="truncate">{meta.biomechanicalFocus}</span>
                      <span className="font-mono tabular-nums text-[var(--ea-text-secondary)] shrink-0">
                        T{tier}
                        {tier >= 10 && (sf > 1 || pf > 1)
                          ? ` (${sf.toFixed(1)}/${pf.toFixed(1)})`
                          : ''}{' '}
                        · {masteryMap[id].toFixed(0)}%
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[var(--ea-text)] flex items-start gap-2">
                      <DrillIcon
                        drillId={id}
                        className="w-4 h-4 text-[var(--ea-accent)] shrink-0 mt-1"
                      />
                      <span>{meta.name}</span>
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
        )}
      </section>
    </div>
  );
};
