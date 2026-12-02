import type { DrillId, DrillMetadata, LabStorage, SessionRecord } from '../types/ergo';

export const STORAGE_KEY = 'ergoaxis_lab_v1';

export const DRILL_CATALOG: Record<DrillId, DrillMetadata> = {
  path: {
    id: 'path',
    name: 'Path Following & Arc Control',
    shortName: 'Path Control',
    biomechanicalFocus: 'Forearm Sweep & Elbow Pivot',
    summary:
      'Trace smooth Bezier ribbons, S-curves, and hairpin turns inside a progressively narrowing corridor as the pacing guide accelerates.',
    instruction:
      'Keep your cursor inside the moving cobalt guide gate. Smooth forearm rotation keeps you centered on wide sweeps and tight turns.',
    primaryMetricLabel: 'Corridor Adherence',
    defaultDurationSec: 35,
  },
  dexterity: {
    id: 'dexterity',
    name: 'Speed-Precision Dexterity',
    shortName: 'Dexterity Burst',
    biomechanicalFocus: 'Fitts’s Law Micro-Aiming',
    summary:
      'Snap cleanly between shrinking targets across alternating horizontal and diagonal vectors to calibrate vertical grip reach.',
    instruction:
      'Click each highlighted target before its timer ring closes. Consecutive hits shrink target diameter and quicken spawn cadence.',
    primaryMetricLabel: 'Throughput (bits/s)',
    defaultDurationSec: 35,
  },
  stability: {
    id: 'stability',
    name: 'Click Stability (Anti-Drift)',
    shortName: 'Click Stability',
    biomechanicalFocus: 'Thumb Counter-Brace vs. Lateral Push',
    summary:
      'Measure and eliminate sideways cursor slip caused by pressing side-mounted left/right buttons inward toward the palm.',
    instruction:
      'Hold steady inside the target ring and click cleanly without sliding sideways. Brace gently with your thumb to keep drift under 2 px.',
    primaryMetricLabel: 'Mean Click Drift',
    defaultDurationSec: 30,
  },
  drag_lasso: {
    id: 'drag_lasso',
    name: 'Drag-and-Drop & Lasso Control',
    shortName: 'Drag & Lasso',
    biomechanicalFocus: 'Sustained Lateral Button Hold',
    summary:
      'Alternate between docking calibrated blocks along guided lanes and looping freehand lassos around target clusters.',
    instruction:
      'Hold left-click to guide blocks into docking bays or draw closed loops around blue nodes while avoiding amber hazard pins.',
    primaryMetricLabel: 'Lock & Loop Accuracy',
    defaultDurationSec: 40,
  },
  scroll_thumb: {
    id: 'scroll_thumb',
    name: 'Scroll-Wheel & Thumb Cadence',
    shortName: 'Scroll & Thumb',
    biomechanicalFocus: 'Index-Finger Indexing & Side Buttons',
    summary:
      'Align a precision vernier gauge to exact millimeter bands using controlled scroll ticks, then confirm with thumb or middle clicks.',
    instruction:
      'Scroll the mouse wheel to slide the gauge needle into the highlighted target band, then confirm using the prompted button (or Spacebar fallback).',
    primaryMetricLabel: 'Band Stop Precision',
    defaultDurationSec: 35,
  },
};

export const DAILY_CIRCUIT_ORDER: DrillId[] = [
  'path',
  'stability',
  'dexterity',
  'drag_lasso',
  'scroll_thumb',
];

export function createDefaultStorage(): LabStorage {
  return {
    version: 1,
    adaptiveTiers: {
      path: 2,
      dexterity: 2,
      stability: 2,
      drag_lasso: 2,
      scroll_thumb: 2,
    },
    personalBests: {},
    sessions: [],
    dailyStreak: 0,
    lastWorkoutDate: null,
    totalTrainingSeconds: 0,
    preferredDurationSec: 35,
  };
}

