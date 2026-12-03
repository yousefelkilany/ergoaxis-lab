import type {
  AxisCalibration,
  DrillId,
  DrillMetadata,
  InputProfileId,
  InputProfileMetadata,
  LabStorage,
  ProfileTrainingData,
  SessionRecord,
} from '../types/ergo';

export const STORAGE_KEY = 'ergoaxis_lab_v1';

export const MIN_TEMPO_FACTOR = 0.5;
export const MAX_TEMPO_FACTOR = 2.0;
export const MIN_TIGHTNESS_FACTOR = 0.5;
export const MAX_TIGHTNESS_FACTOR = 2.0;
export const MAX_EFFECTIVE_TIER = 10 * Math.sqrt(MAX_TEMPO_FACTOR * MAX_TIGHTNESS_FACTOR); // 20.0
export const DAILY_CIRCUIT_SIZE = 5;
export const MIN_RADAR_AXES = 3;

export const ALL_DRILL_ORDER: DrillId[] = [
  'path',
  'pursuit',
  'dexterity',
  'double_tap',
  'stability',
  'micro_slot',
  'drag_lasso',
  'scroll_thumb',
];

export const INPUT_PROFILE_ORDER: InputProfileId[] = [
  'vertical_mouse',
  'standard_mouse',
  'gyro_controller',
  'trackball_touch',
];

export const INPUT_PROFILE_CATALOG: Record<InputProfileId, InputProfileMetadata> = {
  vertical_mouse: {
    id: 'vertical_mouse',
    label: 'Vertical Mouse',
    shortLabel: 'Vertical',
    ergonomicFocus: 'Handshake grip, elbow sweep & thumb counter-brace',
    supportedDrills: [...ALL_DRILL_ORDER],
  },
  standard_mouse: {
    id: 'standard_mouse',
    label: 'Standard Mouse',
    shortLabel: 'Mouse',
    ergonomicFocus: 'Palm/claw wrist glide, vertical click lock & wheel indexing',
    supportedDrills: [...ALL_DRILL_ORDER],
  },
  gyro_controller: {
    id: 'gyro_controller',
    label: 'Gyro Controller',
    shortLabel: 'Gyro',
    ergonomicFocus: 'Dual-wrist gyro pitch stability, trigger anti-dip & tracking',
    supportedDrills: [
      'path',
      'pursuit',
      'dexterity',
      'double_tap',
      'stability',
      'micro_slot',
      'drag_lasso',
    ],
  },
  trackball_touch: {
    id: 'trackball_touch',
    label: 'Trackball / Touch',
    shortLabel: 'Track/Touch',
    ergonomicFocus: 'Stiction breakaway, surface-lift sweeps & isolated tap lock',
    supportedDrills: [
      'path',
      'pursuit',
      'dexterity',
      'double_tap',
      'stability',
      'micro_slot',
      'drag_lasso',
    ],
  },
};

export function getSupportedDrillsForProfile(profileId: InputProfileId): DrillId[] {
  return INPUT_PROFILE_CATALOG[profileId]?.supportedDrills ?? [...ALL_DRILL_ORDER];
}

export function clampTempoFactor(val: number): number {
  const clamped = Math.max(MIN_TEMPO_FACTOR, Math.min(MAX_TEMPO_FACTOR, val));
  return Number(clamped.toFixed(1));
}

export function clampTightnessFactor(val: number): number {
  const clamped = Math.max(MIN_TIGHTNESS_FACTOR, Math.min(MAX_TIGHTNESS_FACTOR, val));
  return Number(clamped.toFixed(1));
}

export function calculateEffectiveTier(
  tier: number,
  speedFactor = 1.0,
  precisionFactor = 1.0
): number {
  const clampedTier = Math.max(0, Math.min(10, tier));
  const tempo = Math.max(MIN_TEMPO_FACTOR, Math.min(MAX_TEMPO_FACTOR, speedFactor));
  const tightness = Math.max(
    MIN_TIGHTNESS_FACTOR,
    Math.min(MAX_TIGHTNESS_FACTOR, precisionFactor)
  );
  return clampedTier * Math.sqrt(tempo * tightness);
}

