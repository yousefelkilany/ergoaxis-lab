import React, { useState } from 'react';
import { BookOpen, Info, Pause, Play, RotateCcw } from 'lucide-react';
import type {
  DailyCircuitStage,
  DrillConfig,
  DrillId,
  DrillRunState,
} from '../types/ergo';
import { DAILY_CIRCUIT_ORDER, DRILL_CATALOG } from '../utils/storage';
import { DrillVisualGuide } from './DrillVisualGuide';

interface ControlRailProps {
  mode: 'daily' | 'freeplay';
  config: DrillConfig;
  runState: DrillRunState;
  circuitStages?: DailyCircuitStage[];
  activeStageIndex?: number;
  onSelectDrill: (drillId: DrillId) => void;
  onUpdateConfig: (partial: Partial<DrillConfig>) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
}

export const ControlRail: React.FC<ControlRailProps> = ({
  mode,
  config,
  runState,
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
    <aside className="w-full lg:w-[320px] shrink-0 bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-5 flex flex-col justify-between gap-5 transition-colors">
      <div className="space-y-5">
        {/* Mode / Drill Header */}
        <div>
          <div className="flex items-center justify-between text-xs text-[var(--ea-text-muted)] mb-1">
            <span>{mode === 'daily' ? 'Guided Daily Circuit' : 'Freeplay Drill Studio'}</span>
            <span>{meta.biomechanicalFocus}</span>
          </div>
          <h2 className="text-lg font-semibold text-[var(--ea-text)] leading-snug">
            {meta.name}
          </h2>
          <p className="text-xs text-[var(--ea-text-secondary)] mt-1.5 leading-relaxed">
            {meta.instruction}
          </p>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ea-accent)] hover:opacity-85 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{showGuide ? 'Hide Visual Guide' : 'Show Visual Guide'}</span>
          </button>
          {showGuide && (
            <div className="mt-3 pt-3 border-t border-[var(--ea-border)]">
              <DrillVisualGuide drillId={config.drillId} compact />
            </div>
          )}
        </div>

        {/* Daily Stage Stepper OR Freeplay Drill Selector */}
        {mode === 'daily' && circuitStages ? (
          <div className="border-t border-[var(--ea-border)] pt-4">
            <p className="text-xs font-medium text-[var(--ea-text-secondary)] mb-2.5">
              Circuit Progression ({activeStageIndex + 1} of {circuitStages.length})
            </p>
            <div className="space-y-1.5">
              {circuitStages.map((stage, idx) => {
                const sMeta = DRILL_CATALOG[stage.drillId];
                const isCurrent = idx === activeStageIndex;
                return (
                  <div
                    key={stage.drillId}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs border ${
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
          <div className="border-t border-[var(--ea-border)] pt-4">
            <label className="block text-xs font-medium text-[var(--ea-text-secondary)] mb-2">
              Exercise Module
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {DAILY_CIRCUIT_ORDER.map((id) => {
                const item = DRILL_CATALOG[id];
                const active = config.drillId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => onSelectDrill(id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between border cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-[var(--ea-accent)] text-[var(--ea-accent-fg)] border-[var(--ea-accent)]'
                        : 'bg-[var(--ea-surface-alt)] text-[var(--ea-text-secondary)] border-[var(--ea-border)] hover:text-[var(--ea-text)]'
                    }`}
                  >
                    <span className="truncate">{item.shortName}</span>
                    <span
                      className={`text-[11px] font-normal truncate ml-2 ${
                        active ? 'opacity-80' : 'text-[var(--ea-text-muted)]'
                      }`}
                    >
                      {item.primaryMetricLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Calibration Parameters */}
        <div className="border-t border-[var(--ea-border)] pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="block text-xs font-medium text-[var(--ea-text)]">
                Adaptive Auto-Scale
              </span>
              <span className="block text-[11px] text-[var(--ea-text-muted)]">
                Ramps speed & precision on streaks
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.adaptiveMode}
              disabled={isLocked}
              onClick={() => onUpdateConfig({ adaptiveMode: !config.adaptiveMode })}
              className={`w-10 h-5 rounded-full transition-colors p-0.5 cursor-pointer disabled:opacity-50 ${
                config.adaptiveMode
                  ? 'bg-[var(--ea-accent)]'
                  : 'bg-[var(--ea-border)]'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full transition-transform ${
                  config.adaptiveMode
                    ? 'translate-x-5 bg-[var(--ea-accent-fg)]'
                    : 'translate-x-0 bg-[var(--ea-surface)]'
                }`}
              />
            </button>
          </div>

          {/* Starting Tier */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label
                htmlFor="tier-slider"
                className="font-medium text-[var(--ea-text-secondary)]"
              >
                Starting Tier
              </label>
              <span className="font-mono tabular-nums text-[var(--ea-text)] font-semibold">
                Tier {config.tier} / 10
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
            <p className="text-[11px] text-[var(--ea-text-muted)] mt-1 leading-snug">
              {mode === 'freeplay'
                ? 'Levels span 1–10. Tune any tier easier (<1.0x) or harder (>1.0x) with Tempo & Tightness below.'
                : 'Runs at 1.0x standard Tempo & Tightness. Switch to Drill Studio to tune tiers easier or harder.'}
            </p>
          </div>

          {/* Duration */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label
                htmlFor="duration-slider"
                className="font-medium text-[var(--ea-text-secondary)]"
              >
                Drill Duration
              </label>
              <span className="font-mono tabular-nums text-[var(--ea-text)] font-semibold">
                {config.durationSec} s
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

          {/* Speed & Precision Fine-Tuning (Freeplay) */}
          {mode === 'freeplay' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[var(--ea-text-secondary)]">
                  Difficulty Modifiers
                </span>
                <span className="text-[var(--ea-text-muted)]">
                  Easier &lt; 1.0x &lt; Harder
                </span>
              </div>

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
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </span>
                    <span className="font-mono tabular-nums text-[var(--ea-text)]">
                      {config.speedFactor.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="speed-slider"
                    type="range"
                    min={0.6}
                    max={1.6}
                    step={0.1}
                    disabled={isLocked}
                    value={config.speedFactor}
                    onChange={(e) =>
                      onUpdateConfig({ speedFactor: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--ea-accent)] cursor-pointer disabled:opacity-50"
                  />
                  <div className="flex items-center justify-between text-[10px] text-[var(--ea-text-muted)] mt-0.5">
                    <span>Easier</span>
                    <span className="font-mono text-[var(--ea-text-secondary)]">
                      {config.speedFactor < 0.99
                        ? 'Relaxed'
                        : config.speedFactor > 1.01
                        ? 'Harder'
                        : 'Standard'}
                    </span>
                    <span>Harder</span>
                  </div>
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
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </span>
                    <span className="font-mono tabular-nums text-[var(--ea-text)]">
                      {config.precisionFactor.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="precision-slider"
                    type="range"
                    min={0.7}
                    max={1.6}
                    step={0.1}
                    disabled={isLocked}
                    value={config.precisionFactor}
                    onChange={(e) =>
                      onUpdateConfig({ precisionFactor: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--ea-accent)] cursor-pointer disabled:opacity-50"
                  />
                  <div className="flex items-center justify-between text-[10px] text-[var(--ea-text-muted)] mt-0.5">
                    <span>Easier</span>
                    <span className="font-mono text-[var(--ea-text-secondary)]">
                      {config.precisionFactor < 0.99
                        ? 'Wider'
                        : config.precisionFactor > 1.01
                        ? 'Tighter'
                        : 'Standard'}
                    </span>
                    <span>Harder</span>
                  </div>
                </div>
              </div>

              {activeInfo && (
                <div className="p-2.5 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] text-[11px] text-[var(--ea-text-secondary)] leading-relaxed">
                  {activeInfo === 'tempo' ? (
                    <>
                      <strong className="text-[var(--ea-text)]">
                        Tempo ({config.speedFactor.toFixed(1)}x):
                      </strong>{' '}
                      Controls drill pacing speed—faster path guide motion, shorter target timers in Dexterity Burst, and quicker micro-drift oscillation. Values below 1.0x make any tier easier; above 1.0x makes it harder.
                    </>
                  ) : (
                    <>
                      <strong className="text-[var(--ea-text)]">
                        Tightness ({config.precisionFactor.toFixed(1)}x):
                      </strong>{' '}
                      Controls spatial margin—narrows path corridors, shrinks target diameters, tightens click-drift rings, and narrows Scroll &amp; Thumb target bands. Values below 1.0x widen targets; above 1.0x makes them stricter.
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="border-t border-[var(--ea-border)] pt-4 flex items-center gap-2">
        {runState === 'idle' || runState === 'summary' ? (
          <button
            type="button"
            onClick={onStart}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Start Drill</span>
          </button>
        ) : runState === 'running' ? (
          <button
            type="button"
            onClick={onPause}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[var(--ea-text)] bg-[var(--ea-surface-alt)] hover:opacity-90 border border-[var(--ea-border)] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Pause className="w-4 h-4" />
            <span>Pause</span>
          </button>
        ) : runState === 'paused' ? (
          <button
            type="button"
            onClick={onResume}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Resume</span>
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="flex-1 px-4 py-2.5 text-sm font-medium text-[var(--ea-text-muted)] bg-[var(--ea-surface-alt)] rounded-lg"
          >
            Starting...
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          title="Reset Drill"
          aria-label="Reset Drill"
          className="p-2.5 text-[var(--ea-text-secondary)] hover:text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
