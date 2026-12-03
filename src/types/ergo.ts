export type DrillId =
  | 'path'
  | 'pursuit'
  | 'dexterity'
  | 'double_tap'
  | 'stability'
  | 'micro_slot'
  | 'drag_lasso'
  | 'scroll_thumb';

export type InputProfileId =
  | 'vertical_mouse'
  | 'standard_mouse'
  | 'gyro_controller'
  | 'trackball_touch';

export type AppView = 'workout' | 'studio' | 'biomechanics' | 'progress';

export type DrillRunState = 'idle' | 'countdown' | 'running' | 'paused' | 'summary';

export type StatusTone = 'nominal' | 'drifting' | 'critical';

export interface DrillConfig {
  drillId: DrillId;
  adaptiveMode: boolean;
  tier: number; // 1 to 10
  durationSec: number; // 20 to 60
  speedFactor: number; // 0.5 to 2.0 multiplier (Tempo)
  precisionFactor: number; // 0.5 to 2.0 multiplier (Tightness)
}

export interface LiveMetrics {
  accuracyPct: number;
  speedPxPerSec: number;
  lateralDriftPx: number;
  throughputBitsPerSec: number;
  hits: number;
  misses: number;
  currentStreak: number;
  bestStreak: number;
  liveTier: number;
  liveSpeedFactor: number;
  livePrecisionFactor: number;
  statusTone: StatusTone;
  statusLabel: string;
  timeRemainingSec: number;
  progressPct: number;
  cursorX: number;
  cursorY: number;
  sparkline: number[]; // Recent accuracy or speed values (0-100)
  subMetricLabel: string;
  subMetricValue: string;
}

export interface SessionRecord {
  id: string;
  timestamp: string;
  inputProfileId?: InputProfileId;
  mode: 'daily' | 'freeplay';
  drillId: DrillId;
  tierStart: number;
  tierReached: number;
  speedFactorStart?: number;
  precisionFactorStart?: number;
  speedFactor?: number;
  precisionFactor?: number;
  passed?: boolean;
  score: number;
  accuracyPct: number;
  avgDriftPx: number;
  avgSpeedPxPerSec: number;
  throughputBitsPerSec: number;
  durationSec: number;
  hits: number;
  misses: number;
  isPersonalBest?: boolean;
}

export interface AxisCalibration {
  masteryPct: number; // 0 to 100 (Tier × Tempo × Tightness)
  tier: number;
  speedFactor: number;
  precisionFactor: number;
}

export interface DailyCircuitStage {
  stageIndex: number;
  drillId: DrillId;
  durationSec: number;
  completed: boolean;
  result?: SessionRecord;
}

export interface ProfileTrainingData {
  adaptiveTiers: Record<DrillId, number>;
  adaptiveSpeedFactors: Record<DrillId, number>;
  adaptivePrecisionFactors: Record<DrillId, number>;
  axisCalibrations: Record<DrillId, AxisCalibration>;
  personalBests: Partial<Record<DrillId, SessionRecord>>;
  sessions: SessionRecord[];
  dailyStreak: number;
  lastWorkoutDate: string | null;
  totalTrainingSeconds: number;
  preferredDurationSec: number;
  selectedRadarAxes: DrillId[];
}

export interface LabStorage {
  version: number;
  activeProfileId: InputProfileId;
  profiles: Record<InputProfileId, ProfileTrainingData>;
}

export interface InputProfileMetadata {
  id: InputProfileId;
  label: string;
  shortLabel: string;
  ergonomicFocus: string;
  supportedDrills: DrillId[];
}

export interface DrillMetadata {
  id: DrillId;
  name: string;
  shortName: string;
  biomechanicalFocus: string;
  focusKeywords: string[];
  summary: string;
  instruction: string;
  primaryMetricLabel: string;
  defaultDurationSec: number;
}