export function calculateSkillMasteryPct(
  tier: number,
  speedFactor = 1.0,
  precisionFactor = 1.0
): number {
  const effective = calculateEffectiveTier(tier, speedFactor, precisionFactor);
  return Number(
    Math.max(0, Math.min(100, (effective / MAX_EFFECTIVE_TIER) * 100)).toFixed(1)
  );
}

export function getMinPassHits(drillId: DrillId, durationSec: number): number {
  if (drillId === 'path' || drillId === 'pursuit') return 0;
  if (drillId === 'drag_lasso' || drillId === 'scroll_thumb') {
    return Math.max(2, Math.floor(durationSec / 15));
  }
  if (drillId === 'micro_slot') {
    return Math.max(2, Math.floor(durationSec / 14));
  }
  if (drillId === 'double_tap') {
    return Math.max(3, Math.floor(durationSec / 11));
  }
  return Math.max(3, Math.floor(durationSec / 10));
}

export function isSessionQualifiedPass(session: SessionRecord): boolean {
  if (typeof session.passed === 'boolean') {
    return session.passed;
  }
  if (session.score <= 0) return false;
  if (session.drillId === 'path' || session.drillId === 'pursuit') {
    return session.accuracyPct >= 55;
  }
  const minHits = getMinPassHits(session.drillId, session.durationSec);
  return session.hits >= minHits && session.accuracyPct >= 50;
}

export function getAxisMasteryMap(
  calibrations: Record<DrillId, AxisCalibration>
): Record<DrillId, number> {
  return {
    path: calibrations.path?.masteryPct ?? 0,
    pursuit: calibrations.pursuit?.masteryPct ?? 0,
    dexterity: calibrations.dexterity?.masteryPct ?? 0,
    double_tap: calibrations.double_tap?.masteryPct ?? 0,
    stability: calibrations.stability?.masteryPct ?? 0,
    micro_slot: calibrations.micro_slot?.masteryPct ?? 0,
    drag_lasso: calibrations.drag_lasso?.masteryPct ?? 0,
    scroll_thumb: calibrations.scroll_thumb?.masteryPct ?? 0,
  };
}

export function getPolygonShapeLabel(axisCount: number): string {
  switch (axisCount) {
    case 3:
      return 'Triangle';
    case 4:
      return 'Square';
    case 5:
      return 'Pentagon';
    case 6:
      return 'Hexagon';
    case 7:
      return 'Heptagon';
    case 8:
      return 'Octagon';
    default:
      return `${axisCount}-Axis`;
  }
}

export function sanitizeSelectedRadarAxes(
  input: unknown,
  allowedDrills: DrillId[] = ALL_DRILL_ORDER
): DrillId[] {
  const allowedSet = new Set(allowedDrills);
  if (!Array.isArray(input)) {
    return [...allowedDrills];
  }
  const picked = new Set(
    input.filter((id): id is DrillId => allowedSet.has(id as DrillId))
  );
  const ordered = allowedDrills.filter((id) => picked.has(id));
  return ordered.length >= MIN_RADAR_AXES ? ordered : [...allowedDrills];
}

export function getActiveProfileData(storage: LabStorage): ProfileTrainingData {
  return (
    storage.profiles[storage.activeProfileId] ??
    storage.profiles.vertical_mouse
  );
}