export function loadLabStorage(): LabStorage {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStorage();
    const parsed = JSON.parse(raw) as Partial<LabStorage>;
    const defaults = createDefaultStorage();
    const mergedTiers = { ...defaults.adaptiveTiers, ...(parsed.adaptiveTiers ?? {}) };
    (Object.keys(mergedTiers) as DrillId[]).forEach((id) => {
      const val = Number(mergedTiers[id]);
      mergedTiers[id] = Number.isFinite(val)
        ? Math.max(1, Math.min(10, Math.round(val)))
        : defaults.adaptiveTiers[id];
    });
    return {
      version: 1,
      adaptiveTiers: mergedTiers,
      personalBests: parsed.personalBests ?? {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      lastWorkoutDate: parsed.lastWorkoutDate ?? null,
      totalTrainingSeconds:
        typeof parsed.totalTrainingSeconds === 'number' ? parsed.totalTrainingSeconds : 0,
      preferredDurationSec:
        typeof parsed.preferredDurationSec === 'number'
          ? parsed.preferredDurationSec
          : defaults.preferredDurationSec,
    };
  } catch {
    return createDefaultStorage();
  }
}

export function saveLabStorage(data: LabStorage): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function recordSessionResult(
  prev: LabStorage,
  session: SessionRecord,
  adaptiveEnabled: boolean,
  completedDailyCircuit = false
): { nextStorage: LabStorage; isNewBest: boolean } {
  const existingBest = prev.personalBests[session.drillId];
  const isNewBest = !existingBest || session.score > existingBest.score;

  const savedSession: SessionRecord = {
    ...session,
    isPersonalBest: isNewBest,
  };

  const nextTiers = { ...prev.adaptiveTiers };
  if (adaptiveEnabled) {
    nextTiers[session.drillId] = Math.max(1, Math.min(10, Math.round(session.tierReached)));
  }

  let nextStreak = prev.dailyStreak;
  let nextLastDate = prev.lastWorkoutDate;

  if (completedDailyCircuit) {
    const today = getLocalDateKey();
    if (prev.lastWorkoutDate !== today) {
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = getLocalDateKey(yesterdayDate);
      nextStreak = prev.lastWorkoutDate === yesterday ? prev.dailyStreak + 1 : 1;
      nextLastDate = today;
    } else if (nextStreak === 0) {
      nextStreak = 1;
    }
  }

  const nextStorage: LabStorage = {
    ...prev,
    adaptiveTiers: nextTiers,
    personalBests: isNewBest
      ? { ...prev.personalBests, [session.drillId]: savedSession }
      : prev.personalBests,
    sessions: [savedSession, ...prev.sessions].slice(0, 120),
    dailyStreak: nextStreak,
    lastWorkoutDate: nextLastDate,
    totalTrainingSeconds: prev.totalTrainingSeconds + session.durationSec,
  };

  saveLabStorage(nextStorage);
  return { nextStorage, isNewBest };
}

export function exportSessionsAsCsv(sessions: SessionRecord[]): string {
  const headers = [
    'timestamp',
    'mode',
    'drill',
    'tier_start',
    'tier_reached',
    'tempo',
    'tightness',
    'score',
    'accuracy_pct',
    'avg_drift_px',
    'avg_speed_px_s',
    'throughput_bits_s',
    'duration_sec',
    'hits',
    'misses',
  ];
  const rows = sessions.map((s) =>
    [
      s.timestamp,
      s.mode,
      s.drillId,
      s.tierStart,
      s.tierReached,
      (s.speedFactor ?? 1).toFixed(1),
      (s.precisionFactor ?? 1).toFixed(1),
      s.score,
      s.accuracyPct.toFixed(1),
      s.avgDriftPx.toFixed(2),
      Math.round(s.avgSpeedPxPerSec),
      s.throughputBitsPerSec.toFixed(2),
      s.durationSec,
      s.hits,
      s.misses,
    ].join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
