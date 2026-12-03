import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Disc,
  Gamepad2,
  Mouse,
  MousePointer,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { BiomechanicsView } from './components/BiomechanicsView';
import { ControlRail } from './components/ControlRail';
import { DailyOverviewView } from './components/DailyOverviewView';
import { DrillCanvas } from './components/DrillCanvas';
import { DrillIcon } from './components/DrillIcon';
import { InfoTooltip } from './components/InfoTooltip';
import { ProgressView } from './components/ProgressView';
import { SessionSummaryPanel } from './components/SessionSummaryPanel';
import { ThemeBar } from './components/ThemeBar';
import { TopBar } from './components/TopBar';
import type {
  AppView,
  DailyCircuitStage,
  DrillConfig,
  DrillId,
  DrillRunState,
  InputProfileId,
  LabStorage,
  LiveMetrics,
  ProfileTrainingData,
  SessionRecord,
} from './types/ergo';
import {
  applyImportedProfileData,
  DRILL_CATALOG,
  getActiveProfileData,
  getSupportedDrillsForProfile,
  INPUT_PROFILE_CATALOG,
  INPUT_PROFILE_ORDER,
  loadLabStorage,
  recordSessionResult,
  resetActiveProfileData,
  sanitizeSelectedRadarAxes,
  saveLabStorage,
  selectSmartDailyCircuitDrills,
} from './utils/storage';
import {
  applyThemeToDocument,
  loadThemePrefs,
  resolveThemeTokens,
  saveThemePrefs,
  type DarkPaletteId,
  type ThemeMode,
  type ThemePrefs,
} from './utils/theme';

const NOOP_LIVE_METRICS = (_metrics: LiveMetrics) => {};

const PROFILE_ICONS: Record<InputProfileId, React.FC<{ className?: string }>> = {
  vertical_mouse: Mouse,
  standard_mouse: MousePointer,
  gyro_controller: Gamepad2,
  trackball_touch: Disc,
};

function buildInitialStages(storage: LabStorage): DailyCircuitStage[] {
  return selectSmartDailyCircuitDrills(storage).map((id, idx) => ({
    stageIndex: idx,
    drillId: id,
    durationSec: DRILL_CATALOG[id].defaultDurationSec,
    completed: false,
  }));
}