export function selectSmartDailyCircuitDrills(storage: LabStorage): DrillId[] {
  const supported = getSupportedDrillsForProfile(storage.activeProfileId);
  const profileData = getActiveProfileData(storage);

  const lastTrainedAt: Record<DrillId, number> = {
    path: 0,
    pursuit: 0,
    dexterity: 0,
    double_tap: 0,
    stability: 0,
    micro_slot: 0,
    drag_lasso: 0,
    scroll_thumb: 0,
  };

  for (const session of profileData.sessions) {
    if (!(session.drillId in lastTrainedAt)) continue;
    const ts = Date.parse(session.timestamp);
    if (Number.isFinite(ts) && ts > lastTrainedAt[session.drillId]) {
      lastTrainedAt[session.drillId] = ts;
    }
  }

  const prioritized = [...supported].sort((a, b) => {
    const masteryA = profileData.axisCalibrations[a]?.masteryPct ?? 0;
    const masteryB = profileData.axisCalibrations[b]?.masteryPct ?? 0;
    if (Math.abs(masteryA - masteryB) >= 0.1) {
      return masteryA - masteryB;
    }
    const timeA = lastTrainedAt[a];
    const timeB = lastTrainedAt[b];
    if (timeA !== timeB) {
      return timeA - timeB;
    }
    return supported.indexOf(a) - supported.indexOf(b);
  });

  const selected = prioritized.slice(0, Math.min(DAILY_CIRCUIT_SIZE, supported.length));
  return selected.sort((a, b) => supported.indexOf(a) - supported.indexOf(b));
}

export const DRILL_CATALOG: Record<DrillId, DrillMetadata> = {
  path: {
    id: 'path',
    name: 'Path Following & Arc Control',
    shortName: 'Path Control',
    biomechanicalFocus: 'Smooth Sweep & Arc Control',
    focusKeywords: ['precision', 'stability', 'tracking', 'sweep', 'arc', 'corridor', 'smooth', 'forearm'],
    summary:
      'Trace smooth Bezier ribbons, S-curves, and hairpin turns inside a progressively narrowing corridor as the pacing guide accelerates.',
    instruction:
      'Keep your cursor inside the moving cobalt guide gate across wide sweeps and tight turns.',
    primaryMetricLabel: 'Corridor Adherence',
    defaultDurationSec: 35,
  },
  pursuit: {
    id: 'pursuit',
    name: 'Moving Target Pursuit',
    shortName: 'Target Pursuit',
    biomechanicalFocus: 'Continuous Motion Glide',
    focusKeywords: ['speed', 'tracking', 'precision', 'glide', 'smooth', 'continuous', 'pursuit'],
    summary:
      'Track a smoothly gliding target across curved trajectories to master low-friction continuous pointer motion without jerky micro-corrections.',
    instruction:
      'Keep your pointer locked inside the moving tracking ring across speed shifts and arc reversals.',
    primaryMetricLabel: 'Time-on-Target',
    defaultDurationSec: 35,
  },
  dexterity: {
    id: 'dexterity',
    name: 'Speed-Precision Dexterity',
    shortName: 'Dexterity Burst',
    biomechanicalFocus: 'Fitts’s Law Micro-Aiming',
    focusKeywords: ['speed', 'precision', 'aim', 'flick', 'fitts', 'throughput', 'burst'],
    summary:
      'Snap cleanly between shrinking targets across alternating horizontal and diagonal vectors to calibrate fast acquisition reach.',
    instruction:
      'Click each highlighted target before its timer ring closes.',
    primaryMetricLabel: 'Throughput (bits/s)',
    defaultDurationSec: 35,
  },
  double_tap: {
    id: 'double_tap',
    name: 'Rapid Double-Tap Cadence',
    shortName: 'Double-Tap',
    biomechanicalFocus: 'Dual-Actuation Stabilization',
    focusKeywords: ['speed', 'stability', 'precision', 'cadence', 'double', 'click', 'tap', 'burst'],
    summary:
      'Deliver crisp double-clicks inside tight targets without letting the second actuation push your pointer sideways.',
    instruction:
      'Click twice rapidly inside the ring within the cadence window while keeping tap-to-tap slip low.',
    primaryMetricLabel: 'Dual-Tap Lock',
    defaultDurationSec: 30,
  },
  stability: {
    id: 'stability',
    name: 'Click Stability (Anti-Drift)',
    shortName: 'Click Stability',
    biomechanicalFocus: 'Actuation Counter-Brace',
    focusKeywords: ['stability', 'precision', 'anti-drift', 'click', 'brace', 'thumb', 'hold'],
    summary:
      'Measure and eliminate pointer slip caused by pressing buttons or triggers during target lock.',
    instruction:
      'Hold steady inside the target ring and click cleanly without sliding past the drift threshold.',
    primaryMetricLabel: 'Mean Click Drift',
    defaultDurationSec: 30,
  },
  micro_slot: {
    id: 'micro_slot',
    name: 'Fine UI Slotting & Micro-Nudge',
    shortName: 'Fine Slotting',
    biomechanicalFocus: 'Stiction Breakaway & Release Lock',
    focusKeywords: ['precision', 'stability', 'micro', 'nudge', 'slot', 'stiction', 'alignment'],
    summary:
      'Slide calibrated precision handles into tight millimeter UI notches between bumper rails without overshooting or slipping on release.',
    instruction:
      'Drag the handle chip smoothly into the notch and release when ALIGNED before touching red bumpers.',
    primaryMetricLabel: 'Slot Alignment',
    defaultDurationSec: 35,
  },
  drag_lasso: {
    id: 'drag_lasso',
    name: 'Drag-and-Drop & Lasso Control',
    shortName: 'Drag & Lasso',
    biomechanicalFocus: 'Sustained Hold & Trace',
    focusKeywords: ['stability', 'precision', 'drag', 'lasso', 'hold', 'loop', 'trace'],
    summary:
      'Alternate between docking calibrated blocks along guided lanes and looping freehand lassos around target clusters.',
    instruction:
      'Hold primary button to dock blocks or draw closed loops around blue nodes while avoiding amber hazards.',
    primaryMetricLabel: 'Lock & Loop Accuracy',
    defaultDurationSec: 40,
  },
  scroll_thumb: {
    id: 'scroll_thumb',
    name: 'Scroll-Wheel & Thumb Cadence',
    shortName: 'Scroll & Thumb',
    biomechanicalFocus: 'Wheel Indexing & Side Buttons',
    focusKeywords: ['precision', 'speed', 'scroll', 'wheel', 'thumb', 'cadence', 'index'],
    summary:
      'Align a precision vernier gauge to exact millimeter bands using controlled scroll ticks, then confirm with thumb or middle clicks.',
    instruction:
      'Scroll the wheel to slide the needle into the highlighted band, then confirm using the prompted button.',
    primaryMetricLabel: 'Band Stop Precision',
    defaultDurationSec: 35,
  },
};

