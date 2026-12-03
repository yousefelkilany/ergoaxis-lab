import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { BiomechanicsView } from './components/BiomechanicsView';
import { ControlRail } from './components/ControlRail';
import { DailyOverviewView } from './components/DailyOverviewView';
import { DrillCanvas } from './components/DrillCanvas';
import { ProgressView } from './components/ProgressView';
import { SessionSummaryPanel } from './components/SessionSummaryPanel';
import { TelemetryStrip } from './components/TelemetryStrip';
import { ThemeBar } from './components/ThemeBar';
import { TopBar } from './components/TopBar';
import type {
  AppView,
  DailyCircuitStage,
  DrillConfig,
  DrillId,
  DrillRunState,
  LabStorage,
  LiveMetrics,
  SessionRecord,
} from './types/ergo';
import {
  createDefaultStorage,
  DRILL_CATALOG,
  loadLabStorage,
  recordSessionResult,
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

const INITIAL_METRICS: LiveMetrics = {
  accuracyPct: 100,
  speedPxPerSec: 0,
  lateralDriftPx: 0,
  throughputBitsPerSec: 0,
  hits: 0,
  misses: 0,
  currentStreak: 0,
  bestStreak: 0,
  liveTier: 2,
  liveSpeedFactor: 1.0,
  livePrecisionFactor: 1.0,
  statusTone: 'nominal',
  statusLabel: 'Ready',
  timeRemainingSec: 35,
  progressPct: 0,
  cursorX: 0,
  cursorY: 0,
  sparkline: [],
  subMetricLabel: 'Stage',
  subMetricValue: 'Standby',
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

  // Circuit vs. Freeplay state
  const [circuitModeActive, setCircuitModeActive] = useState(false);
  const [circuitStages, setCircuitStages] = useState<DailyCircuitStage[]>(() =>
    buildInitialStages(storage)
  );
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [circuitFinished, setCircuitFinished] = useState(false);

  const [config, setConfig] = useState<DrillConfig>(() => ({
    drillId: 'path',
    adaptiveMode: true,
    tier: storage.adaptiveTiers.path,
    durationSec: DRILL_CATALOG.path.defaultDurationSec,
    speedFactor: storage.adaptiveSpeedFactors.path ?? 1.0,
    precisionFactor: storage.adaptivePrecisionFactors.path ?? 1.0,
  }));

  const [runState, setRunState] = useState<DrillRunState>('idle');
  const [countdown, setCountdown] = useState(3);
  const [liveMetrics, setLiveMetrics] = useState<LiveMetrics>(INITIAL_METRICS);
  const [lastResult, setLastResult] = useState<{
    record: SessionRecord;
    isNewBest: boolean;
  } | null>(null);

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

  const handleNavigate = (view: AppView) => {
    if (runState === 'running' || runState === 'countdown') {
      setRunState('paused');
    }
    if (view === 'workout') {
      setCircuitModeActive(false);
      setCircuitFinished(false);
      setRunState('idle');
    } else if (view === 'studio') {
      setCircuitModeActive(false);
      setCircuitFinished(false);
      setRunState('idle');
    }
    setActiveView(view);
  };

  const handleStartDailyCircuit = () => {
    const freshStages = buildInitialStages(storage);
    const firstDrill = freshStages[0].drillId;
    setCircuitStages(freshStages);
    setActiveStageIdx(0);
    setCircuitFinished(false);
    setCircuitModeActive(true);
    setActiveView('workout');
    setConfig({
      drillId: firstDrill,
      adaptiveMode: true,
      tier: storage.adaptiveTiers[firstDrill],
      durationSec: freshStages[0].durationSec,
      speedFactor: storage.adaptiveSpeedFactors[firstDrill] ?? 1.0,
      precisionFactor: storage.adaptivePrecisionFactors[firstDrill] ?? 1.0,
    });
    setLastResult(null);
    setCountdown(3);
    setRunState('countdown');
  };

  const handleOpenFreeplayDrill = (drillId: DrillId) => {
    setCircuitModeActive(false);
    setCircuitFinished(false);
    setActiveView('studio');
    setRunState('idle');
    setLastResult(null);
    setConfig({
      drillId,
      adaptiveMode: true,
      tier: storage.adaptiveTiers[drillId],
      durationSec: DRILL_CATALOG[drillId].defaultDurationSec,
      speedFactor: storage.adaptiveSpeedFactors[drillId] ?? 1.0,
      precisionFactor: storage.adaptivePrecisionFactors[drillId] ?? 1.0,
    });
  };

  const handleSelectStudioDrill = (drillId: DrillId) => {
    setRunState('idle');
    setLastResult(null);
    setConfig((prev) => ({
      ...prev,
      drillId,
      tier: storage.adaptiveTiers[drillId],
      durationSec: DRILL_CATALOG[drillId].defaultDurationSec,
      speedFactor: storage.adaptiveSpeedFactors[drillId] ?? 1.0,
      precisionFactor: storage.adaptivePrecisionFactors[drillId] ?? 1.0,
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
      setConfig((prev) => ({
        ...prev,
        tier: nextStorage.adaptiveTiers[record.drillId],
        speedFactor: nextStorage.adaptiveSpeedFactors[record.drillId] ?? prev.speedFactor,
        precisionFactor:
          nextStorage.adaptivePrecisionFactors[record.drillId] ?? prev.precisionFactor,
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
    setActiveStageIdx(nextIdx);
    setConfig({
      drillId: nextDrill,
      adaptiveMode: true,
      tier: storage.adaptiveTiers[nextDrill],
      durationSec: circuitStages[nextIdx].durationSec,
      speedFactor: storage.adaptiveSpeedFactors[nextDrill] ?? 1.0,
      precisionFactor: storage.adaptivePrecisionFactors[nextDrill] ?? 1.0,
    });
    setLastResult(null);
    setCountdown(3);
    setRunState('countdown');
  };

  const handleChangeRadarAxes = (axes: DrillId[]) => {
    const clean = sanitizeSelectedRadarAxes(axes);
    setStorage((prev) => {
      const next = { ...prev, selectedRadarAxes: clean };
      saveLabStorage(next);
      return next;
    });
  };

  const handleResetAllData = () => {
    const fresh = createDefaultStorage();
    saveLabStorage(fresh);
    setStorage(fresh);
  };

  const showWorkspace =
    activeView === 'studio' || (activeView === 'workout' && circuitModeActive);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ea-bg)] text-[var(--ea-text)] transition-colors">
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        onStartDailyCircuit={handleStartDailyCircuit}
        circuitActive={circuitModeActive && !circuitFinished}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 pt-4 pb-6 space-y-3">
        <ThemeBar
          mode={themePrefs.mode}
          darkPalette={themePrefs.darkPalette}
          isDarkActive={themeTokens.isDark}
          onChangeMode={handleChangeThemeMode}
          onSelectDarkPalette={handleSelectDarkPalette}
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
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row gap-4 items-stretch">
              <ControlRail
                mode={circuitModeActive ? 'daily' : 'freeplay'}
                config={config}
                runState={runState}
                circuitStages={circuitModeActive ? circuitStages : undefined}
                activeStageIndex={activeStageIdx}
                onSelectDrill={handleSelectStudioDrill}
                onUpdateConfig={handleUpdateConfig}
                onStart={startCountdown}
                onPause={() => setRunState('paused')}
                onResume={() => setRunState('running')}
                onReset={() => {
                  setLastResult(null);
                  setRunState('idle');
                }}
              />

              {runState === 'summary' && lastResult ? (
                <div className="flex-1 min-h-[460px] lg:min-h-[540px] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] rounded-xl p-6 flex flex-col justify-center gap-6">
                  {circuitFinished && (
                    <div className="max-w-2xl mx-auto w-full bg-[var(--ea-ok-soft)] border border-[var(--ea-ok-border)] rounded-xl p-4 flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-[var(--ea-ok)] shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[var(--ea-text)]">
                          Daily 5-Stage Circuit Complete
                        </p>
                        <p className="text-xs text-[var(--ea-text-secondary)]">
                          Your daily streak is now {storage.dailyStreak} day
                          {storage.dailyStreak === 1 ? '' : 's'} and your adaptive tiers, tempo, and tightness have been calibrated.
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
                  onLiveMetrics={setLiveMetrics}
                  onComplete={handleDrillComplete}
                  onRequestStart={startCountdown}
                />
              )}
            </div>

            <TelemetryStrip metrics={liveMetrics} />
          </div>
        )}

        {activeView === 'biomechanics' && <BiomechanicsView />}

        {activeView === 'progress' && (
          <ProgressView
            storage={storage}
            onChangeRadarAxes={handleChangeRadarAxes}
            onResetAllData={handleResetAllData}
          />
        )}
      </main>
    </div>
  );
}
