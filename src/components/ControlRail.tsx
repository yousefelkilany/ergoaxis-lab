import React, { useState } from 'react';
import {
  Anchor,
  ArrowUpDown,
  BookOpen,
  Crosshair,
  Info,
  Lasso,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Spline,
  Target,
} from 'lucide-react';
import type {
  DailyCircuitStage,
  DrillConfig,
  DrillId,
  DrillRunState,
} from '../types/ergo';
import { ALL_DRILL_ORDER, DRILL_CATALOG } from '../utils/storage';
import { DrillVisualGuide } from './DrillVisualGuide';

interface ControlRailProps {
  mode: 'daily' | 'freeplay';
  config: DrillConfig;
  runState: DrillRunState;
  supportedDrills?: DrillId[];
  circuitStages?: DailyCircuitStage[];
  activeStageIndex?: number;
  onSelectDrill: (drillId: DrillId) => void;
  onUpdateConfig: (partial: Partial<DrillConfig>) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
}

const DRILL_ICONS: Record<DrillId, React.FC<{ className?: string }>> = {
  path: Spline,
  pursuit: Crosshair,
  dexterity: Target,
  double_tap: MousePointerClick,
  stability: Anchor,
  micro_slot: SlidersHorizontal,
  drag_lasso: Lasso,
  scroll_thumb: ArrowUpDown,
};