export function matchesDrillSearch(drillId: DrillId, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const meta = DRILL_CATALOG[drillId];
  if (!meta) return false;
  const haystack = [
    meta.name,
    meta.shortName,
    meta.biomechanicalFocus,
    meta.primaryMetricLabel,
    meta.summary,
    ...meta.focusKeywords,
  ]
    .join(' ')
    .toLowerCase();
  return q.split(/\s+/).every((token) => haystack.includes(token));
}

function createEmptyCalibration(): AxisCalibration {
  return {
    masteryPct: 0,
    tier: 0,
    speedFactor: 1.0,
    precisionFactor: 1.0,
  };
}

function createDefaultTierMap(): Record<DrillId, number> {
  return {
    path: 2,
    pursuit: 2,
    dexterity: 2,
    double_tap: 2,
    stability: 2,
    micro_slot: 2,
    drag_lasso: 2,
    scroll_thumb: 2,
  };
}

function createDefaultFactorMap(): Record<DrillId, number> {
  return {
    path: 1.0,
    pursuit: 1.0,
    dexterity: 1.0,
    double_tap: 1.0,
    stability: 1.0,
    micro_slot: 1.0,
    drag_lasso: 1.0,
    scroll_thumb: 1.0,
  };
}

function createDefaultCalibrationMap(): Record<DrillId, AxisCalibration> {
  return {
    path: createEmptyCalibration(),
    pursuit: createEmptyCalibration(),
    dexterity: createEmptyCalibration(),
    double_tap: createEmptyCalibration(),
    stability: createEmptyCalibration(),
    micro_slot: createEmptyCalibration(),
    drag_lasso: createEmptyCalibration(),
    scroll_thumb: createEmptyCalibration(),
  };
}