export default function App() {
  const [storage, setStorage] = useState<LabStorage>(() => loadLabStorage());
  const [activeView, setActiveView] = useState<AppView>('workout');
  const [themePrefs, setThemePrefs] = useState<ThemePrefs>(() => loadThemePrefs());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const themeTokens = resolveThemeTokens(themePrefs, systemPrefersDark);

  useEffect(() => {
    applyThemeToDocument(themeTokens);
    saveThemePrefs(themePrefs);
  }, [themeTokens, themePrefs]);

  const handleChangeThemeMode = (mode: ThemeMode) => {
    setThemePrefs((prev) => ({ ...prev, mode }));
  };

  const handleSelectDarkPalette = (darkPalette: DarkPaletteId) => {
    setThemePrefs({ mode: 'dark', darkPalette });
  };

  const activeProfile = getActiveProfileData(storage);
  const supportedDrills = getSupportedDrillsForProfile(storage.activeProfileId);

  // Circuit vs. Freeplay state
  const [circuitModeActive, setCircuitModeActive] = useState(false);
  const [circuitStages, setCircuitStages] = useState<DailyCircuitStage[]>(() =>
    buildInitialStages(storage)
  );
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [circuitFinished, setCircuitFinished] = useState(false);

  const [config, setConfig] = useState<DrillConfig>(() => {
    const firstId = supportedDrills[0] ?? 'path';
    return {
      drillId: firstId,
      adaptiveMode: true,
      tier: activeProfile.adaptiveTiers[firstId],
      durationSec: DRILL_CATALOG[firstId].defaultDurationSec,
      speedFactor: activeProfile.adaptiveSpeedFactors[firstId] ?? 1.0,
      precisionFactor: activeProfile.adaptivePrecisionFactors[firstId] ?? 1.0,
    };
  });

  const [runState, setRunState] = useState<DrillRunState>('idle');
  const [countdown, setCountdown] = useState(3);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [lastResult, setLastResult] = useState<{
    record: SessionRecord;
    isNewBest: boolean;
  } | null>(null);

  // Auto-collapse the mobile/tablet settings drawer when a drill starts running
  useEffect(() => {
    if (runState === 'running' || runState === 'countdown') {
      setMobileControlsOpen(false);
    }
  }, [runState]);

  // Countdown tick effect
  useEffect(() => {
    if (runState !== 'countdown') return;
    if (countdown <= 1) {
      const t = window.setTimeout(() => {
        setRunState('running');
      }, 650);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      setCountdown((c) => c - 1);
    }, 650);
    return () => window.clearTimeout(t);
  }, [runState, countdown]);

  const startCountdown = () => {
    setLastResult(null);
    setCountdown(3);
    setRunState('countdown');
  };

  const handleSelectProfile = (profileId: InputProfileId) => {
    if (runState === 'running' || runState === 'countdown') return;
    if (profileId === storage.activeProfileId) return;

    const nextStorage: LabStorage = {
      ...storage,
      activeProfileId: profileId,
    };
    saveLabStorage(nextStorage);
    setStorage(nextStorage);

    const nextSupported = getSupportedDrillsForProfile(profileId);
    const nextProfile = getActiveProfileData(nextStorage);
    const nextDrillId = nextSupported.includes(config.drillId)
      ? config.drillId
      : nextSupported[0] ?? 'path';

    setCircuitModeActive(false);
    setCircuitFinished(false);
    setCircuitStages(buildInitialStages(nextStorage));
    setActiveStageIdx(0);
    setRunState('idle');
    setLastResult(null);
    setConfig((prev) => ({
      ...prev,
      drillId: nextDrillId,
      tier: nextProfile.adaptiveTiers[nextDrillId],
      durationSec: DRILL_CATALOG[nextDrillId].defaultDurationSec,
      speedFactor: nextProfile.adaptiveSpeedFactors[nextDrillId] ?? 1.0,
      precisionFactor: nextProfile.adaptivePrecisionFactors[nextDrillId] ?? 1.0,
    }));
  };

  const handleNavigate = (view: AppView) => {
    if (runState === 'running' || runState === 'countdown') {
      setRunState('paused');
    }
    if (view === 'workout' || view === 'studio') {
      setCircuitModeActive(false);
      setCircuitFinished(false);
      setRunState('idle');
    }
    setActiveView(view);
  };

  const handleStartDailyCircuit = () => {
    const freshStages = buildInitialStages(storage);
    const firstDrill = freshStages[0].drillId;
    const profile = getActiveProfileData(storage);
    setCircuitStages(freshStages);
    setActiveStageIdx(0);
    setCircuitFinished(false);
    setCircuitModeActive(true);
    setActiveView('workout');
    setConfig({
      drillId: firstDrill,
      adaptiveMode: true,
      tier: profile.adaptiveTiers[firstDrill],
      durationSec: freshStages[0].durationSec,
      speedFactor: profile.adaptiveSpeedFactors[firstDrill] ?? 1.0,
      precisionFactor: profile.adaptivePrecisionFactors[firstDrill] ?? 1.0,
    });
    setLastResult(null);
    setCountdown(3);
    setRunState('countdown');
  };

  const handleOpenFreeplayDrill = (drillId: DrillId) => {
    const profile = getActiveProfileData(storage);
    const safeDrill = supportedDrills.includes(drillId)
      ? drillId
      : supportedDrills[0] ?? 'path';
    setCircuitModeActive(false);
    setCircuitFinished(false);
    setActiveView('studio');
    setRunState('idle');
    setLastResult(null);
    setConfig({
      drillId: safeDrill,
      adaptiveMode: true,
      tier: profile.adaptiveTiers[safeDrill],
      durationSec: DRILL_CATALOG[safeDrill].defaultDurationSec,
      speedFactor: profile.adaptiveSpeedFactors[safeDrill] ?? 1.0,
      precisionFactor: profile.adaptivePrecisionFactors[safeDrill] ?? 1.0,
    });
  };

  const handleSelectStudioDrill = (drillId: DrillId) => {
    const profile = getActiveProfileData(storage);
    setRunState('idle');
    setLastResult(null);
    setConfig((prev) => ({
      ...prev,
      drillId,
      tier: profile.adaptiveTiers[drillId],
      durationSec: DRILL_CATALOG[drillId].defaultDurationSec,
      speedFactor: profile.adaptiveSpeedFactors[drillId] ?? 1.0,
      precisionFactor: profile.adaptivePrecisionFactors[drillId] ?? 1.0,
    }));
  };

  const handleUpdateConfig = (partial: Partial<DrillConfig>) => {
    setConfig((prev) => ({ ...prev, ...partial }));
  };

  const handleDrillComplete = (record: SessionRecord) => {
    const isFinalDailyStage =
      circuitModeActive && activeStageIdx === circuitStages.length - 1;

    const { nextStorage, isNewBest } = recordSessionResult(
      storage,
      record,
      config.adaptiveMode,
      isFinalDailyStage
    );
    setStorage(nextStorage);
    setLastResult({ record, isNewBest });

    if (circuitModeActive) {
      setCircuitStages((prev) =>
        prev.map((st, idx) =>
          idx === activeStageIdx ? { ...st, completed: true, result: record } : st
        )
      );
      if (isFinalDailyStage) {
        setCircuitFinished(true);
      }
    } else if (config.adaptiveMode) {
      const nextProfile = getActiveProfileData(nextStorage);
      setConfig((prev) => ({
        ...prev,
        tier: nextProfile.adaptiveTiers[record.drillId],
        speedFactor: nextProfile.adaptiveSpeedFactors[record.drillId] ?? prev.speedFactor,
        precisionFactor:
          nextProfile.adaptivePrecisionFactors[record.drillId] ?? prev.precisionFactor,
      }));
    }

    setRunState('summary');
  };

  const handleAdvanceCircuitStage = () => {
    const nextIdx = activeStageIdx + 1;
    if (nextIdx >= circuitStages.length) {
      setCircuitFinished(true);
      return;
    }
    const nextDrill = circuitStages[nextIdx].drillId;
    const profile = getActiveProfileData(storage);
    setActiveStageIdx(nextIdx);
    setConfig({
      drillId: nextDrill,
      adaptiveMode: true,
      tier: profile.adaptiveTiers[nextDrill],
      durationSec: circuitStages[nextIdx].durationSec,
      speedFactor: profile.adaptiveSpeedFactors[nextDrill] ?? 1.0,
      precisionFactor: profile.adaptivePrecisionFactors[nextDrill] ?? 1.0,
    });
    setLastResult(null);
    setCountdown(3);
    setRunState('countdown');
  };

  const handleChangeRadarAxes = (axes: DrillId[]) => {
    const clean = sanitizeSelectedRadarAxes(axes, supportedDrills);
    setStorage((prev) => {
      const curProfile = getActiveProfileData(prev);
      const next: LabStorage = {
        ...prev,
        profiles: {
          ...prev.profiles,
          [prev.activeProfileId]: {
            ...curProfile,
            selectedRadarAxes: clean,
          },
        },
      };
      saveLabStorage(next);
      return next;
    });
  };

  const handleResetProfileData = () => {
    const next = resetActiveProfileData(storage);
    setStorage(next);
    setCircuitStages(buildInitialStages(next));
    const nextProfile = getActiveProfileData(next);
    setConfig((prev) => ({
      ...prev,
      tier: nextProfile.adaptiveTiers[prev.drillId],
      speedFactor: nextProfile.adaptiveSpeedFactors[prev.drillId] ?? 1.0,
      precisionFactor: nextProfile.adaptivePrecisionFactors[prev.drillId] ?? 1.0,
    }));
  };

  const handleImportProfileData = (importedData: ProfileTrainingData) => {
    const next = applyImportedProfileData(storage, importedData);
    setStorage(next);
    setCircuitModeActive(false);
    setCircuitFinished(false);
    setCircuitStages(buildInitialStages(next));
    setActiveStageIdx(0);
    const nextProfile = getActiveProfileData(next);
    setConfig((prev) => ({
      ...prev,
      tier: nextProfile.adaptiveTiers[prev.drillId],
      speedFactor: nextProfile.adaptiveSpeedFactors[prev.drillId] ?? 1.0,
      precisionFactor: nextProfile.adaptivePrecisionFactors[prev.drillId] ?? 1.0,
    }));
  };

  const showWorkspace =
    activeView === 'studio' || (activeView === 'workout' && circuitModeActive);
  const isRunLocked = runState === 'running' || runState === 'countdown';

  const profileSwitcher = (
    <div
      role="group"
      aria-label="Pointer input profile"
      className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
    >
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ea-text-muted)] mr-1 shrink-0">
        <span className="hidden md:inline">Input Profile</span>
        <InfoTooltip
          title="Input Profile Optimization"
          description="Each device profile isolates calibration tiers, streaks, and hardware-specific drills to match how your wrist, forearm, or thumb stabilizes clicks."
          align="left"
          widthClass="sm:w-64"
        />
      </span>
      {INPUT_PROFILE_ORDER.map((pid) => {
        const meta = INPUT_PROFILE_CATALOG[pid];
        const Icon = PROFILE_ICONS[pid];
        const active = storage.activeProfileId === pid;
        return (
          <button
            key={pid}
            type="button"
            disabled={isRunLocked}
            onClick={() => handleSelectProfile(pid)}
            title={`${meta.label} — ${meta.ergonomicFocus}`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              active
                ? 'bg-[var(--ea-accent-soft)] text-[var(--ea-text)] border-[var(--ea-accent-border)]'
                : 'bg-[var(--ea-surface)] text-[var(--ea-text-secondary)] border-[var(--ea-border)] hover:text-[var(--ea-text)]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{meta.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ea-bg)] text-[var(--ea-text)] transition-colors">
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        onStartDailyCircuit={handleStartDailyCircuit}
        circuitActive={circuitModeActive && !circuitFinished}
        hideMobileTabBar={showWorkspace && isRunLocked}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 pt-2.5 pb-20 md:pb-3 space-y-2.5">
        <ThemeBar
          mode={themePrefs.mode}
          darkPalette={themePrefs.darkPalette}
          isDarkActive={themeTokens.isDark}
          onChangeMode={handleChangeThemeMode}
          onSelectDarkPalette={handleSelectDarkPalette}
          leftContent={profileSwitcher}
        />

        {activeView === 'workout' && !circuitModeActive && (
          <DailyOverviewView
            storage={storage}
            onStartDailyCircuit={handleStartDailyCircuit}
            onOpenFreeplayDrill={handleOpenFreeplayDrill}
            onChangeRadarAxes={handleChangeRadarAxes}
          />
        )}

        {showWorkspace && (
          <div className="flex flex-col lg:flex-row gap-2.5 lg:gap-3 items-stretch lg:h-[calc(100dvh-110px)] lg:min-h-[420px]">
            {/* Small-Screen Compact Workspace Bar + Quick Actions */}
            <div className="lg:hidden bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileControlsOpen((v) => !v)}
                aria-expanded={mobileControlsOpen}
                className="inline-flex items-center gap-2 min-w-0 text-left cursor-pointer py-1"
              >
                <DrillIcon
                  drillId={config.drillId}
                  className="w-4 h-4 text-[var(--ea-accent)] shrink-0"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-[var(--ea-text)] truncate">
                    {DRILL_CATALOG[config.drillId].shortName}
                  </span>
                  <span className="block text-[10px] font-mono tabular-nums text-[var(--ea-text-muted)] truncate">
                    T{config.tier} · {config.speedFactor.toFixed(1)}x / {config.precisionFactor.toFixed(1)}x · {config.durationSec}s
                  </span>
                </span>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileControlsOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    mobileControlsOpen
                      ? 'bg-[var(--ea-accent-soft)] border-[var(--ea-accent-border)] text-[var(--ea-text)]'
                      : 'bg-[var(--ea-surface-alt)] border-[var(--ea-border)] text-[var(--ea-text-secondary)]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Drills</span>
                  {mobileControlsOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {runState === 'idle' || runState === 'summary' ? (
                  <button
                    type="button"
                    onClick={startCountdown}
                    aria-label="Start Drill"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] rounded-lg cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start</span>
                  </button>
                ) : runState === 'running' ? (
                  <button
                    type="button"
                    onClick={() => setRunState('paused')}
                    aria-label="Pause Drill"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-lg cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </button>
                ) : runState === 'paused' ? (
                  <button
                    type="button"
                    onClick={() => setRunState('running')}
                    aria-label="Resume Drill"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] rounded-lg cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Resume</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    setLastResult(null);
                    setRunState('idle');
                  }}
                  aria-label="Reset Drill"
                  className="p-1.5 text-[var(--ea-text-secondary)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className={mobileControlsOpen ? 'block lg:h-full' : 'hidden lg:block lg:h-full'}>
              <ControlRail
                mode={circuitModeActive ? 'daily' : 'freeplay'}
                config={config}
                runState={runState}
                supportedDrills={supportedDrills}
                circuitStages={circuitModeActive ? circuitStages : undefined}
                activeStageIndex={activeStageIdx}
                onSelectDrill={(id) => {
                  handleSelectStudioDrill(id);
                  setMobileControlsOpen(false);
                }}
                onUpdateConfig={handleUpdateConfig}
                onStart={startCountdown}
                onPause={() => setRunState('paused')}
                onResume={() => setRunState('running')}
                onReset={() => {
                  setLastResult(null);
                  setRunState('idle');
                }}
              />
            </div>

            {runState === 'summary' && lastResult ? (
              <div className="flex-1 lg:h-full min-h-[300px] overflow-y-auto bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-xl p-3.5 sm:p-5 flex flex-col justify-center gap-4">
                {circuitFinished && (
                  <div className="max-w-2xl mx-auto w-full bg-[var(--ea-ok-soft)] border border-[var(--ea-ok-border)] rounded-xl p-3.5 sm:p-4 flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[var(--ea-ok)] shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--ea-text)]">
                        Daily {circuitStages.length}-Stage Circuit Complete
                      </p>
                      <p className="text-xs text-[var(--ea-text-secondary)]">
                        {INPUT_PROFILE_CATALOG[storage.activeProfileId].label} streak is now {activeProfile.dailyStreak} day
                        {activeProfile.dailyStreak === 1 ? '' : 's'} and your adaptive tiers, tempo, and tightness have been calibrated.
                      </p>
                    </div>
                  </div>
                )}

                <SessionSummaryPanel
                  record={lastResult.record}
                  isNewBest={lastResult.isNewBest}
                  isDailyCircuit={circuitModeActive}
                  hasNextStage={
                    circuitModeActive && activeStageIdx < circuitStages.length - 1
                  }
                  onNextStage={handleAdvanceCircuitStage}
                  onRetry={startCountdown}
                  onViewProgress={() => {
                    setCircuitModeActive(false);
                    setRunState('idle');
                    setActiveView('progress');
                  }}
                />
              </div>
            ) : (
              <DrillCanvas
                config={config}
                runState={runState}
                mode={circuitModeActive ? 'daily' : 'freeplay'}
                countdownValue={countdown}
                themeTokens={themeTokens}
                onLiveMetrics={NOOP_LIVE_METRICS}
                onComplete={handleDrillComplete}
                onRequestStart={startCountdown}
              />
            )}

            <p className="lg:hidden text-[11px] text-center text-[var(--ea-text-muted)] px-2">
              Compact viewport mode active · Desktop pointer or tablet mouse recommended for full sweep range.
            </p>
          </div>
        )}

        {activeView === 'biomechanics' && (
          <BiomechanicsView
            activeProfileId={storage.activeProfileId}
            onSelectProfile={handleSelectProfile}
          />
        )}

        {activeView === 'progress' && (
          <ProgressView
            storage={storage}
            onChangeRadarAxes={handleChangeRadarAxes}
            onResetProfileData={handleResetProfileData}
            onImportProfileData={handleImportProfileData}
          />
        )}
      </main>
    </div>
  );
}