export const ControlRail: React.FC<ControlRailProps> = ({
  mode,
  config,
  runState,
  supportedDrills = ALL_DRILL_ORDER,
  circuitStages,
  activeStageIndex = 0,
  onSelectDrill,
  onUpdateConfig,
  onStart,
  onPause,
  onResume,
  onReset,
}) => {
  const meta = DRILL_CATALOG[config.drillId];
  const isLocked = runState === 'running' || runState === 'countdown';
  const [activeInfo, setActiveInfo] = useState<'tempo' | 'tightness' | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  return (
    <aside className="w-full lg:w-[296px] shrink-0 lg:h-full bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-4 flex flex-col justify-between gap-3 overflow-y-auto transition-colors">
      <div className="space-y-3.5">
        {/* Drill Header (clean, no redundant studio label or verbose paragraph) */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--ea-text)] leading-tight truncate">
              {meta.shortName}
            </h2>
            <span className="block text-[11px] text-[var(--ea-text-muted)] truncate mt-0.5">
              {meta.biomechanicalFocus}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            title={showGuide ? 'Hide Visual Guide' : 'Show Visual Guide'}
            aria-expanded={showGuide}
            className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
              showGuide
                ? 'bg-[var(--ea-accent-soft)] border-[var(--ea-accent-border)] text-[var(--ea-text)]'
                : 'bg-[var(--ea-surface-alt)] border-[var(--ea-border)] text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)]'
            }`}
          >
            <BookOpen className="w-3 h-3" />
            <span>Guide</span>
          </button>
        </div>

        {showGuide && (
          <div className="pt-2.5 border-t border-[var(--ea-border)]">
            <DrillVisualGuide drillId={config.drillId} compact />
          </div>
        )}

        {/* Daily Stage Stepper OR Compact Icon Exercise Selector */}
        {mode === 'daily' && circuitStages ? (
          <div className="border-t border-[var(--ea-border)] pt-3">
            <div className="flex items-center justify-between text-[11px] text-[var(--ea-text-muted)] mb-2">
              <span className="font-medium text-[var(--ea-text-secondary)]">
                Daily Circuit
              </span>
              <span className="font-mono tabular-nums">
                {activeStageIndex + 1} / {circuitStages.length}
              </span>
            </div>
            <div className="space-y-1">
              {circuitStages.map((stage, idx) => {
                const sMeta = DRILL_CATALOG[stage.drillId];
                const isCurrent = idx === activeStageIndex;
                return (
                  <div
                    key={stage.drillId}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs border ${
                      isCurrent
                        ? 'bg-[var(--ea-accent-soft)] border-[var(--ea-accent-border)] text-[var(--ea-text)] font-medium'
                        : stage.completed
                        ? 'bg-[var(--ea-surface-alt)] border-[var(--ea-border)] text-[var(--ea-text-secondary)]'
                        : 'bg-[var(--ea-surface)] border-[var(--ea-border-subtle)] text-[var(--ea-text-muted)]'
                    }`}
                  >
                    <span className="truncate">
                      0{idx + 1}. {sMeta.shortName}
                    </span>
                    <span className="font-mono tabular-nums shrink-0 ml-2">
                      {stage.completed && stage.result
                        ? `${stage.result.accuracyPct}%`
                        : `${stage.durationSec}s`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="border-t border-[var(--ea-border)] pt-3">
            <div className="flex items-center justify-between text-[11px] mb-2">
              <span className="font-medium text-[var(--ea-text-secondary)]">
                Exercise Module
              </span>
              <span className="font-mono text-[var(--ea-text-muted)]">
                {supportedDrills.length} active
              </span>
            </div>
            <div
              role="group"
              aria-label="Exercise module selector"
              className="grid grid-cols-4 gap-1.5"
            >
              {supportedDrills.map((id) => {
                const item = DRILL_CATALOG[id];
                const Icon = DRILL_ICONS[id];
                const active = config.drillId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isLocked}
                    title={item.name}
                    aria-label={item.name}
                    aria-pressed={active}
                    onClick={() => onSelectDrill(id)}
                    className={`h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-[var(--ea-accent)] text-[var(--ea-accent-fg)] border-[var(--ea-accent)]'
                        : 'bg-[var(--ea-surface-alt)] text-[var(--ea-text-secondary)] border-[var(--ea-border)] hover:text-[var(--ea-text)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--ea-text)] truncate">
                {meta.name}
              </span>
              <span className="text-[11px] text-[var(--ea-text-muted)] shrink-0 ml-2">
                {meta.primaryMetricLabel}
              </span>
            </div>
          </div>
        )}

        {/* Compact Calibration Parameters */}
        <div className="border-t border-[var(--ea-border)] pt-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ea-text)]">
              Adaptive Auto-Scale
            </span>
            <button
              type="button"
              role="switch"
              aria-label="Toggle adaptive auto-scale"
              aria-checked={config.adaptiveMode}
              disabled={isLocked}
              onClick={() => onUpdateConfig({ adaptiveMode: !config.adaptiveMode })}
              className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer disabled:opacity-50 ${
                config.adaptiveMode
                  ? 'bg-[var(--ea-accent)]'
                  : 'bg-[var(--ea-border)]'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full transition-transform ${
                  config.adaptiveMode
                    ? 'translate-x-4 bg-[var(--ea-accent-fg)]'
                    : 'translate-x-0 bg-[var(--ea-surface)]'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <label
                  htmlFor="tier-slider"
                  className="font-medium text-[var(--ea-text-secondary)]"
                >
                  Tier
                </label>
                <span className="font-mono tabular-nums text-[var(--ea-text)] font-semibold">
                  T{config.tier}/10
                </span>
              </div>
              <input
                id="tier-slider"
                type="range"
                min={1}
                max={10}
                step={1}
                disabled={isLocked}
                value={Math.min(10, config.tier)}
                onChange={(e) => onUpdateConfig({ tier: Number(e.target.value) })}
                className="w-full accent-[var(--ea-accent)] cursor-pointer disabled:opacity-50"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <label
                  htmlFor="duration-slider"
                  className="font-medium text-[var(--ea-text-secondary)]"
                >
                  Duration
                </label>
                <span className="font-mono tabular-nums text-[var(--ea-text)] font-semibold">
                  {config.durationSec}s
                </span>
              </div>
              <input
                id="duration-slider"
                type="range"
                min={20}
                max={60}
                step={5}
                disabled={isLocked}
                value={config.durationSec}
                onChange={(e) => onUpdateConfig({ durationSec: Number(e.target.value) })}
                className="w-full accent-[var(--ea-accent)] cursor-pointer disabled:opacity-50"
              />
            </div>
          </div>

          {mode === 'freeplay' ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="inline-flex items-center gap-1 text-[var(--ea-text-secondary)]">
                      <label htmlFor="speed-slider">Tempo</label>
                      <button
                        type="button"
                        aria-label="What does Tempo do?"
                        onClick={() =>
                          setActiveInfo((prev) => (prev === 'tempo' ? null : 'tempo'))
                        }
                        className={`p-0.5 rounded transition-colors cursor-pointer ${
                          activeInfo === 'tempo'
                            ? 'text-[var(--ea-accent)] bg-[var(--ea-accent-soft)]'
                            : 'text-[var(--ea-text-muted)] hover:text-[var(--ea-text)]'
                        }`}
                      >
                        <Info className="w-3 h-3" />
                      </button>
                    </span>
                    <span className="font-mono tabular-nums text-[var(--ea-text)] font-semibold">
                      {config.speedFactor.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="speed-slider"
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    disabled={isLocked}
                    value={config.speedFactor}
                    onChange={(e) =>
                      onUpdateConfig({ speedFactor: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--ea-accent)] cursor-pointer disabled:opacity-50"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="inline-flex items-center gap-1 text-[var(--ea-text-secondary)]">
                      <label htmlFor="precision-slider">Tightness</label>
                      <button
                        type="button"
                        aria-label="What does Tightness do?"
                        onClick={() =>
                          setActiveInfo((prev) =>
                            prev === 'tightness' ? null : 'tightness'
                          )
                        }
                        className={`p-0.5 rounded transition-colors cursor-pointer ${
                          activeInfo === 'tightness'
                            ? 'text-[var(--ea-accent)] bg-[var(--ea-accent-soft)]'
                            : 'text-[var(--ea-text-muted)] hover:text-[var(--ea-text)]'
                        }`}
                      >
                        <Info className="w-3 h-3" />
                      </button>
                    </span>
                    <span className="font-mono tabular-nums text-[var(--ea-text)] font-semibold">
                      {config.precisionFactor.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="precision-slider"
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    disabled={isLocked}
                    value={config.precisionFactor}
                    onChange={(e) =>
                      onUpdateConfig({ precisionFactor: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--ea-accent)] cursor-pointer disabled:opacity-50"
                  />
                </div>
              </div>

              {activeInfo && (
                <div className="p-2 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] text-[11px] text-[var(--ea-text-secondary)] leading-snug">
                  {activeInfo === 'tempo'
                    ? `Tempo (${config.speedFactor.toFixed(1)}x · 0.5–2.0x): Pacing speed, target velocity, and trial timers. Auto-scales past Tier 10.`
                    : `Tightness (${config.precisionFactor.toFixed(1)}x · 0.5–2.0x): Spatial margin—narrows targets, corridors, and notches. Auto-scales past Tier 10.`}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ea-text-muted)] pt-0.5">
              <span>Tempo {config.speedFactor.toFixed(1)}x</span>
              <span>Tightness {config.precisionFactor.toFixed(1)}x</span>
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="border-t border-[var(--ea-border)] pt-3 flex items-center gap-2">
        {runState === 'idle' || runState === 'summary' ? (
          <button
            type="button"
            onClick={onStart}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Start Drill</span>
          </button>
        ) : runState === 'running' ? (
          <button
            type="button"
            onClick={onPause}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[var(--ea-text)] bg-[var(--ea-surface-alt)] hover:opacity-90 border border-[var(--ea-border)] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Pause className="w-4 h-4" />
            <span>Pause</span>
          </button>
        ) : runState === 'paused' ? (
          <button
            type="button"
            onClick={onResume}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Resume</span>
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="flex-1 px-4 py-2 text-sm font-medium text-[var(--ea-text-muted)] bg-[var(--ea-surface-alt)] rounded-lg"
          >
            Starting...
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          title="Reset Drill"
          aria-label="Reset Drill"
          className="p-2 text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