export function createDefaultProfileData(
  profileId: InputProfileId = 'vertical_mouse'
): ProfileTrainingData {
  return {
    adaptiveTiers: createDefaultTierMap(),
    adaptiveSpeedFactors: createDefaultFactorMap(),
    adaptivePrecisionFactors: createDefaultFactorMap(),
    axisCalibrations: createDefaultCalibrationMap(),
    personalBests: {},
    sessions: [],
    dailyStreak: 0,
    lastWorkoutDate: null,
    totalTrainingSeconds: 0,
    preferredDurationSec: 35,
    selectedRadarAxes: [...getSupportedDrillsForProfile(profileId)],
  };
}

export function createDefaultStorage(): LabStorage {
  return {
    version: 5,
    activeProfileId: 'vertical_mouse',
    profiles: {
      vertical_mouse: createDefaultProfileData('vertical_mouse'),
      standard_mouse: createDefaultProfileData('standard_mouse'),
      gyro_controller: createDefaultProfileData('gyro_controller'),
      trackball_touch: createDefaultProfileData('trackball_touch'),
    },
  };
}

function buildCalibrationsFromSessions(
  sessions: SessionRecord[],
  personalBests: Partial<Record<DrillId, SessionRecord>>
): Record<DrillId, AxisCalibration> {
  const cal = createDefaultCalibrationMap();

  const candidates = [...sessions];
  (Object.values(personalBests) as (SessionRecord | undefined)[]).forEach((b) => {
    if (b) candidates.push(b);
  });

  candidates.forEach((s) => {
    if (!(s.drillId in cal)) return;
    if (!isSessionQualifiedPass(s)) return;
    const tempo = s.speedFactor ?? 1.0;
    const tightness = s.precisionFactor ?? 1.0;
    const masteryPct = calculateSkillMasteryPct(s.tierReached, tempo, tightness);
    if (masteryPct > cal[s.drillId].masteryPct) {
      cal[s.drillId] = {
        masteryPct,
        tier: Number(s.tierReached.toFixed(1)),
        speedFactor: Number(tempo.toFixed(1)),
        precisionFactor: Number(tightness.toFixed(1)),
      };
    }
  });

  return cal;
}

function normalizeProfileData(
  raw: Partial<ProfileTrainingData> | undefined,
  profileId: InputProfileId,
  forceRecalcCalibrations: boolean
): ProfileTrainingData {
  const defaults = createDefaultProfileData(profileId);
  if (!raw) return defaults;

  const supported = getSupportedDrillsForProfile(profileId);
  const mergedTiers = { ...defaults.adaptiveTiers, ...(raw.adaptiveTiers ?? {}) };
  const mergedSpeedFactors = {
    ...defaults.adaptiveSpeedFactors,
    ...(raw.adaptiveSpeedFactors ?? {}),
  };
  const mergedPrecisionFactors = {
    ...defaults.adaptivePrecisionFactors,
    ...(raw.adaptivePrecisionFactors ?? {}),
  };

  ALL_DRILL_ORDER.forEach((id) => {
    const val = Number(mergedTiers[id]);
    mergedTiers[id] = Number.isFinite(val)
      ? Math.max(1, Math.min(10, Math.round(val)))
      : defaults.adaptiveTiers[id];

    const sf = Number(mergedSpeedFactors[id]);
    mergedSpeedFactors[id] = Number.isFinite(sf)
      ? clampTempoFactor(sf)
      : defaults.adaptiveSpeedFactors[id];

    const pf = Number(mergedPrecisionFactors[id]);
    mergedPrecisionFactors[id] = Number.isFinite(pf)
      ? clampTightnessFactor(pf)
      : defaults.adaptivePrecisionFactors[id];
  });

  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions.filter((s) => s && ALL_DRILL_ORDER.includes(s.drillId))
    : [];
  const personalBests = raw.personalBests ?? {};

  const derivedCalibrations = buildCalibrationsFromSessions(sessions, personalBests);
  const storedCalibrations = raw.axisCalibrations;
  const mergedCalibrations = { ...defaults.axisCalibrations };

  ALL_DRILL_ORDER.forEach((id) => {
    const derived = derivedCalibrations[id];
    const stored = storedCalibrations?.[id];
    if (!forceRecalcCalibrations && stored && Number.isFinite(stored.masteryPct)) {
      mergedCalibrations[id] =
        derived.masteryPct > stored.masteryPct ? derived : stored;
    } else {
      mergedCalibrations[id] = derived;
    }
  });

  return {
    adaptiveTiers: mergedTiers,
    adaptiveSpeedFactors: mergedSpeedFactors,
    adaptivePrecisionFactors: mergedPrecisionFactors,
    axisCalibrations: mergedCalibrations,
    personalBests,
    sessions,
    dailyStreak: typeof raw.dailyStreak === 'number' ? raw.dailyStreak : 0,
    lastWorkoutDate: raw.lastWorkoutDate ?? null,
    totalTrainingSeconds:
      typeof raw.totalTrainingSeconds === 'number' ? raw.totalTrainingSeconds : 0,
    preferredDurationSec:
      typeof raw.preferredDurationSec === 'number'
        ? raw.preferredDurationSec
        : defaults.preferredDurationSec,
    selectedRadarAxes: raw.selectedRadarAxes
      ? sanitizeSelectedRadarAxes(raw.selectedRadarAxes, supported)
      : [...supported],
  };
}

export function loadLabStorage(): LabStorage {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStorage();
    const parsed = JSON.parse(raw) as Partial<LabStorage> & Partial<ProfileTrainingData>;

    // Migrate v1-v4 flat structure into v5 profiles.vertical_mouse
    if (!parsed.profiles || typeof parsed.profiles !== 'object') {
      const defaults = createDefaultStorage();
      const migratedVertical = normalizeProfileData(
        parsed,
        'vertical_mouse',
        !parsed.version || parsed.version < 4
      );
      return {
        ...defaults,
        version: 5,
        activeProfileId: 'vertical_mouse',
        profiles: {
          ...defaults.profiles,
          vertical_mouse: migratedVertical,
        },
      };
    }

    const activeProfileId: InputProfileId =
      parsed.activeProfileId && parsed.activeProfileId in INPUT_PROFILE_CATALOG
        ? parsed.activeProfileId
        : 'vertical_mouse';

    const profiles: Record<InputProfileId, ProfileTrainingData> = {
      vertical_mouse: normalizeProfileData(
        parsed.profiles.vertical_mouse,
        'vertical_mouse',
        false
      ),
      standard_mouse: normalizeProfileData(
        parsed.profiles.standard_mouse,
        'standard_mouse',
        false
      ),
      gyro_controller: normalizeProfileData(
        parsed.profiles.gyro_controller,
        'gyro_controller',
        false
      ),
      trackball_touch: normalizeProfileData(
        parsed.profiles.trackball_touch,
        'trackball_touch',
        false
      ),
    };

    return {
      version: 5,
      activeProfileId,
      profiles,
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

export function resetActiveProfileData(prev: LabStorage): LabStorage {
  const next: LabStorage = {
    ...prev,
    profiles: {
      ...prev.profiles,
      [prev.activeProfileId]: createDefaultProfileData(prev.activeProfileId),
    },
  };
  saveLabStorage(next);
  return next;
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
  const activeId = prev.activeProfileId;
  const profile = getActiveProfileData(prev);

  const qualifiedPass = isSessionQualifiedPass(session);
  const existingBest = profile.personalBests[session.drillId];
  const isNewBest =
    session.score > 0 && (!existingBest || session.score > existingBest.score);

  const savedSession: SessionRecord = {
    ...session,
    inputProfileId: activeId,
    passed: qualifiedPass,
    isPersonalBest: isNewBest,
  };

  const nextTiers = { ...profile.adaptiveTiers };
  const nextSpeedFactors = { ...profile.adaptiveSpeedFactors };
  const nextPrecisionFactors = { ...profile.adaptivePrecisionFactors };
  if (adaptiveEnabled) {
    const updatedTier =
      !qualifiedPass || session.tierReached < session.tierStart
        ? Math.floor(session.tierReached)
        : Math.round(session.tierReached);
    nextTiers[session.drillId] = Math.max(1, Math.min(10, updatedTier));

    if (typeof session.speedFactor === 'number') {
      nextSpeedFactors[session.drillId] = clampTempoFactor(session.speedFactor);
    }
    if (typeof session.precisionFactor === 'number') {
      nextPrecisionFactors[session.drillId] = clampTightnessFactor(session.precisionFactor);
    }
  }

  const nextCalibrations = { ...profile.axisCalibrations };
  if (qualifiedPass) {
    const tempo = clampTempoFactor(session.speedFactor ?? 1.0);
    const tightness = clampTightnessFactor(session.precisionFactor ?? 1.0);
    const masteryPct = calculateSkillMasteryPct(session.tierReached, tempo, tightness);
    const currentPeak = nextCalibrations[session.drillId]?.masteryPct ?? 0;
    if (masteryPct > currentPeak) {
      nextCalibrations[session.drillId] = {
        masteryPct,
        tier: Number(session.tierReached.toFixed(1)),
        speedFactor: tempo,
        precisionFactor: tightness,
      };
    }
  }

  let nextStreak = profile.dailyStreak;
  let nextLastDate = profile.lastWorkoutDate;

  if (completedDailyCircuit) {
    const today = getLocalDateKey();
    if (profile.lastWorkoutDate !== today) {
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = getLocalDateKey(yesterdayDate);
      nextStreak = profile.lastWorkoutDate === yesterday ? profile.dailyStreak + 1 : 1;
      nextLastDate = today;
    } else if (nextStreak === 0) {
      nextStreak = 1;
    }
  }

  const nextProfile: ProfileTrainingData = {
    ...profile,
    adaptiveTiers: nextTiers,
    adaptiveSpeedFactors: nextSpeedFactors,
    adaptivePrecisionFactors: nextPrecisionFactors,
    axisCalibrations: nextCalibrations,
    personalBests: isNewBest
      ? { ...profile.personalBests, [session.drillId]: savedSession }
      : profile.personalBests,
    sessions: [savedSession, ...profile.sessions].slice(0, 120),
    dailyStreak: nextStreak,
    lastWorkoutDate: nextLastDate,
    totalTrainingSeconds: profile.totalTrainingSeconds + session.durationSec,
  };

  const nextStorage: LabStorage = {
    ...prev,
    version: 5,
    profiles: {
      ...prev.profiles,
      [activeId]: nextProfile,
    },
  };

  saveLabStorage(nextStorage);
  return { nextStorage, isNewBest };
}

export function exportSessionsAsCsv(
  sessions: SessionRecord[],
  profileId: InputProfileId = 'vertical_mouse'
): string {
  const headers = [
    'timestamp',
    'profile',
    'mode',
    'drill',
    'tier_start',
    'tier_reached',
    'tempo',
    'tightness',
    'passed',
    'mastery_pct',
    'score',
    'accuracy_pct',
    'avg_drift_px',
    'avg_speed_px_s',
    'throughput_bits_s',
    'duration_sec',
    'hits',
    'misses',
  ];
  const rows = sessions.map((s) => {
    const passed = isSessionQualifiedPass(s);
    const masteryPct = passed
      ? calculateSkillMasteryPct(s.tierReached, s.speedFactor ?? 1, s.precisionFactor ?? 1)
      : 0;
    return [
      s.timestamp,
      s.inputProfileId ?? profileId,
      s.mode,
      s.drillId,
      s.tierStart,
      s.tierReached,
      (s.speedFactor ?? 1).toFixed(1),
      (s.precisionFactor ?? 1).toFixed(1),
      passed ? 'true' : 'false',
      masteryPct.toFixed(1),
      s.score,
      s.accuracyPct.toFixed(1),
      s.avgDriftPx.toFixed(2),
      Math.round(s.avgSpeedPxPerSec),
      s.throughputBitsPerSec.toFixed(2),
      s.durationSec,
      s.hits,
      s.misses,
    ].join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}
