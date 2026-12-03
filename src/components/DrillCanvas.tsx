import React, { useEffect, useRef } from 'react';
import type {
  DrillConfig,
  DrillRunState,
  LiveMetrics,
  SessionRecord,
  StatusTone,
} from '../types/ergo';
import {
  buildSplinePath,
  clamp,
  clampPointToBounds,
  distance,
  distToSegment,
  hasMinimumClearance,
  isCircleInBounds,
  PATH_TEMPLATES,
  pointInPolygon,
  samplePolylineAt,
  type Circle2D,
  type PlayBounds,
  type Point2D,
} from '../utils/drillMath';
import {
  calculateEffectiveTier,
  clampTempoFactor,
  clampTightnessFactor,
  DRILL_CATALOG,
  getMinPassHits,
} from '../utils/storage';
import type { ThemeTokens } from '../utils/theme';
import { DrillIcon } from './DrillIcon';
import { DrillVisualGuide } from './DrillVisualGuide';

const MAX_TIER = 10;
const OVERDRIVE_STEP_THRESHOLD = 0.35;

function getPathCorridorHalf(tier: number, precisionFactor: number): number {
  return clamp((38 - tier * 2.3) / precisionFactor, 9, 46);
}

function getPathLapSeconds(tier: number, speedFactor: number): number {
  return clamp((8.5 - tier * 0.45) / speedFactor, 2.0, 12.0);
}

function getDexterityParams(
  tier: number,
  speedFactor: number,
  precisionFactor: number
): { radius: number; maxTimeMs: number } {
  const baseRadius = clamp(36 - tier * 2.4, 12, 38) / precisionFactor;
  return {
    radius: clamp(baseRadius, 8, 48),
    maxTimeMs: clamp((2400 - tier * 145) / speedFactor, 520, 4200),
  };
}

function getStabilityParams(
  tier: number,
  speedFactor: number,
  precisionFactor: number
): { outerRadius: number; maxDrift: number; maxTimeMs: number } {
  return {
    outerRadius: clamp((30 - tier * 1.5) / precisionFactor, 10, 40),
    maxDrift: clamp(6.5 / Math.pow(precisionFactor, 0.35), 4.0, 9.0),
    maxTimeMs: clamp((4400 - tier * 210) / speedFactor, 1150, 7400),
  };
}

function getDragLassoBounds(w: number, h: number): PlayBounds {
  const minX = 28;
  const maxX = Math.max(minX + 120, w - 28);
  const minY = 52; // Clears top trial progress bar & label
  const maxY = Math.max(minY + 140, h - 38); // Clears bottom telemetry overlay
  return { minX, maxX, minY, maxY };
}

function getDragLassoMaxTimeMs(tier: number, speedFactor: number): number {
  return clamp((7800 - tier * 360) / speedFactor, 2000, 14000);
}

function getScrollTrackBounds(canvasHeight: number): {
  trackTop: number;
  trackBottom: number;
  trackHeight: number;
} {
  const trackTop = 54;
  const trackBottom = Math.max(trackTop + 160, canvasHeight - 44);
  return {
    trackTop,
    trackBottom,
    trackHeight: trackBottom - trackTop,
  };
}

function getScrollBandHalf(
  tier: number,
  precisionFactor: number,
  canvasHeight: number
): number {
  const { trackHeight } = getScrollTrackBounds(canvasHeight);
  // Guarantee at least 10px visual half-height (20px band) regardless of box height
  const minUnitsForBox = (10 / trackHeight) * 1000;
  return Math.max(
    minUnitsForBox,
    clamp((62 - tier * 4.2) / precisionFactor, 14, 86)
  );
}

function getScrollMaxTimeMs(tier: number, speedFactor: number): number {
  return clamp((6600 - tier * 310) / speedFactor, 1700, 11800);
}

function getScrollStepUnits(
  rawDelta: number,
  bandHalfWidth: number,
  canvasHeight: number
): number {
  const { trackHeight } = getScrollTrackBounds(canvasHeight);
  const unitsPerPx = 1000 / trackHeight;
  const bandHalfPx = (bandHalfWidth / 1000) * trackHeight;

  if (Math.abs(rawDelta) >= 40) {
    // Discrete wheel notch: jump proportional to box height, capped below full band width
    // so every target in the container remains reachable without jumping past it.
    const maxSafeNotchPx = Math.max(4, bandHalfPx * 0.85);
    const minReachablePx = Math.min(maxSafeNotchPx, Math.max(4, trackHeight * 0.015));
    const notchPx = clamp(trackHeight * 0.042, minReachablePx, maxSafeNotchPx);
    return Math.sign(rawDelta) * notchPx * unitsPerPx;
  }

  // Smooth / trackpad delta: scaled relative to box height and capped below band width
  const maxSmoothPx = Math.max(3, bandHalfPx * 0.75);
  const smoothPx = clamp(
    rawDelta * (trackHeight / 440) * 0.28,
    -maxSmoothPx,
    maxSmoothPx
  );
  return smoothPx * unitsPerPx;
}

function getPursuitParams(
  tier: number,
  speedFactor: number,
  precisionFactor: number
): { zoneRadius: number; speedPxPerSec: number; windowMs: number } {
  return {
    zoneRadius: clamp((38 - tier * 2.1) / precisionFactor, 10, 48),
    speedPxPerSec: clamp((125 + tier * 26) * speedFactor, 65, 680),
    windowMs: clamp((2800 - tier * 80) / speedFactor, 1100, 4800),
  };
}

function getDoubleTapParams(
  tier: number,
  speedFactor: number,
  precisionFactor: number
): {
  radius: number;
  maxInterTapDriftPx: number;
  cadenceWindowMs: number;
  maxAcquireTimeMs: number;
} {
  return {
    radius: clamp((31 - tier * 1.6) / precisionFactor, 9, 42),
    maxInterTapDriftPx: clamp((9 - tier * 0.48) / precisionFactor, 2.3, 13),
    cadenceWindowMs: clamp((540 - tier * 18) / Math.sqrt(speedFactor), 240, 760),
    maxAcquireTimeMs: clamp((3600 - tier * 150) / speedFactor, 1050, 6200),
  };
}

function getMicroSlotParams(
  tier: number,
  speedFactor: number,
  precisionFactor: number
): {
  tolerancePx: number;
  chipRadius: number;
  bumperGapPx: number;
  maxTimeMs: number;
} {
  return {
    tolerancePx: clamp((13 - tier * 0.75) / precisionFactor, 2.6, 18),
    chipRadius: 15,
    bumperGapPx: clamp((28 - tier * 1.1) / precisionFactor, 8, 38),
    maxTimeMs: clamp((6200 - tier * 260) / speedFactor, 1750, 10500),
  };
}

interface DrillCanvasProps {
  config: DrillConfig;
  runState: DrillRunState;
  mode: 'daily' | 'freeplay';
  countdownValue: number;
  themeTokens: ThemeTokens;
  onLiveMetrics: (metrics: LiveMetrics) => void;
  onComplete: (record: SessionRecord) => void;
  onRequestStart: () => void;
}

interface TrailSample {
  x: number;
  y: number;
  t: number;
  tone: StatusTone;
}

interface FloatingFeedback {
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
  vectorFrom?: Point2D;
  vectorTo?: Point2D;
}

interface DexterityTarget {
  x: number;
  y: number;
  radius: number;
  spawnElapsedMs: number;
  maxTimeMs: number;
  distanceFromPrev: number;
}

interface StabilityTarget {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  outerRadius: number;
  innerRadius: number;
  requiredButton: 'left' | 'right';
  phase: number;
  spawnElapsedMs: number;
  maxTimeMs: number;
}

interface DragDockRound {
  kind: 'dock';
  start: Point2D;
  dock: Point2D;
  blockPos: Point2D;
  blockRadius: number;
  dockRadius: number;
  dragging: boolean;
  obstacles: { x: number; y: number; r: number }[];
  spawnElapsedMs: number;
  maxTimeMs: number;
}

interface LassoRound {
  kind: 'lasso';
  targets: { x: number; y: number; r: number }[];
  hazards: { x: number; y: number; r: number }[];
  lassoPoints: Point2D[];
  drawing: boolean;
  spawnElapsedMs: number;
  maxTimeMs: number;
}

type DragLassoState = DragDockRound | LassoRound;

interface ScrollThumbState {
  needleValue: number; // 0..1000
  bandCenter: number; // 120..880
  bandHalfWidth: number; // shrinks with tier
  confirmAction: 'middle' | 'thumb' | 'space_or_click';
  inBandMs: number;
  lastWheelTime: number;
  spawnElapsedMs: number;
  maxTimeMs: number;
}

interface PursuitState {
  pos: Point2D;
  fromPt: Point2D;
  toPt: Point2D;
  segmentProgress: number;
  segmentDist: number;
  curveAmp: number;
  zoneRadius: number;
  windowElapsedMs: number;
  windowOnFrames: number;
  windowTotalFrames: number;
  totalOnFrames: number;
  totalFrames: number;
}

interface DoubleTapTarget {
  x: number;
  y: number;
  radius: number;
  spawnElapsedMs: number;
  maxAcquireTimeMs: number;
  cadenceWindowMs: number;
  maxInterTapDriftPx: number;
  firstTapPos: Point2D | null;
  firstTapElapsedMs: number | null;
}

interface MicroSlotRound {
  axis: 'horizontal' | 'vertical';
  railCenter: number; // y for horizontal, x for vertical
  railStart: number;
  railEnd: number;
  startOffset: number;
  slotOffset: number;
  bumperStart: number; // overshoot boundary past slot
  bumperEnd: number;
  handleOffset: number;
  tolerancePx: number;
  chipRadius: number;
  dragging: boolean;
  grabDelta: number;
  spawnElapsedMs: number;
  maxTimeMs: number;
}

export const DrillCanvas: React.FC<DrillCanvasProps> = ({
  config,
  runState,
  mode,
  countdownValue,
  themeTokens,
  onLiveMetrics,
  onComplete,
  onRequestStart,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Keep latest props in refs for the 60-120fps RAF loop
  const configRef = useRef(config);
  const runStateRef = useRef(runState);
  const modeRef = useRef(mode);
  const themeRef = useRef(themeTokens);
  const onLiveMetricsRef = useRef(onLiveMetrics);
  const onCompleteRef = useRef(onComplete);

  configRef.current = config;
  runStateRef.current = runState;
  modeRef.current = mode;
  themeRef.current = themeTokens;
  onLiveMetricsRef.current = onLiveMetrics;
  onCompleteRef.current = onComplete;

  // Mutable simulation engine state
  const simRef = useRef({
    width: 860,
    height: 540,
    elapsedMs: 0,
    lastFrameTime: 0,
    lastHudEmit: 0,
    cursor: { x: 430, y: 270 },
    prevCursor: { x: 430, y: 270 },
    frameDistanceAccum: 0,
    lastSampleTone: 'nominal' as StatusTone,
    trail: [] as TrailSample[],
    feedbacks: [] as FloatingFeedback[],
    sparkline: [] as number[],
    lastSparkSampleMs: 0,

    // Scoring & telemetry
    hits: 0,
    misses: 0,
    streak: 0,
    bestStreak: 0,
    liveTier: config.tier,
    liveSpeedFactor: clampTempoFactor(config.speedFactor),
    livePrecisionFactor: clampTightnessFactor(config.precisionFactor),
    overdriveCredit: 0,
    speedSamples: [] as number[],
    driftSamples: [] as number[],
    throughputBitsTotal: 0,
    completedThisRun: false,

    // Path drill state
    pathIndex: 0,
    pathPoints: [] as Point2D[],
    pathProgress: 0, // 0..1 along path
    pathDirection: 1,
    pathWaitingForStart: true,
    pathOnFrames: 0,
    pathTotalFrames: 0,
    pathWindowOn: 0,
    pathWindowTotal: 0,

    // Dexterity drill state
    dexTarget: null as DexterityTarget | null,
    nextDexPreview: null as Point2D | null,
    lastClickPos: { x: 430, y: 270 },

    // Stability drill state
    stabTarget: null as StabilityTarget | null,
    pointerDownPos: null as Point2D | null,
    pointerDownButton: -1,
    preClickSamples: [] as { x: number; y: number; t: number }[],

    // Drag & Lasso drill state
    dragLasso: null as DragLassoState | null,
    dragRoundCount: 0,

    // Scroll & Thumb drill state
    scrollState: null as ScrollThumbState | null,
    scrollRoundsDone: 0,

    // Moving Target Pursuit drill state
    pursuitState: null as PursuitState | null,

    // Rapid Double-Tap drill state
    doubleTapTarget: null as DoubleTapTarget | null,
    lastDoubleTapPos: { x: 430, y: 270 },

    // Fine UI Slotting drill state
    microSlot: null as MicroSlotRound | null,
    microSlotRoundsDone: 0,
  });

  // Reset engine whenever drill switches or run resets to idle/countdown
  useEffect(() => {
    const s = simRef.current;
    if (runState === 'idle' || runState === 'countdown') {
      s.elapsedMs = 0;
      s.hits = 0;
      s.misses = 0;
      s.streak = 0;
      s.bestStreak = 0;
      s.liveTier = config.tier;
      s.liveSpeedFactor = clampTempoFactor(config.speedFactor);
      s.livePrecisionFactor = clampTightnessFactor(config.precisionFactor);
      s.overdriveCredit = 0;
      s.speedSamples = [];
      s.driftSamples = [];
      s.throughputBitsTotal = 0;
      s.completedThisRun = false;
      s.frameDistanceAccum = 0;
      s.lastSampleTone = 'nominal';
      s.trail = [];
      s.feedbacks = [];
      s.sparkline = [];
      s.lastSparkSampleMs = 0;
      s.pathIndex = 0;
      s.pathPoints = [];
      s.pathProgress = 0;
      s.pathDirection = 1;
      s.pathWaitingForStart = true;
      s.pathOnFrames = 0;
      s.pathTotalFrames = 0;
      s.pathWindowOn = 0;
      s.pathWindowTotal = 0;
      s.dexTarget = null;
      s.nextDexPreview = null;
      s.stabTarget = null;
      s.pointerDownPos = null;
      s.dragLasso = null;
      s.dragRoundCount = 0;
      s.scrollState = null;
      s.scrollRoundsDone = 0;
      s.pursuitState = null;
      s.doubleTapTarget = null;
      s.microSlot = null;
      s.microSlotRoundsDone = 0;

      onLiveMetricsRef.current({
        accuracyPct: 100,
        speedPxPerSec: 0,
        lateralDriftPx: 0,
        throughputBitsPerSec: 0,
        hits: 0,
        misses: 0,
        currentStreak: 0,
        bestStreak: 0,
        liveTier: config.tier,
        liveSpeedFactor: s.liveSpeedFactor,
        livePrecisionFactor: s.livePrecisionFactor,
        statusTone: 'nominal',
        statusLabel: 'Ready',
        timeRemainingSec: config.durationSec,
        progressPct: 0,
        cursorX: Math.round(s.cursor.x),
        cursorY: Math.round(s.cursor.y),
        sparkline: [],
        subMetricLabel: 'Stage',
        subMetricValue: 'Standby',
      });
    }
  }, [
    config.drillId,
    config.tier,
    config.durationSec,
    config.speedFactor,
    config.precisionFactor,
    runState,
  ]);

  const applyAdaptiveStep = (
    s: typeof simRef.current,
    delta: number,
    adaptiveEnabled: boolean,
    nowMs: number
  ) => {
    if (!adaptiveEnabled || delta === 0) return;

    if (delta > 0) {
      if (s.liveTier < MAX_TIER) {
        const room = MAX_TIER - s.liveTier;
        if (delta <= room) {
          s.liveTier = clamp(s.liveTier + delta, 1, MAX_TIER);
          return;
        }
        s.liveTier = MAX_TIER;
        s.overdriveCredit += delta - room;
      } else {
        s.overdriveCredit += delta;
      }

      while (s.overdriveCredit >= OVERDRIVE_STEP_THRESHOLD) {
        if (s.liveSpeedFactor >= 2.0 && s.livePrecisionFactor >= 2.0) {
          s.overdriveCredit = 0;
          break;
        }
        s.overdriveCredit -= OVERDRIVE_STEP_THRESHOLD;
        let steppedLabel = '';
        if (s.liveSpeedFactor <= s.livePrecisionFactor && s.liveSpeedFactor < 2.0) {
          s.liveSpeedFactor = clampTempoFactor(s.liveSpeedFactor + 0.1);
          steppedLabel = `Tempo ${s.liveSpeedFactor.toFixed(1)}x ↑`;
        } else if (s.livePrecisionFactor < 2.0) {
          s.livePrecisionFactor = clampTightnessFactor(s.livePrecisionFactor + 0.1);
          steppedLabel = `Tightness ${s.livePrecisionFactor.toFixed(1)}x ↑`;
        }
        if (steppedLabel) {
          s.feedbacks.push({
            x: s.width * 0.5,
            y: 44,
            text: steppedLabel,
            color: themeRef.current.accent,
            createdAt: nowMs,
          });
        }
      }
      return;
    }

    // Negative delta: demote overdrive factors (> 1.0x) back toward 1.0x before dropping below Tier 10
    let remaining = delta;
    if (
      s.liveTier >= MAX_TIER &&
      (s.liveSpeedFactor > 1.0 || s.livePrecisionFactor > 1.0)
    ) {
      s.overdriveCredit += remaining;
      remaining = 0;
      while (
        s.overdriveCredit <= -OVERDRIVE_STEP_THRESHOLD &&
        (s.liveSpeedFactor > 1.0 || s.livePrecisionFactor > 1.0)
      ) {
        s.overdriveCredit += OVERDRIVE_STEP_THRESHOLD;
        let steppedLabel = '';
        if (s.liveSpeedFactor >= s.livePrecisionFactor && s.liveSpeedFactor > 1.0) {
          s.liveSpeedFactor = clampTempoFactor(s.liveSpeedFactor - 0.1);
          steppedLabel = `Tempo ${s.liveSpeedFactor.toFixed(1)}x ↓`;
        } else if (s.livePrecisionFactor > 1.0) {
          s.livePrecisionFactor = clampTightnessFactor(s.livePrecisionFactor - 0.1);
          steppedLabel = `Tightness ${s.livePrecisionFactor.toFixed(1)}x ↓`;
        }
        if (steppedLabel) {
          s.feedbacks.push({
            x: s.width * 0.5,
            y: 44,
            text: steppedLabel,
            color: themeRef.current.warn,
            createdAt: nowMs,
          });
        }
      }
      if (
        s.liveSpeedFactor <= 1.0 &&
        s.livePrecisionFactor <= 1.0 &&
        s.overdriveCredit < 0
      ) {
        remaining = s.overdriveCredit;
        s.overdriveCredit = 0;
      }
    }

    if (remaining < 0) {
      s.overdriveCredit = 0;
      s.liveTier = clamp(s.liveTier + remaining, 1, MAX_TIER);
    }
  };

  // Helper initializers per drill
  const spawnDexterityTarget = (
    prevPos: Point2D,
    tier: number,
    w: number,
    h: number,
    elapsedMs: number
  ): DexterityTarget => {
    const s = simRef.current;
    const { radius, maxTimeMs } = getDexterityParams(
      tier,
      s.liveSpeedFactor,
      s.livePrecisionFactor
    );
    const pad = radius + 44;

    // Pick a point with deliberate Fitts distance scaled by tier
    const minDist = clamp(120 + tier * 22, 110, Math.min(w, h) * 0.68);
    let candidate: Point2D = { x: w * 0.5, y: h * 0.5 };
    for (let attempt = 0; attempt < 16; attempt++) {
      const cx = pad + Math.random() * Math.max(40, w - pad * 2);
      const cy = pad + Math.random() * Math.max(40, h - pad * 2);
      if (distance(prevPos, { x: cx, y: cy }) >= minDist || attempt === 15) {
        candidate = { x: cx, y: cy };
        break;
      }
    }

    return {
      x: candidate.x,
      y: candidate.y,
      radius,
      spawnElapsedMs: elapsedMs,
      maxTimeMs,
      distanceFromPrev: Math.max(radius * 2, distance(prevPos, candidate)),
    };
  };

  const spawnStabilityTarget = (
    tier: number,
    w: number,
    h: number,
    elapsedMs: number
  ): StabilityTarget => {
    const s = simRef.current;
    const pad = 90;
    const bx = pad + Math.random() * Math.max(60, w - pad * 2);
    const by = pad + Math.random() * Math.max(60, h - pad * 2);
    const { outerRadius, maxTimeMs } = getStabilityParams(
      tier,
      s.liveSpeedFactor,
      s.livePrecisionFactor
    );
    const innerRadius = clamp(outerRadius * 0.42, 4.5, 16);
    const useRight = tier >= 4 && Math.random() < 0.35;
    return {
      x: bx,
      y: by,
      baseX: bx,
      baseY: by,
      outerRadius,
      innerRadius,
      requiredButton: useRight ? 'right' : 'left',
      phase: Math.random() * Math.PI * 2,
      spawnElapsedMs: elapsedMs,
      maxTimeMs,
    };
  };

  const spawnDragLassoRound = (
    roundIdx: number,
    tier: number,
    w: number,
    h: number,
    elapsedMs: number
  ): DragLassoState => {
    const s = simRef.current;
    const maxTimeMs = getDragLassoMaxTimeMs(tier, s.liveSpeedFactor);
    const bounds = getDragLassoBounds(w, h);
    const usableW = bounds.maxX - bounds.minX;
    const usableH = bounds.maxY - bounds.minY;

    if (roundIdx % 2 === 0) {
      const leftToRight = roundIdx % 4 === 0;
      const blockRadius = 17;
      const dockRadius = clamp((34 - tier * 1.7) / s.livePrecisionFactor, 12, 42);
      const endpointMargin = Math.max(blockRadius, dockRadius) + 8;

      const rawStartX = leftToRight
        ? bounds.minX + endpointMargin + usableW * 0.08
        : bounds.maxX - endpointMargin - usableW * 0.08;
      const rawEndX = leftToRight
        ? bounds.maxX - endpointMargin - usableW * 0.08
        : bounds.minX + endpointMargin + usableW * 0.08;
      const rawStartY = bounds.minY + usableH * (0.22 + Math.random() * 0.56);
      const rawEndY = bounds.minY + usableH * (0.22 + Math.random() * 0.56);

      const start = clampPointToBounds({ x: rawStartX, y: rawStartY }, blockRadius + 4, bounds);
      const dock = clampPointToBounds({ x: rawEndX, y: rawEndY }, dockRadius + 4, bounds);

      const startCircle: Circle2D = { x: start.x, y: start.y, r: blockRadius };
      const dockCircle: Circle2D = { x: dock.x, y: dock.y, r: dockRadius };

      const midX = (start.x + dock.x) / 2;
      const midY = (start.y + dock.y) / 2;
      const obstacleCount = tier >= 5 ? 3 : 2;
      const obstacles: Circle2D[] = [];
      const obsRadius = clamp((18 + tier * 1.1) * Math.sqrt(s.livePrecisionFactor), 14, 34);

      // Minimum edge clearances derived directly from collision radii
      const minEndpointGap = blockRadius + 20;
      const minObstacleGap = blockRadius * 2 + 16; // Guarantees draggable block can pass between obstacles

      for (let i = 0; i < obstacleCount; i++) {
        const baseYOffset = (i - (obstacleCount - 1) / 2) * (obsRadius * 2 + minObstacleGap + 12);
        const baseXOffset = (i % 2 === 0 ? -1 : 1) * 38;
        for (let attempt = 0; attempt < 24; attempt++) {
          const jitterX = attempt === 0 ? 0 : (Math.random() - 0.5) * usableW * 0.24;
          const jitterY = attempt === 0 ? 0 : (Math.random() - 0.5) * usableH * 0.45;
          const cand: Circle2D = {
            x: midX + baseXOffset + jitterX,
            y: midY + baseYOffset + jitterY,
            r: obsRadius,
          };
          if (
            isCircleInBounds(cand, bounds, 4) &&
            hasMinimumClearance(cand, [startCircle, dockCircle], minEndpointGap) &&
            hasMinimumClearance(cand, obstacles, minObstacleGap)
          ) {
            obstacles.push(cand);
            break;
          }
        }
      }

      return {
        kind: 'dock',
        start,
        dock,
        blockPos: { ...start },
        blockRadius,
        dockRadius,
        dragging: false,
        obstacles,
        spawnElapsedMs: elapsedMs,
        maxTimeMs,
      };
    }

    // Lasso mode: strict bounds + minimum-distance radius constraints so no entities overlap or clip
    const targetCount = tier >= 5 ? 4 : 3;
    const hazardCount = tier >= 4 ? 3 : 2;
    const targets: Circle2D[] = [];
    const hazards: Circle2D[] = [];

    const targetR = 11;
    const hazardR = 12;

    const maxClusterRadius = Math.max(76, Math.min(usableW, usableH) * 0.44 - hazardR);
    const desiredOuterDist = clamp(
      (134 - tier * 2.6) / Math.pow(s.livePrecisionFactor, 0.3),
      84,
      142
    );
    const outerDist = Math.min(desiredOuterDist, maxClusterRadius);
    const minHazardToTargetGap = Math.max(24, 34 - tier * 0.8);
    const innerMaxDist = Math.max(
      24,
      Math.min(54, outerDist - targetR - hazardR - minHazardToTargetGap)
    );
    const innerMinDist = Math.min(20, innerMaxDist * 0.52);

    const clusterExtent = outerDist + hazardR + 6;
    const cMinX = bounds.minX + clusterExtent;
    const cMaxX = bounds.maxX - clusterExtent;
    const cMinY = bounds.minY + clusterExtent;
    const cMaxY = bounds.maxY - clusterExtent;

    const centerX =
      cMaxX > cMinX
        ? cMinX + Math.random() * (cMaxX - cMinX)
        : (bounds.minX + bounds.maxX) * 0.5;
    const centerY =
      cMaxY > cMinY
        ? cMinY + Math.random() * (cMaxY - cMinY)
        : (bounds.minY + bounds.maxY) * 0.5;

    const minTargetGap = 18; // center-to-center >= targetR * 2 + 18 (40px)
    const minHazardGap = 24; // center-to-center >= hazardR * 2 + 24 (48px)

    // 1. Place targets inside inner cluster with guaranteed non-overlapping clearance
    for (let i = 0; i < targetCount; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 40; attempt++) {
        const ang = (i / targetCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
        const dist = innerMinDist + Math.random() * Math.max(4, innerMaxDist - innerMinDist);
        const cand: Circle2D = {
          x: centerX + Math.cos(ang) * dist,
          y: centerY + Math.sin(ang) * dist,
          r: targetR,
        };
        if (
          isCircleInBounds(cand, bounds, 4) &&
          hasMinimumClearance(cand, targets, minTargetGap)
        ) {
          targets.push(cand);
          placed = true;
          break;
        }
      }
      if (!placed) {
        const ringDist = innerMaxDist * 0.85;
        for (let step = 0; step < 24; step++) {
          const ang = ((i / targetCount) + step / 24) * Math.PI * 2;
          const cand: Circle2D = {
            x: centerX + Math.cos(ang) * ringDist,
            y: centerY + Math.sin(ang) * ringDist,
            r: targetR,
          };
          if (
            isCircleInBounds(cand, bounds, 2) &&
            hasMinimumClearance(cand, targets, minTargetGap)
          ) {
            targets.push(cand);
            break;
          }
        }
      }
    }

    // 2. Place hazards on outer ring with strict non-overlapping clearance from all targets & hazards
    for (let i = 0; i < hazardCount; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 48; attempt++) {
        const ang = (i / hazardCount) * Math.PI * 2 + 0.45 + attempt * 0.16;
        const dist = Math.min(maxClusterRadius, outerDist + (attempt % 3) * 6);
        const cand: Circle2D = {
          x: centerX + Math.cos(ang) * dist,
          y: centerY + Math.sin(ang) * dist,
          r: hazardR,
        };
        if (
          isCircleInBounds(cand, bounds, 4) &&
          hasMinimumClearance(cand, targets, minHazardToTargetGap) &&
          hasMinimumClearance(cand, hazards, minHazardGap)
        ) {
          hazards.push(cand);
          placed = true;
          break;
        }
      }
      if (!placed) {
        for (let step = 0; step < 36; step++) {
          const ang = (step / 36) * Math.PI * 2 + i * 0.35;
          const cand: Circle2D = {
            x: centerX + Math.cos(ang) * outerDist,
            y: centerY + Math.sin(ang) * outerDist,
            r: hazardR,
          };
          if (
            isCircleInBounds(cand, bounds, 2) &&
            hasMinimumClearance(cand, targets, minHazardToTargetGap) &&
            hasMinimumClearance(cand, hazards, minHazardGap)
          ) {
            hazards.push(cand);
            break;
          }
        }
      }
    }

    return {
      kind: 'lasso',
      targets,
      hazards,
      lassoPoints: [],
      drawing: false,
      spawnElapsedMs: elapsedMs,
      maxTimeMs,
    };
  };

  const spawnScrollRound = (
    tier: number,
    roundIdx: number,
    canvasHeight: number,
    elapsedMs: number
  ): ScrollThumbState => {
    const s = simRef.current;
    const { trackHeight } = getScrollTrackBounds(canvasHeight);
    const bandHalfWidth = getScrollBandHalf(tier, s.livePrecisionFactor, canvasHeight);
    const maxTimeMs = getScrollMaxTimeMs(tier, s.liveSpeedFactor);
    const edgeMarginUnits = clamp((14 / trackHeight) * 1000, 16, 48);
    const minCenter = edgeMarginUnits + bandHalfWidth;
    const maxCenter = 1000 - edgeMarginUnits - bandHalfWidth;
    const startNeedle = 500;
    const minTravelUnits = bandHalfWidth + 45;

    let bandCenter = (minCenter + maxCenter) * 0.5;
    if (maxCenter > minCenter) {
      for (let attempt = 0; attempt < 16; attempt++) {
        const candidate = minCenter + Math.random() * (maxCenter - minCenter);
        if (Math.abs(candidate - startNeedle) >= minTravelUnits || attempt === 15) {
          bandCenter = candidate;
          break;
        }
      }
    }

    const actions: ('middle' | 'thumb' | 'space_or_click')[] =
      tier >= 3
        ? ['space_or_click', 'middle', 'thumb']
        : ['space_or_click', 'middle'];
    return {
      needleValue: startNeedle,
      bandCenter,
      bandHalfWidth,
      confirmAction: actions[roundIdx % actions.length],
      inBandMs: 0,
      lastWheelTime: performance.now(),
      spawnElapsedMs: elapsedMs,
      maxTimeMs,
    };
  };

  const pickPursuitWaypoint = (
    fromPt: Point2D,
    zoneRadius: number,
    w: number,
    h: number
  ): Point2D => {
    const bounds = getDragLassoBounds(w, h);
    const usableW = Math.max(80, bounds.maxX - bounds.minX);
    const usableH = Math.max(80, bounds.maxY - bounds.minY);
    const minHop = Math.min(180, Math.min(usableW, usableH) * 0.48);

    let best: Point2D = { x: (bounds.minX + bounds.maxX) * 0.5, y: (bounds.minY + bounds.maxY) * 0.5 };
    for (let attempt = 0; attempt < 20; attempt++) {
      const cand = clampPointToBounds(
        {
          x: bounds.minX + Math.random() * usableW,
          y: bounds.minY + Math.random() * usableH,
        },
        zoneRadius + 14,
        bounds
      );
      best = cand;
      if (distance(fromPt, cand) >= minHop) {
        return cand;
      }
    }
    return best;
  };

  const spawnPursuitState = (tier: number, w: number, h: number): PursuitState => {
    const s = simRef.current;
    const { zoneRadius } = getPursuitParams(tier, s.liveSpeedFactor, s.livePrecisionFactor);
    const bounds = getDragLassoBounds(w, h);
    const startPt = clampPointToBounds(
      { x: (bounds.minX + bounds.maxX) * 0.5, y: (bounds.minY + bounds.maxY) * 0.5 },
      zoneRadius + 14,
      bounds
    );
    const toPt = pickPursuitWaypoint(startPt, zoneRadius, w, h);
    return {
      pos: { ...startPt },
      fromPt: startPt,
      toPt,
      segmentProgress: 0,
      segmentDist: Math.max(80, distance(startPt, toPt)),
      curveAmp: (Math.random() < 0.5 ? -1 : 1) * clamp(28 + tier * 3.5, 22, 62),
      zoneRadius,
      windowElapsedMs: 0,
      windowOnFrames: 0,
      windowTotalFrames: 0,
      totalOnFrames: 0,
      totalFrames: 0,
    };
  };

  const spawnDoubleTapTarget = (
    prevPos: Point2D,
    tier: number,
    w: number,
    h: number,
    elapsedMs: number
  ): DoubleTapTarget => {
    const s = simRef.current;
    const params = getDoubleTapParams(tier, s.liveSpeedFactor, s.livePrecisionFactor);
    const bounds = getDragLassoBounds(w, h);
    const usableW = Math.max(60, bounds.maxX - bounds.minX);
    const usableH = Math.max(60, bounds.maxY - bounds.minY);
    const minDist = clamp(100 + tier * 14, 90, Math.min(usableW, usableH) * 0.62);

    let candidate: Point2D = clampPointToBounds(
      { x: w * 0.5, y: h * 0.5 },
      params.radius + 16,
      bounds
    );
    for (let attempt = 0; attempt < 20; attempt++) {
      const pt = clampPointToBounds(
        {
          x: bounds.minX + Math.random() * usableW,
          y: bounds.minY + Math.random() * usableH,
        },
        params.radius + 16,
        bounds
      );
      candidate = pt;
      if (distance(prevPos, pt) >= minDist) {
        break;
      }
    }

    return {
      x: candidate.x,
      y: candidate.y,
      radius: params.radius,
      spawnElapsedMs: elapsedMs,
      maxAcquireTimeMs: params.maxAcquireTimeMs,
      cadenceWindowMs: params.cadenceWindowMs,
      maxInterTapDriftPx: params.maxInterTapDriftPx,
      firstTapPos: null,
      firstTapElapsedMs: null,
    };
  };

  const spawnMicroSlotRound = (
    roundIdx: number,
    tier: number,
    w: number,
    h: number,
    elapsedMs: number
  ): MicroSlotRound => {
    const s = simRef.current;
    const { tolerancePx, chipRadius, bumperGapPx, maxTimeMs } = getMicroSlotParams(
      tier,
      s.liveSpeedFactor,
      s.livePrecisionFactor
    );
    const bounds = getDragLassoBounds(w, h);
    const axis: 'horizontal' | 'vertical' = roundIdx % 2 === 0 ? 'horizontal' : 'vertical';

    const usableSpan =
      axis === 'horizontal'
        ? Math.max(180, bounds.maxX - bounds.minX - 48)
        : Math.max(160, bounds.maxY - bounds.minY - 36);

    const railStart =
      axis === 'horizontal'
        ? bounds.minX + 24 + chipRadius
        : bounds.minY + 18 + chipRadius;
    const railEnd =
      axis === 'horizontal'
        ? Math.max(railStart + 140, bounds.maxX - 24 - chipRadius)
        : Math.max(railStart + 130, bounds.maxY - 18 - chipRadius);
    const railLen = railEnd - railStart;

    const railCenter =
      axis === 'horizontal'
        ? clamp(
            bounds.minY + 48 + Math.random() * Math.max(20, bounds.maxY - bounds.minY - 96),
            bounds.minY + 42,
            bounds.maxY - 42
          )
        : clamp(
            bounds.minX + 68 + Math.random() * Math.max(20, bounds.maxX - bounds.minX - 136),
            bounds.minX + 64,
            bounds.maxX - 64
          );

    const leftToRight = roundIdx % 4 < 2;
    const bumperWidth = Math.max(22, Math.min(38, usableSpan * 0.08));
    const slotMarginFromEnd = tolerancePx + bumperGapPx + bumperWidth + 10;
    const minStartToSlot = Math.max(95, railLen * 0.42);

    const startOffset = leftToRight
      ? railStart + 14
      : railEnd - 14;

    const rawSlotOffset = leftToRight
      ? clamp(
          railStart + minStartToSlot + Math.random() * Math.max(12, railLen - minStartToSlot - slotMarginFromEnd),
          railStart + 80,
          railEnd - slotMarginFromEnd
        )
      : clamp(
          railEnd - minStartToSlot - Math.random() * Math.max(12, railLen - minStartToSlot - slotMarginFromEnd),
          railStart + slotMarginFromEnd,
          railEnd - 80
        );

    const dir = leftToRight ? 1 : -1;
    const b1 = rawSlotOffset + dir * (tolerancePx + bumperGapPx);
    const b2 = clamp(b1 + dir * bumperWidth, railStart - 8, railEnd + 8);
    const bumperStart = Math.min(b1, b2);
    const bumperEnd = Math.max(b1, b2);

    return {
      axis,
      railCenter,
      railStart,
      railEnd,
      startOffset,
      slotOffset: rawSlotOffset,
      bumperStart,
      bumperEnd,
      handleOffset: startOffset,
      tolerancePx,
      chipRadius,
      dragging: false,
      grabDelta: 0,
      spawnElapsedMs: elapsedMs,
      maxTimeMs,
    };
  };

  // Sync high-DPI canvas dimensions without ResizeObserver to avoid layout feedback loops
  const syncCanvasSize = () => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const w = Math.max(260, Math.floor(container.clientWidth));
    const h = Math.max(260, Math.floor(container.clientHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(w * dpr);
    const targetH = Math.floor(h * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (simRef.current.width !== w || simRef.current.height !== h) {
      simRef.current.width = w;
      simRef.current.height = h;
      const cfg = configRef.current;
      if (cfg.drillId === 'path') {
        simRef.current.pathPoints = buildSplinePath(
          PATH_TEMPLATES[simRef.current.pathIndex % PATH_TEMPLATES.length],
          w,
          h
        );
      } else if (cfg.drillId === 'scroll_thumb' && simRef.current.scrollState) {
        const st = simRef.current.scrollState;
        const { trackHeight } = getScrollTrackBounds(h);
        st.bandHalfWidth = getScrollBandHalf(
          simRef.current.liveTier,
          simRef.current.livePrecisionFactor,
          h
        );
        const edgeMarginUnits = clamp((14 / trackHeight) * 1000, 16, 48);
        const minCenter = edgeMarginUnits + st.bandHalfWidth;
        const maxCenter = Math.max(minCenter, 1000 - edgeMarginUnits - st.bandHalfWidth);
        st.bandCenter = clamp(st.bandCenter, minCenter, maxCenter);
      }
    }
  };

  useEffect(() => {
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);
    return () => {
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, []);

  // Keyboard Spacebar confirmation for Scroll & Thumb drill
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        runStateRef.current === 'running' &&
        configRef.current.drillId === 'scroll_thumb' &&
        e.code === 'Space'
      ) {
        e.preventDefault();
        const s = simRef.current;
        const st = s.scrollState;
        if (!st) return;
        evaluateScrollConfirm(s, st, true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const evaluateScrollConfirm = (
    s: typeof simRef.current,
    st: ScrollThumbState,
    usedFallback: boolean
  ) => {
    const cfg = configRef.current;
    const { trackTop, trackHeight } = getScrollTrackBounds(s.height);
    const dist = Math.abs(st.needleValue - st.bandCenter);
    if (dist <= st.bandHalfWidth) {
      s.hits += 1;
      s.streak += 1;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      const precisionError = (dist / st.bandHalfWidth) * 3;
      s.driftSamples.push(precisionError);
      const nowMs = performance.now();
      applyAdaptiveStep(s, s.streak >= 2 ? 0.35 : 0.25, cfg.adaptiveMode, nowMs);
      s.feedbacks.push({
        x: s.width * 0.5 + 110,
        y: trackTop + (st.bandCenter / 1000) * trackHeight,
        text: usedFallback ? 'Locked (Space)' : 'Locked Clean',
        color: themeRef.current.ok,
        createdAt: nowMs,
      });
      s.scrollRoundsDone += 1;
      s.scrollState = spawnScrollRound(
        s.liveTier,
        s.scrollRoundsDone,
        s.height,
        s.elapsedMs
      );
    } else {
      s.misses += 1;
      s.streak = 0;
      const nowMs = performance.now();
      if (cfg.adaptiveMode) {
        applyAdaptiveStep(s, -0.45, true, nowMs);
        st.bandHalfWidth = getScrollBandHalf(s.liveTier, s.livePrecisionFactor, s.height);
      }
      s.feedbacks.push({
        x: s.width * 0.5 + 110,
        y: trackTop + (st.needleValue / 1000) * trackHeight,
        text: `Off Band (${Math.round(dist)}u)`,
        color: themeRef.current.err,
        createdAt: nowMs,
      });
    }
  };

  // Main animation + physics + render loop
  useEffect(() => {
    let rafId = 0;

    const finalizeRun = () => {
      const s = simRef.current;
      if (s.completedThisRun) return;
      s.completedThisRun = true;
      const cfg = configRef.current;

      const avgSpeed =
        s.speedSamples.length > 0
          ? s.speedSamples.reduce((a, b) => a + b, 0) / s.speedSamples.length
          : 0;
      const avgDrift =
        s.driftSamples.length > 0
          ? s.driftSamples.reduce((a, b) => a + b, 0) / s.driftSamples.length
          : 0;

      let accuracyPct = 0;
      if (cfg.drillId === 'path') {
        accuracyPct =
          s.pathTotalFrames > 0 ? (s.pathOnFrames / s.pathTotalFrames) * 100 : 0;
      } else if (cfg.drillId === 'pursuit') {
        const totalFrames = s.pursuitState?.totalFrames ?? 0;
        const onFrames = s.pursuitState?.totalOnFrames ?? 0;
        accuracyPct = totalFrames > 0 ? (onFrames / totalFrames) * 100 : 0;
      } else {
        const total = s.hits + s.misses;
        accuracyPct = total > 0 ? (s.hits / total) * 100 : 0;
      }

      const minHits = getMinPassHits(cfg.drillId, cfg.durationSec);
      const passed =
        cfg.drillId === 'path'
          ? s.pathTotalFrames >= 60 && accuracyPct >= 55
          : cfg.drillId === 'pursuit'
          ? (s.pursuitState?.totalFrames ?? 0) >= 60 && accuracyPct >= 55
          : s.hits >= minHits && accuracyPct >= 50;

      const startSpeed = clampTempoFactor(cfg.speedFactor);
      const startPrecision = clampTightnessFactor(cfg.precisionFactor);
      let finalTier = s.liveTier;
      let finalSpeed = clampTempoFactor(s.liveSpeedFactor);
      let finalPrecision = clampTightnessFactor(s.livePrecisionFactor);

      if (!passed) {
        const zeroAttempt =
          cfg.drillId === 'path' || cfg.drillId === 'pursuit'
            ? accuracyPct < 20
            : s.hits === 0;
        if (cfg.tier >= MAX_TIER && (startSpeed > 1.0 || startPrecision > 1.0)) {
          // Step back overdrive factors on a failed T10 overdrive set rather than preserving an unbeatable setting
          if (finalSpeed >= startSpeed && finalPrecision >= startPrecision) {
            if (finalSpeed >= finalPrecision && finalSpeed > 1.0) {
              finalSpeed = clampTempoFactor(finalSpeed - (zeroAttempt ? 0.2 : 0.1));
            } else if (finalPrecision > 1.0) {
              finalPrecision = clampTightnessFactor(finalPrecision - (zeroAttempt ? 0.2 : 0.1));
            }
          }
          finalSpeed = Math.min(finalSpeed, startSpeed);
          finalPrecision = Math.min(finalPrecision, startPrecision);
          finalTier = MAX_TIER;
        } else {
          const maxAllowedTier = Math.max(1, cfg.tier - (zeroAttempt ? 2 : 1));
          finalTier = clamp(Math.min(s.liveTier, maxAllowedTier), 1, MAX_TIER);
          finalSpeed = Math.min(finalSpeed, startSpeed);
          finalPrecision = Math.min(finalPrecision, startPrecision);
        }
      }

      const effectiveTier = calculateEffectiveTier(finalTier, finalSpeed, finalPrecision);
      const activeSec = Math.max(1, cfg.durationSec);
      const throughput =
        cfg.drillId === 'dexterity'
          ? s.throughputBitsTotal / activeSec
          : (s.hits / activeSec) * (1 + effectiveTier * 0.25);

      const tierMult = 1 + (effectiveTier - 1) * 0.12;
      const hasScoringAction =
        cfg.drillId === 'path'
          ? s.pathOnFrames > 0
          : cfg.drillId === 'pursuit'
          ? (s.pursuitState?.totalOnFrames ?? 0) > 0
          : s.hits > 0;
      const score = hasScoringAction
        ? Math.round((accuracyPct * 8 + s.hits * 45 + s.bestStreak * 20) * tierMult)
        : 0;

      onCompleteRef.current({
        id: `${cfg.drillId}_${Date.now()}`,
        timestamp: new Date().toISOString(),
        mode: modeRef.current,
        drillId: cfg.drillId,
        tierStart: cfg.tier,
        tierReached: Number(finalTier.toFixed(1)),
        speedFactorStart: startSpeed,
        precisionFactorStart: startPrecision,
        speedFactor: finalSpeed,
        precisionFactor: finalPrecision,
        passed,
        score,
        accuracyPct: Number(accuracyPct.toFixed(1)),
        avgDriftPx: Number(avgDrift.toFixed(2)),
        avgSpeedPxPerSec: Math.round(avgSpeed),
        throughputBitsPerSec: Number(throughput.toFixed(2)),
        durationSec: cfg.durationSec,
        hits: s.hits,
        misses: s.misses,
      });
    };

    const tick = (now: number) => {
      syncCanvasSize();
      const s = simRef.current;
      const cfg = configRef.current;
      const state = runStateRef.current;
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = s.lastFrameTime > 0 ? Math.min(50, now - s.lastFrameTime) : 16.6;
      s.lastFrameTime = now;

      // Lazy initialize active drill entities when running
      if (state === 'running') {
        const durationMs = cfg.durationSec * 1000;
        let waitingForPathStart = false;

        if (cfg.drillId === 'path') {
          if (s.pathPoints.length === 0) {
            s.pathPoints = buildSplinePath(
              PATH_TEMPLATES[s.pathIndex % PATH_TEMPLATES.length],
              s.width,
              s.height
            );
          }

          if (s.pathWaitingForStart && s.pathPoints.length > 0) {
            const corridorHalf = getPathCorridorHalf(s.liveTier, s.livePrecisionFactor);
            const startRadius = Math.max(26, corridorHalf * 1.15);
            if (distance(s.cursor, s.pathPoints[0]) <= startRadius) {
              s.pathWaitingForStart = false;
              s.feedbacks.push({
                x: s.pathPoints[0].x,
                y: clamp(s.pathPoints[0].y - 24, 24, s.height - 24),
                text: 'Go',
                color: themeRef.current.accent,
                createdAt: now,
              });
            } else {
              waitingForPathStart = true;
            }
          }

          if (!waitingForPathStart) {
            s.elapsedMs += dt;
            // Advance pacing gate along spline
            const baseSecondsPerLap = getPathLapSeconds(s.liveTier, s.liveSpeedFactor);
            s.pathProgress += (dt / 1000 / baseSecondsPerLap) * s.pathDirection;
            if (s.pathProgress >= 1) {
              const lastPt = s.pathPoints[s.pathPoints.length - 1];
              if (lastPt) {
                s.feedbacks.push({
                  x: lastPt.x,
                  y: clamp(lastPt.y - 24, 24, s.height - 24),
                  text: 'Track Clear',
                  color: themeRef.current.ok,
                  createdAt: now,
                });
              }
              s.pathProgress = 0;
              s.pathIndex += 1;
              s.pathPoints = buildSplinePath(
                PATH_TEMPLATES[s.pathIndex % PATH_TEMPLATES.length],
                s.width,
                s.height
              );
              s.pathWaitingForStart = true;
              waitingForPathStart = true;
            }
          }
        } else {
          s.elapsedMs += dt;
        }

        if (cfg.drillId === 'dexterity') {
          if (!s.dexTarget) {
            s.dexTarget = spawnDexterityTarget(
              s.cursor,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
            s.nextDexPreview = spawnDexterityTarget(
              s.dexTarget,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          } else if (s.elapsedMs - s.dexTarget.spawnElapsedMs >= s.dexTarget.maxTimeMs) {
            // Timed out target
            s.misses += 1;
            const prevStreak = s.streak;
            s.streak = 0;
            applyAdaptiveStep(s, -(prevStreak === 0 ? 0.45 : 0.35), cfg.adaptiveMode, now);
            s.feedbacks.push({
              x: s.dexTarget.x,
              y: s.dexTarget.y,
              text: 'Timeout',
              color: themeRef.current.warn,
              createdAt: now,
            });
            const nextCenter = s.nextDexPreview ?? s.dexTarget;
            const spawned = spawnDexterityTarget(
              s.dexTarget,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
            spawned.x = nextCenter.x;
            spawned.y = nextCenter.y;
            spawned.distanceFromPrev = Math.max(
              spawned.radius * 2,
              distance(s.dexTarget, spawned)
            );
            s.dexTarget = spawned;
            s.nextDexPreview = spawnDexterityTarget(
              spawned,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          }
        } else if (cfg.drillId === 'stability') {
          if (!s.stabTarget) {
            s.stabTarget = spawnStabilityTarget(
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          } else if (s.elapsedMs - s.stabTarget.spawnElapsedMs >= s.stabTarget.maxTimeMs) {
            s.misses += 1;
            s.streak = 0;
            s.pointerDownPos = null;
            applyAdaptiveStep(s, -0.45, cfg.adaptiveMode, now);
            s.feedbacks.push({
              x: s.stabTarget.x,
              y: s.stabTarget.y - s.stabTarget.outerRadius,
              text: 'Timeout',
              color: themeRef.current.warn,
              createdAt: now,
            });
            s.stabTarget = spawnStabilityTarget(
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          } else if (s.liveTier >= 6) {
            // Subtle micro-oscillation at advanced tiers scaled by live Tempo
            s.stabTarget.phase += dt * 0.0022 * s.liveSpeedFactor;
            const amp = (s.liveTier - 5) * 4.5;
            s.stabTarget.x = s.stabTarget.baseX + Math.sin(s.stabTarget.phase) * amp;
            s.stabTarget.y = s.stabTarget.baseY + Math.cos(s.stabTarget.phase * 0.8) * (amp * 0.6);
          }
        } else if (cfg.drillId === 'drag_lasso') {
          if (!s.dragLasso) {
            s.dragLasso = spawnDragLassoRound(
              s.dragRoundCount,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          } else if (s.elapsedMs - s.dragLasso.spawnElapsedMs >= s.dragLasso.maxTimeMs) {
            s.misses += 1;
            s.streak = 0;
            applyAdaptiveStep(s, -0.5, cfg.adaptiveMode, now);
            s.feedbacks.push({
              x: s.width * 0.5,
              y: 56,
              text: 'Trial Timeout',
              color: themeRef.current.warn,
              createdAt: now,
            });
            s.dragRoundCount += 1;
            s.dragLasso = spawnDragLassoRound(
              s.dragRoundCount,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          }
        } else if (cfg.drillId === 'scroll_thumb') {
          if (!s.scrollState) {
            s.scrollState = spawnScrollRound(
              s.liveTier,
              s.scrollRoundsDone,
              s.height,
              s.elapsedMs
            );
          } else if (s.elapsedMs - s.scrollState.spawnElapsedMs >= s.scrollState.maxTimeMs) {
            const { trackTop, trackHeight } = getScrollTrackBounds(s.height);
            s.misses += 1;
            s.streak = 0;
            applyAdaptiveStep(s, -0.45, cfg.adaptiveMode, now);
            s.feedbacks.push({
              x: s.width * 0.5 + 110,
              y: trackTop + (s.scrollState.bandCenter / 1000) * trackHeight,
              text: 'Timeout',
              color: themeRef.current.warn,
              createdAt: now,
            });
            s.scrollRoundsDone += 1;
            s.scrollState = spawnScrollRound(
              s.liveTier,
              s.scrollRoundsDone,
              s.height,
              s.elapsedMs
            );
          }
        } else if (cfg.drillId === 'pursuit') {
          if (!s.pursuitState) {
            s.pursuitState = spawnPursuitState(s.liveTier, s.width, s.height);
          } else {
            const ps = s.pursuitState;
            const params = getPursuitParams(
              s.liveTier,
              s.liveSpeedFactor,
              s.livePrecisionFactor
            );
            ps.zoneRadius = params.zoneRadius;
            ps.segmentProgress +=
              (params.speedPxPerSec * (dt / 1000)) / Math.max(40, ps.segmentDist);

            if (ps.segmentProgress >= 1) {
              ps.fromPt = { ...ps.toPt };
              ps.toPt = pickPursuitWaypoint(ps.fromPt, ps.zoneRadius, s.width, s.height);
              ps.segmentProgress = 0;
              ps.segmentDist = Math.max(60, distance(ps.fromPt, ps.toPt));
              ps.curveAmp =
                (Math.random() < 0.5 ? -1 : 1) * clamp(28 + s.liveTier * 3.5, 22, 62);
            }

            // Smooth cosine-eased waypoint motion with gentle perpendicular arc, strictly bounded
            const easeT = 0.5 - 0.5 * Math.cos(ps.segmentProgress * Math.PI);
            const dx = ps.toPt.x - ps.fromPt.x;
            const dy = ps.toPt.y - ps.fromPt.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const nx = -dy / len;
            const ny = dx / len;
            const arcOffset = Math.sin(ps.segmentProgress * Math.PI) * ps.curveAmp;

            const bounds = getDragLassoBounds(s.width, s.height);
            ps.pos = clampPointToBounds(
              {
                x: ps.fromPt.x + dx * easeT + nx * arcOffset,
                y: ps.fromPt.y + dy * easeT + ny * arcOffset,
              },
              ps.zoneRadius + 12,
              bounds
            );

            ps.windowElapsedMs += dt;
            if (ps.windowElapsedMs >= params.windowMs) {
              const winAcc =
                ps.windowTotalFrames > 0 ? ps.windowOnFrames / ps.windowTotalFrames : 0;
              if (winAcc >= 0.72) {
                s.hits += 1;
                s.streak += 1;
                s.bestStreak = Math.max(s.bestStreak, s.streak);
                applyAdaptiveStep(s, s.streak >= 2 ? 0.35 : 0.25, cfg.adaptiveMode, now);
                s.feedbacks.push({
                  x: ps.pos.x,
                  y: clamp(ps.pos.y - ps.zoneRadius - 8, 28, s.height - 28),
                  text: `Lock ${Math.round(winAcc * 100)}%`,
                  color: themeRef.current.ok,
                  createdAt: now,
                });
              } else {
                s.misses += 1;
                s.streak = 0;
                applyAdaptiveStep(s, -(winAcc < 0.4 ? 0.55 : 0.35), cfg.adaptiveMode, now);
                s.feedbacks.push({
                  x: ps.pos.x,
                  y: clamp(ps.pos.y - ps.zoneRadius - 8, 28, s.height - 28),
                  text: `Drift ${Math.round(winAcc * 100)}%`,
                  color: themeRef.current.warn,
                  createdAt: now,
                });
              }
              ps.windowElapsedMs = 0;
              ps.windowOnFrames = 0;
              ps.windowTotalFrames = 0;
            }
          }
        } else if (cfg.drillId === 'double_tap') {
          if (!s.doubleTapTarget) {
            s.doubleTapTarget = spawnDoubleTapTarget(
              s.cursor,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          } else {
            const dtTgt = s.doubleTapTarget;
            const cadenceExpired =
              dtTgt.firstTapElapsedMs !== null &&
              s.elapsedMs - dtTgt.firstTapElapsedMs > dtTgt.cadenceWindowMs;
            const acquireExpired =
              dtTgt.firstTapElapsedMs === null &&
              s.elapsedMs - dtTgt.spawnElapsedMs >= dtTgt.maxAcquireTimeMs;

            if (cadenceExpired || acquireExpired) {
              s.misses += 1;
              s.streak = 0;
              applyAdaptiveStep(s, -0.45, cfg.adaptiveMode, now);
              s.feedbacks.push({
                x: dtTgt.x,
                y: clamp(dtTgt.y - dtTgt.radius - 10, 28, s.height - 28),
                text: cadenceExpired ? 'Cadence Slow' : 'Timeout',
                color: themeRef.current.warn,
                createdAt: now,
              });
              s.lastDoubleTapPos = { x: dtTgt.x, y: dtTgt.y };
              s.doubleTapTarget = spawnDoubleTapTarget(
                s.lastDoubleTapPos,
                s.liveTier,
                s.width,
                s.height,
                s.elapsedMs
              );
            }
          }
        } else if (cfg.drillId === 'micro_slot') {
          if (!s.microSlot) {
            s.microSlot = spawnMicroSlotRound(
              s.microSlotRoundsDone,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          } else if (s.elapsedMs - s.microSlot.spawnElapsedMs >= s.microSlot.maxTimeMs) {
            s.misses += 1;
            s.streak = 0;
            applyAdaptiveStep(s, -0.45, cfg.adaptiveMode, now);
            s.feedbacks.push({
              x: s.width * 0.5,
              y: 56,
              text: 'Slot Timeout',
              color: themeRef.current.warn,
              createdAt: now,
            });
            s.microSlotRoundsDone += 1;
            s.microSlot = spawnMicroSlotRound(
              s.microSlotRoundsDone,
              s.liveTier,
              s.width,
              s.height,
              s.elapsedMs
            );
          }
        }

        // Velocity calculation using full sub-frame coalesced arc distance
        const fallbackDist = distance(s.cursor, s.prevCursor);
        const stepDist = Math.max(s.frameDistanceAccum, fallbackDist);
        const instSpeed = stepDist / Math.max(0.001, dt / 1000);
        s.prevCursor = { ...s.cursor };
        s.frameDistanceAccum = 0;
        if (stepDist > 0.2) {
          s.speedSamples.push(instSpeed);
          if (s.speedSamples.length > 240) s.speedSamples.shift();
        }

        // Trail & Path adherence evaluation
        let currentTone: StatusTone = 'nominal';
        let statusLabel = 'Nominal';
        let subMetricLabel = 'Streak';
        let subMetricValue = `${s.streak}`;

        if (cfg.drillId === 'path' && s.pathPoints.length > 1) {
          const corridorHalf = getPathCorridorHalf(s.liveTier, s.livePrecisionFactor);
          if (waitingForPathStart) {
            currentTone = 'drifting';
            statusLabel = 'Move to Start Gate';
            subMetricLabel = 'Track';
            subMetricValue = `#${s.pathIndex + 1} Ready`;
          } else {
            const gatePt = samplePolylineAt(s.pathPoints, s.pathProgress);

            // Closest distance to every segment of the path (no skipped segments)
            let minPathDist = Infinity;
            for (let i = 0; i < s.pathPoints.length - 1; i++) {
              const d = distToSegment(s.cursor, s.pathPoints[i], s.pathPoints[i + 1]);
              if (d < minPathDist) minPathDist = d;
            }
            const gateDist = distance(s.cursor, gatePt);
            const onCorridor = minPathDist <= corridorHalf;
            const nearGate = gateDist <= corridorHalf * 3.1;

            s.pathTotalFrames += 1;
            s.pathWindowTotal += 1;
            if (onCorridor && nearGate) {
              s.pathOnFrames += 1;
              s.pathWindowOn += 1;
              currentTone = minPathDist > corridorHalf * 0.72 ? 'drifting' : 'nominal';
              statusLabel = currentTone === 'drifting' ? 'Near Edge' : 'On Track';
            } else {
              currentTone = 'critical';
              statusLabel = onCorridor ? 'Behind Gate' : 'Off Path';
            }
            s.driftSamples.push(minPathDist);
            if (s.driftSamples.length > 300) s.driftSamples.shift();

            // Adaptive window every ~1.5 seconds (90 frames)
            if (cfg.adaptiveMode && s.pathWindowTotal >= 90) {
              const windowAcc = s.pathWindowOn / s.pathWindowTotal;
              if (windowAcc >= 0.85) {
                applyAdaptiveStep(s, 0.35, true, now);
              } else if (windowAcc < 0.45) {
                applyAdaptiveStep(s, -0.65, true, now);
              } else if (windowAcc < 0.65) {
                applyAdaptiveStep(s, -0.35, true, now);
              }
              s.pathWindowOn = 0;
              s.pathWindowTotal = 0;
            }

            subMetricLabel = 'Corridor';
            subMetricValue = `${Math.round(corridorHalf * 2)} px`;
          }
        } else if (cfg.drillId === 'dexterity' && s.dexTarget) {
          const d = distance(s.cursor, s.dexTarget);
          currentTone = d <= s.dexTarget.radius ? 'nominal' : 'drifting';
          statusLabel = d <= s.dexTarget.radius ? 'Target Lock' : 'Seeking';
          subMetricLabel = 'Target Ø';
          subMetricValue = `${Math.round(s.dexTarget.radius * 2)} px`;
        } else if (cfg.drillId === 'stability' && s.stabTarget) {
          const d = distance(s.cursor, s.stabTarget);
          currentTone = d <= s.stabTarget.outerRadius ? 'nominal' : 'drifting';
          statusLabel =
            s.stabTarget.requiredButton === 'right' ? 'Right-Click Cue' : 'Left-Click Cue';
          subMetricLabel = 'Last Drift';
          const lastD = s.driftSamples[s.driftSamples.length - 1];
          subMetricValue = lastD !== undefined ? `${lastD.toFixed(1)} px` : '0.0 px';
        } else if (cfg.drillId === 'drag_lasso' && s.dragLasso) {
          subMetricLabel = 'Phase';
          subMetricValue = s.dragLasso.kind === 'dock' ? 'Precision Dock' : 'Lasso Loop';
          statusLabel = s.dragLasso.kind === 'dock' ? 'Drag to Bay' : 'Encircle Blue';
        } else if (cfg.drillId === 'scroll_thumb' && s.scrollState) {
          const inBand =
            Math.abs(s.scrollState.needleValue - s.scrollState.bandCenter) <=
            s.scrollState.bandHalfWidth;
          currentTone = inBand ? 'nominal' : 'drifting';
          statusLabel = inBand ? 'In Band — Confirm' : 'Scroll to Band';
          subMetricLabel = 'Confirm Key';
          subMetricValue =
            s.scrollState.confirmAction === 'middle'
              ? 'Middle Click / Space'
              : s.scrollState.confirmAction === 'thumb'
              ? 'Thumb Btn / Space'
              : 'Space / Click';
        } else if (cfg.drillId === 'pursuit' && s.pursuitState) {
          const ps = s.pursuitState;
          const d = distance(s.cursor, ps.pos);
          ps.totalFrames += 1;
          ps.windowTotalFrames += 1;
          if (d <= ps.zoneRadius) {
            ps.totalOnFrames += 1;
            ps.windowOnFrames += 1;
            currentTone = d > ps.zoneRadius * 0.72 ? 'drifting' : 'nominal';
            statusLabel = d <= ps.zoneRadius * 0.4 ? 'Core Lock' : 'Tracking';
          } else {
            currentTone = 'critical';
            statusLabel = 'Off Target';
          }
          s.driftSamples.push(d);
          if (s.driftSamples.length > 300) s.driftSamples.shift();
          subMetricLabel = 'Lock Zone';
          subMetricValue = `${Math.round(ps.zoneRadius * 2)} px`;
        } else if (cfg.drillId === 'double_tap' && s.doubleTapTarget) {
          const tgt = s.doubleTapTarget;
          const d = distance(s.cursor, tgt);
          currentTone = d <= tgt.radius ? 'nominal' : 'drifting';
          statusLabel = tgt.firstTapPos ? 'Tap 2 Rapidly' : 'Double-Tap Ring';
          subMetricLabel = 'Max Slip';
          subMetricValue = `${tgt.maxInterTapDriftPx.toFixed(1)} px`;
        } else if (cfg.drillId === 'micro_slot' && s.microSlot) {
          const ms = s.microSlot;
          const slotErr = Math.abs(ms.handleOffset - ms.slotOffset);
          const aligned = slotErr <= ms.tolerancePx;
          currentTone = aligned ? 'nominal' : ms.dragging ? 'drifting' : 'nominal';
          statusLabel = aligned
            ? 'Aligned — Release'
            : ms.dragging
            ? `Offset ${slotErr.toFixed(1)}px`
            : 'Nudge Handle to Notch';
          subMetricLabel = 'Notch Width';
          subMetricValue = `±${ms.tolerancePx.toFixed(1)} px`;
        }

        s.lastSampleTone = currentTone;
        const lastTrail = s.trail[s.trail.length - 1];
        if (!lastTrail || distance(lastTrail, s.cursor) >= 1.2 || now - lastTrail.t >= 28) {
          s.trail.push({ x: s.cursor.x, y: s.cursor.y, t: now, tone: currentTone });
        }
        s.trail = s.trail.filter((pt) => now - pt.t < 420);
        s.feedbacks = s.feedbacks.filter((fb) => now - fb.createdAt < 950);

        const computeLiveAccuracy = () => {
          if (cfg.drillId === 'path') {
            return s.pathTotalFrames > 0 ? (s.pathOnFrames / s.pathTotalFrames) * 100 : 100;
          }
          if (cfg.drillId === 'pursuit') {
            const total = s.pursuitState?.totalFrames ?? 0;
            const on = s.pursuitState?.totalOnFrames ?? 0;
            return total > 0 ? (on / total) * 100 : 100;
          }
          return s.hits + s.misses > 0 ? (s.hits / (s.hits + s.misses)) * 100 : 100;
        };

        // Sparkline sampling every 500ms
        if (now - s.lastSparkSampleMs >= 500) {
          s.lastSparkSampleMs = now;
          s.sparkline.push(Math.round(computeLiveAccuracy()));
          if (s.sparkline.length > 32) s.sparkline.shift();
        }

        // Emit HUD telemetry at ~10Hz
        if (now - s.lastHudEmit >= 100) {
          s.lastHudEmit = now;
          const accuracyPct = computeLiveAccuracy();
          const avgSpeed =
            s.speedSamples.length > 0
              ? s.speedSamples.reduce((a, b) => a + b, 0) / s.speedSamples.length
              : 0;
          const avgDrift =
            s.driftSamples.length > 0
              ? s.driftSamples.reduce((a, b) => a + b, 0) / s.driftSamples.length
              : 0;
          const elapsedSec = Math.max(0.5, s.elapsedMs / 1000);
          const liveEffTier = calculateEffectiveTier(
            s.liveTier,
            s.liveSpeedFactor,
            s.livePrecisionFactor
          );
          const throughput =
            cfg.drillId === 'dexterity'
              ? s.throughputBitsTotal / elapsedSec
              : (s.hits / elapsedSec) * (1 + liveEffTier * 0.2);

          onLiveMetricsRef.current({
            accuracyPct: Number(accuracyPct.toFixed(1)),
            speedPxPerSec: Math.round(avgSpeed),
            lateralDriftPx: Number(avgDrift.toFixed(2)),
            throughputBitsPerSec: Number(throughput.toFixed(2)),
            hits: s.hits,
            misses: s.misses,
            currentStreak: s.streak,
            bestStreak: s.bestStreak,
            liveTier: Number(s.liveTier.toFixed(1)),
            liveSpeedFactor: Number(s.liveSpeedFactor.toFixed(1)),
            livePrecisionFactor: Number(s.livePrecisionFactor.toFixed(1)),
            statusTone: currentTone,
            statusLabel,
            timeRemainingSec: Math.max(0, Math.ceil((durationMs - s.elapsedMs) / 1000)),
            progressPct: clamp((s.elapsedMs / durationMs) * 100, 0, 100),
            cursorX: Math.round(s.cursor.x),
            cursorY: Math.round(s.cursor.y),
            sparkline: [...s.sparkline],
            subMetricLabel,
            subMetricValue,
          });
        }

        if (s.elapsedMs >= durationMs) {
          finalizeRun();
        }
      }

      // Render clinical background grid
      renderCanvas(ctx, s, cfg, state, now);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const renderCanvas = (
    ctx: CanvasRenderingContext2D,
    s: typeof simRef.current,
    cfg: DrillConfig,
    state: DrillRunState,
    now: number
  ) => {
    const { width: w, height: h } = s;
    const t = themeRef.current;
    ctx.clearRect(0, 0, w, h);

    // Subtle clinical millimeter grid (24px pitch)
    ctx.fillStyle = t.canvasBg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = t.gridMinor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 24; x < w; x += 24) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = 24; y < h; y += 24) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();

    // Major 120px axes
    ctx.strokeStyle = t.gridMajor;
    ctx.beginPath();
    for (let x = 120; x < w; x += 120) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = 120; y < h; y += 120) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();

    // Preview path/reticle even while idle so the stage is never empty
    if (cfg.drillId === 'path') {
      const pts =
        s.pathPoints.length > 1
          ? s.pathPoints
          : buildSplinePath(PATH_TEMPLATES[0], w, h);
      const corridorHalf = getPathCorridorHalf(s.liveTier, s.livePrecisionFactor);

      // Corridor outer fill
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = t.corridorOuter;
      ctx.lineWidth = corridorHalf * 2;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      // Inner crisp corridor track
      ctx.strokeStyle = t.corridorInner;
      ctx.lineWidth = corridorHalf * 2 - 2;
      ctx.stroke();

      // Centerline dashed guide
      ctx.strokeStyle = t.corridorCenter;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Start & End markers
      const startPt = pts[0];
      const endPt = pts[pts.length - 1];
      const waitingStart = state === 'running' && s.pathWaitingForStart;

      // Finish pin
      ctx.fillStyle = t.ok;
      ctx.beginPath();
      ctx.arc(endPt.x, endPt.y, 5, 0, Math.PI * 2);
      ctx.fill();

      // Dashed cue from cursor to Start Gate while waiting
      if (waitingStart) {
        ctx.strokeStyle = t.corridorCenter;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(s.cursor.x, s.cursor.y);
        ctx.lineTo(startPt.x, startPt.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Moving pacing gate (smoothly interpolated along spline)
      const gate = waitingStart ? startPt : samplePolylineAt(pts, s.pathProgress);
      const gateRadius = waitingStart
        ? Math.max(26, corridorHalf * 1.15)
        : corridorHalf * 0.92;

      ctx.fillStyle = t.accentSoftRgba;
      ctx.strokeStyle = t.accent;
      ctx.lineWidth = waitingStart ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, gateRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = t.accent;
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      if (waitingStart) {
        ctx.fillStyle = t.accent;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = startPt.x < w * 0.25 ? 'left' : startPt.x > w * 0.75 ? 'right' : 'center';
        const labelY = startPt.y > 54 ? startPt.y - gateRadius - 10 : startPt.y + gateRadius + 18;
        ctx.fillText('ENTER START GATE', startPt.x, labelY);
      }
      ctx.restore();
    } else if (cfg.drillId === 'dexterity') {
      if (s.nextDexPreview && state === 'running') {
        ctx.save();
        ctx.strokeStyle = t.previewStroke;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        if (s.dexTarget) {
          ctx.beginPath();
          ctx.moveTo(s.dexTarget.x, s.dexTarget.y);
          ctx.lineTo(s.nextDexPreview.x, s.nextDexPreview.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = t.previewFill;
        ctx.beginPath();
        ctx.arc(s.nextDexPreview.x, s.nextDexPreview.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const tgt = s.dexTarget ?? {
        x: w * 0.5,
        y: h * 0.5,
        radius: 28,
        spawnElapsedMs: 0,
        maxTimeMs: 2000,
        distanceFromPrev: 200,
      };
      const remainRatio =
        state === 'running'
          ? clamp(1 - (s.elapsedMs - tgt.spawnElapsedMs) / tgt.maxTimeMs, 0, 1)
          : 0.75;

      ctx.save();
      // Countdown outer ring
      ctx.strokeStyle = remainRatio < 0.3 ? t.warn : t.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        tgt.x,
        tgt.y,
        tgt.radius + 7,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * remainRatio
      );
      ctx.stroke();

      // Target body
      ctx.fillStyle = t.accentSoftRgba;
      ctx.strokeStyle = t.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tgt.x, tgt.y, tgt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bullseye center
      ctx.fillStyle = t.accent;
      ctx.beginPath();
      ctx.arc(tgt.x, tgt.y, Math.max(3.5, tgt.radius * 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (cfg.drillId === 'stability') {
      const tgt = s.stabTarget ?? {
        x: w * 0.5,
        y: h * 0.5,
        baseX: w * 0.5,
        baseY: h * 0.5,
        outerRadius: 26,
        innerRadius: 10,
        requiredButton: 'left' as const,
        phase: 0,
        spawnElapsedMs: 0,
        maxTimeMs: 3600,
      };
      const isRight = tgt.requiredButton === 'right';
      const primary = isRight ? t.warn : t.accent;
      const fillTint = isRight ? t.warnSoftRgba : t.accentSoftRgba;
      const remainRatio =
        state === 'running'
          ? clamp(1 - (s.elapsedMs - tgt.spawnElapsedMs) / tgt.maxTimeMs, 0, 1)
          : 0.85;

      ctx.save();
      // Trial countdown ring around target
      ctx.strokeStyle = remainRatio < 0.3 ? t.warn : primary;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(
        tgt.x,
        tgt.y,
        tgt.outerRadius + 6,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * remainRatio
      );
      ctx.stroke();

      // Outer drift tolerance ring
      ctx.fillStyle = fillTint;
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.arc(tgt.x, tgt.y, tgt.outerRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner bullseye zone
      ctx.strokeStyle = primary;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(tgt.x, tgt.y, tgt.innerRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Horizontal & vertical stability crosshairs
      ctx.strokeStyle = t.corridorCenter;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tgt.x - tgt.outerRadius - 10, tgt.y);
      ctx.lineTo(tgt.x + tgt.outerRadius + 10, tgt.y);
      ctx.moveTo(tgt.x, tgt.y - tgt.outerRadius - 10);
      ctx.lineTo(tgt.x, tgt.y + tgt.outerRadius + 10);
      ctx.stroke();

      // Cue label above reticle
      ctx.fillStyle = primary;
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        isRight ? 'RIGHT CLICK' : 'LEFT CLICK',
        tgt.x,
        tgt.y - tgt.outerRadius - 16
      );
      ctx.restore();
    } else if (cfg.drillId === 'drag_lasso') {
      const dl =
        s.dragLasso ??
        ({
          kind: 'dock',
          start: { x: w * 0.2, y: h * 0.5 },
          dock: { x: w * 0.8, y: h * 0.5 },
          blockPos: { x: w * 0.2, y: h * 0.5 },
          blockRadius: 17,
          dockRadius: 28,
          dragging: false,
          obstacles: [
            { x: w * 0.5, y: h * 0.42, r: 20 },
            { x: w * 0.5, y: h * 0.58, r: 20 },
          ],
          spawnElapsedMs: 0,
          maxTimeMs: 6500,
        } as DragDockRound);

      const remainMs = Math.max(0, dl.maxTimeMs - (s.elapsedMs - dl.spawnElapsedMs));
      const remainRatio = state === 'running' ? clamp(remainMs / dl.maxTimeMs, 0, 1) : 1;

      ctx.save();
      // Top trial timer bar
      if (state === 'running') {
        const barW = 180;
        const barX = w * 0.5 - barW * 0.5;
        ctx.fillStyle = t.corridorInner;
        ctx.fillRect(barX, 18, barW, 5);
        ctx.fillStyle = remainRatio < 0.3 ? t.warn : t.accent;
        ctx.fillRect(barX, 18, barW * remainRatio, 5);
        ctx.fillStyle = remainRatio < 0.3 ? t.warn : t.textSecondary;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${dl.kind === 'dock' ? 'DOCK TRIAL' : 'LASSO TRIAL'} · ${(remainMs / 1000).toFixed(1)}s`,
          w * 0.5,
          36
        );
      }

      if (dl.kind === 'dock') {
        // Dashed transfer line
        ctx.strokeStyle = t.previewStroke;
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(dl.start.x, dl.start.y);
        ctx.lineTo(dl.dock.x, dl.dock.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Obstacles
        dl.obstacles.forEach((obs) => {
          ctx.fillStyle = t.warnSoftRgba;
          ctx.strokeStyle = t.warn;
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // Target Dock Bay
        ctx.fillStyle = t.okSoftRgba;
        ctx.strokeStyle = t.ok;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dl.dock.x, dl.dock.y, dl.dockRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = t.ok;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('DOCK BAY', dl.dock.x, dl.dock.y - dl.dockRadius - 10);

        // Draggable Block
        ctx.fillStyle = dl.dragging ? t.accentHover : t.accent;
        ctx.beginPath();
        ctx.arc(dl.blockPos.x, dl.blockPos.y, dl.blockRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.accentFg;
        ctx.beginPath();
        ctx.arc(dl.blockPos.x, dl.blockPos.y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Lasso targets (Accent) & hazards (Warn)
        dl.hazards.forEach((hz) => {
          ctx.fillStyle = t.warnSoftRgba;
          ctx.strokeStyle = t.warn;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = t.warn;
          ctx.beginPath();
          ctx.moveTo(hz.x - 4, hz.y - 4);
          ctx.lineTo(hz.x + 4, hz.y + 4);
          ctx.moveTo(hz.x + 4, hz.y - 4);
          ctx.lineTo(hz.x - 4, hz.y + 4);
          ctx.stroke();
        });

        dl.targets.forEach((tg) => {
          ctx.fillStyle = t.accentSoftRgba;
          ctx.strokeStyle = t.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        if (dl.lassoPoints.length > 1) {
          ctx.strokeStyle = t.accent;
          ctx.fillStyle = t.accentSoftRgba;
          ctx.lineWidth = 2;
          ctx.beginPath();
          dl.lassoPoints.forEach((p, idx) =>
            idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
          );
          ctx.stroke();
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (cfg.drillId === 'scroll_thumb') {
      const { trackTop, trackHeight } = getScrollTrackBounds(h);
      const st =
        s.scrollState ??
        ({
          needleValue: 500,
          bandCenter: 320,
          bandHalfWidth: getScrollBandHalf(s.liveTier, s.livePrecisionFactor, h),
          confirmAction: 'space_or_click',
          inBandMs: 0,
          lastWheelTime: now,
          spawnElapsedMs: 0,
          maxTimeMs: 5600,
        } as ScrollThumbState);

      const centerX = w * 0.5;
      const valToY = (v: number) => trackTop + (clamp(v, 0, 1000) / 1000) * trackHeight;
      const remainMs = Math.max(0, st.maxTimeMs - (s.elapsedMs - st.spawnElapsedMs));
      const remainRatio = state === 'running' ? clamp(remainMs / st.maxTimeMs, 0, 1) : 1;

      ctx.save();
      // Vernier rail background
      ctx.fillStyle = t.corridorInner;
      ctx.strokeStyle = t.corridorOuter;
      ctx.lineWidth = 1.5;
      ctx.fillRect(centerX - 54, trackTop, 108, trackHeight);
      ctx.strokeRect(centerX - 54, trackTop, 108, trackHeight);

      // Tick marks every 50 units
      ctx.strokeStyle = t.corridorCenter;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      for (let v = 0; v <= 1000; v += 50) {
        const y = valToY(v);
        const major = v % 200 === 0;
        ctx.beginPath();
        ctx.moveTo(centerX - 54, y);
        ctx.lineTo(centerX - (major ? 30 : 42), y);
        ctx.moveTo(centerX + 54, y);
        ctx.lineTo(centerX + (major ? 30 : 42), y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Target Band strictly bounded within vernier box
      const bandTop = valToY(st.bandCenter - st.bandHalfWidth);
      const bandBot = valToY(st.bandCenter + st.bandHalfWidth);
      const inBand =
        Math.abs(st.needleValue - st.bandCenter) <= st.bandHalfWidth;

      ctx.fillStyle = inBand ? t.okSoftRgba : t.accentSoftRgba;
      ctx.strokeStyle = inBand ? t.ok : t.accent;
      ctx.lineWidth = 2;
      ctx.fillRect(centerX - 54, bandTop, 108, Math.max(12, bandBot - bandTop));
      ctx.strokeRect(centerX - 54, bandTop, 108, Math.max(12, bandBot - bandTop));

      // Live Needle
      const needleY = valToY(st.needleValue);
      ctx.strokeStyle = inBand ? t.ok : t.textPrimary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(centerX - 74, needleY);
      ctx.lineTo(centerX + 74, needleY);
      ctx.stroke();

      // Side readout kept safely inside canvas bounds
      ctx.fillStyle = inBand ? t.ok : t.textPrimary;
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      const readoutX = Math.min(centerX + 86, w - 125);
      const readoutY = clamp(needleY + 4, trackTop + 14, trackTop + trackHeight - 6);
      ctx.fillText(
        inBand
          ? `VAL ${Math.round(st.needleValue)} · IN BAND`
          : `VAL ${Math.round(st.needleValue)}`,
        readoutX,
        readoutY
      );

      ctx.fillStyle = inBand ? t.ok : t.textSecondary;
      ctx.font = '500 13px "DM Sans", sans-serif';
      const actionText =
        st.confirmAction === 'middle'
          ? 'Confirm: Middle Click (or Spacebar)'
          : st.confirmAction === 'thumb'
          ? 'Confirm: Thumb Side Button (or Spacebar)'
          : 'Confirm: Click Inside Band (or Spacebar)';
      ctx.textAlign = 'center';
      ctx.fillText(actionText, centerX, 24);

      if (state === 'running') {
        const barW = 140;
        ctx.fillStyle = t.corridorInner;
        ctx.fillRect(centerX - barW * 0.5, 34, barW, 4);
        ctx.fillStyle = remainRatio < 0.3 ? t.warn : t.accent;
        ctx.fillRect(centerX - barW * 0.5, 34, barW * remainRatio, 4);
      }
      ctx.restore();
    } else if (cfg.drillId === 'pursuit') {
      const params = getPursuitParams(s.liveTier, s.liveSpeedFactor, s.livePrecisionFactor);
      const ps =
        s.pursuitState ??
        ({
          pos: { x: w * 0.5, y: h * 0.5 },
          fromPt: { x: w * 0.3, y: h * 0.5 },
          toPt: { x: w * 0.72, y: h * 0.42 },
          segmentProgress: 0.4,
          segmentDist: 280,
          curveAmp: 36,
          zoneRadius: params.zoneRadius,
          windowElapsedMs: 0,
          windowOnFrames: 0,
          windowTotalFrames: 0,
          totalOnFrames: 0,
          totalFrames: 0,
        } as PursuitState);

      const distToTarget = distance(s.cursor, ps.pos);
      const isLocked = state === 'running' && distToTarget <= ps.zoneRadius;
      const winRemain = clamp(1 - ps.windowElapsedMs / params.windowMs, 0, 1);

      ctx.save();
      // Subtle upcoming waypoint trajectory cue
      ctx.strokeStyle = t.previewStroke;
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ps.pos.x, ps.pos.y);
      ctx.lineTo(ps.toPt.x, ps.toPt.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Waypoint pin
      ctx.fillStyle = t.previewFill;
      ctx.strokeStyle = t.previewStroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(ps.toPt.x, ps.toPt.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tether line when cursor drifts outside lock zone during active run
      if (state === 'running' && !isLocked) {
        ctx.strokeStyle = t.warn;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.cursor.x, s.cursor.y);
        ctx.lineTo(ps.pos.x, ps.pos.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Window timer arc around pursuit orb
      if (state === 'running') {
        ctx.strokeStyle = isLocked ? t.ok : t.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(
          ps.pos.x,
          ps.pos.y,
          ps.zoneRadius + 6,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * winRemain
        );
        ctx.stroke();
      }

      // Pursuit lock zone
      ctx.fillStyle = isLocked ? t.okSoftRgba : t.accentSoftRgba;
      ctx.strokeStyle = isLocked ? t.ok : t.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ps.pos.x, ps.pos.y, ps.zoneRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner core
      ctx.fillStyle = isLocked ? t.ok : t.accent;
      ctx.beginPath();
      ctx.arc(ps.pos.x, ps.pos.y, Math.max(4, ps.zoneRadius * 0.24), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isLocked ? t.ok : t.textSecondary;
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        isLocked ? 'TRACK LOCKED' : 'HOLD CURSOR IN ORB',
        ps.pos.x,
        clamp(ps.pos.y - ps.zoneRadius - 12, 24, h - 24)
      );
      ctx.restore();
    } else if (cfg.drillId === 'double_tap') {
      const params = getDoubleTapParams(s.liveTier, s.liveSpeedFactor, s.livePrecisionFactor);
      const tgt = s.doubleTapTarget ?? {
        x: w * 0.5,
        y: h * 0.5,
        radius: params.radius,
        spawnElapsedMs: 0,
        maxAcquireTimeMs: params.maxAcquireTimeMs,
        cadenceWindowMs: params.cadenceWindowMs,
        maxInterTapDriftPx: params.maxInterTapDriftPx,
        firstTapPos: null,
        firstTapElapsedMs: null,
      };
      const awaitingSecond = tgt.firstTapPos !== null && tgt.firstTapElapsedMs !== null;
      const remainRatio =
        state !== 'running'
          ? 0.85
          : awaitingSecond
          ? clamp(
              1 - (s.elapsedMs - (tgt.firstTapElapsedMs ?? 0)) / tgt.cadenceWindowMs,
              0,
              1
            )
          : clamp(1 - (s.elapsedMs - tgt.spawnElapsedMs) / tgt.maxAcquireTimeMs, 0, 1);

      ctx.save();
      const ringColor = awaitingSecond
        ? remainRatio < 0.35
          ? t.warn
          : t.ok
        : remainRatio < 0.3
        ? t.warn
        : t.accent;

      // Countdown outer ring
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        tgt.x,
        tgt.y,
        tgt.radius + 7,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * remainRatio
      );
      ctx.stroke();

      // Target body
      ctx.fillStyle = awaitingSecond ? t.okSoftRgba : t.accentSoftRgba;
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tgt.x, tgt.y, tgt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Allowed slip halo centered on Tap 1 when awaiting Tap 2
      if (awaitingSecond && tgt.firstTapPos) {
        ctx.strokeStyle = t.ok;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(
          tgt.firstTapPos.x,
          tgt.firstTapPos.y,
          tgt.maxInterTapDriftPx,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = t.ok;
        ctx.beginPath();
        ctx.arc(tgt.firstTapPos.x, tgt.firstTapPos.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = t.accent;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(tgt.x, tgt.y, Math.min(tgt.radius * 0.6, tgt.maxInterTapDriftPx), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = ringColor;
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        awaitingSecond ? 'TAP 2 NOW' : 'DOUBLE-TAP',
        tgt.x,
        clamp(tgt.y - tgt.radius - 14, 24, h - 24)
      );
      ctx.restore();
    } else if (cfg.drillId === 'micro_slot') {
      const bounds = getDragLassoBounds(w, h);
      const ms =
        s.microSlot ??
        ({
          axis: 'horizontal',
          railCenter: h * 0.5,
          railStart: bounds.minX + 36,
          railEnd: bounds.maxX - 36,
          startOffset: bounds.minX + 54,
          slotOffset: w * 0.66,
          bumperStart: w * 0.66 + 28,
          bumperEnd: w * 0.66 + 60,
          handleOffset: bounds.minX + 54,
          tolerancePx: 9,
          chipRadius: 15,
          dragging: false,
          grabDelta: 0,
          spawnElapsedMs: 0,
          maxTimeMs: 5600,
        } as MicroSlotRound);

      const remainMs = Math.max(0, ms.maxTimeMs - (s.elapsedMs - ms.spawnElapsedMs));
      const remainRatio = state === 'running' ? clamp(remainMs / ms.maxTimeMs, 0, 1) : 1;
      const errPx = Math.abs(ms.handleOffset - ms.slotOffset);
      const aligned = errPx <= ms.tolerancePx;

      ctx.save();
      if (state === 'running') {
        const barW = 180;
        const barX = w * 0.5 - barW * 0.5;
        ctx.fillStyle = t.corridorInner;
        ctx.fillRect(barX, 18, barW, 5);
        ctx.fillStyle = remainRatio < 0.3 ? t.warn : t.accent;
        ctx.fillRect(barX, 18, barW * remainRatio, 5);
        ctx.fillStyle = remainRatio < 0.3 ? t.warn : t.textSecondary;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          `FINE SLOTTING · ${(remainMs / 1000).toFixed(1)}s`,
          w * 0.5,
          36
        );
      }

      const trackThick = 28;
      if (ms.axis === 'horizontal') {
        const y = ms.railCenter;
        // Guide rail
        ctx.fillStyle = t.corridorInner;
        ctx.strokeStyle = t.corridorOuter;
        ctx.lineWidth = 1.5;
        ctx.fillRect(
          ms.railStart,
          y - trackThick * 0.5,
          ms.railEnd - ms.railStart,
          trackThick
        );
        ctx.strokeRect(
          ms.railStart,
          y - trackThick * 0.5,
          ms.railEnd - ms.railStart,
          trackThick
        );

        // Overshoot red bumper zone
        ctx.fillStyle = t.warnSoftRgba;
        ctx.strokeStyle = t.err;
        ctx.lineWidth = 1.5;
        ctx.fillRect(
          ms.bumperStart,
          y - trackThick * 0.5,
          ms.bumperEnd - ms.bumperStart,
          trackThick
        );
        ctx.strokeRect(
          ms.bumperStart,
          y - trackThick * 0.5,
          ms.bumperEnd - ms.bumperStart,
          trackThick
        );

        // Target slot notch
        const notchW = ms.tolerancePx * 2 + ms.chipRadius * 2;
        ctx.fillStyle = aligned ? t.okSoftRgba : t.accentSoftRgba;
        ctx.strokeStyle = aligned ? t.ok : t.accent;
        ctx.lineWidth = 2;
        ctx.fillRect(ms.slotOffset - notchW * 0.5, y - 24, notchW, 48);
        ctx.strokeRect(ms.slotOffset - notchW * 0.5, y - 24, notchW, 48);

        // Center notch hairline
        ctx.strokeStyle = aligned ? t.ok : t.accent;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ms.slotOffset, y - 28);
        ctx.lineTo(ms.slotOffset, y + 28);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = aligned ? t.ok : t.textSecondary;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          aligned ? 'ALIGNED · RELEASE' : `NOTCH ±${ms.tolerancePx.toFixed(1)}px`,
          ms.slotOffset,
          y - 34
        );

        // Draggable Handle Chip
        ctx.fillStyle = aligned ? t.ok : ms.dragging ? t.accentHover : t.accent;
        ctx.beginPath();
        ctx.arc(ms.handleOffset, y, ms.chipRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.accentFg;
        ctx.fillRect(ms.handleOffset - 1.5, y - 7, 3, 14);
      } else {
        const x = ms.railCenter;
        ctx.fillStyle = t.corridorInner;
        ctx.strokeStyle = t.corridorOuter;
        ctx.lineWidth = 1.5;
        ctx.fillRect(
          x - trackThick * 0.5,
          ms.railStart,
          trackThick,
          ms.railEnd - ms.railStart
        );
        ctx.strokeRect(
          x - trackThick * 0.5,
          ms.railStart,
          trackThick,
          ms.railEnd - ms.railStart
        );

        // Overshoot bumper
        ctx.fillStyle = t.warnSoftRgba;
        ctx.strokeStyle = t.err;
        ctx.lineWidth = 1.5;
        ctx.fillRect(
          x - trackThick * 0.5,
          ms.bumperStart,
          trackThick,
          ms.bumperEnd - ms.bumperStart
        );
        ctx.strokeRect(
          x - trackThick * 0.5,
          ms.bumperStart,
          trackThick,
          ms.bumperEnd - ms.bumperStart
        );

        // Target slot notch
        const notchH = ms.tolerancePx * 2 + ms.chipRadius * 2;
        ctx.fillStyle = aligned ? t.okSoftRgba : t.accentSoftRgba;
        ctx.strokeStyle = aligned ? t.ok : t.accent;
        ctx.lineWidth = 2;
        ctx.fillRect(x - 24, ms.slotOffset - notchH * 0.5, 48, notchH);
        ctx.strokeRect(x - 24, ms.slotOffset - notchH * 0.5, 48, notchH);

        ctx.strokeStyle = aligned ? t.ok : t.accent;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x - 28, ms.slotOffset);
        ctx.lineTo(x + 28, ms.slotOffset);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = aligned ? t.ok : t.textSecondary;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = x > w * 0.65 ? 'right' : 'left';
        const labelX = x > w * 0.65 ? x - 34 : x + 34;
        ctx.fillText(
          aligned ? 'ALIGNED · RELEASE' : `NOTCH ±${ms.tolerancePx.toFixed(1)}px`,
          labelX,
          ms.slotOffset + 4
        );

        ctx.fillStyle = aligned ? t.ok : ms.dragging ? t.accentHover : t.accent;
        ctx.beginPath();
        ctx.arc(x, ms.handleOffset, ms.chipRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.accentFg;
        ctx.fillRect(x - 7, ms.handleOffset - 1.5, 14, 3);
      }
      ctx.restore();
    }

    // Cursor Trail (active during running)
    if (s.trail.length > 1 && state === 'running') {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < s.trail.length; i++) {
        const prev = s.trail[i - 1];
        const curr = s.trail[i];
        const age = (now - curr.t) / 420;
        const alpha = clamp(1 - age, 0, 1);
        ctx.strokeStyle =
          curr.tone === 'critical'
            ? `rgba(${t.trailErrRgba}, ${alpha * 0.75})`
            : curr.tone === 'drifting'
            ? `rgba(${t.trailWarnRgba}, ${alpha * 0.7})`
            : `rgba(${t.trailOkRgba}, ${alpha * 0.8})`;
        ctx.lineWidth = 2.5 * alpha + 0.8;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Floating Feedback & Vector Drift Arrows
    s.feedbacks.forEach((fb) => {
      const age = (now - fb.createdAt) / 950;
      const alpha = clamp(1 - age, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (fb.vectorFrom && fb.vectorTo) {
        // Amplify tiny drift vector visually x4 so user sees direction clearly
        const dx = fb.vectorTo.x - fb.vectorFrom.x;
        const dy = fb.vectorTo.y - fb.vectorFrom.y;
        const endX = fb.vectorFrom.x + dx * 4;
        const endY = fb.vectorFrom.y + dy * 4;
        ctx.strokeStyle = fb.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fb.vectorFrom.x, fb.vectorFrom.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.fillStyle = fb.color;
        ctx.beginPath();
        ctx.arc(endX, endY, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = fb.color;
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fb.text, fb.x, fb.y - age * 18);
      ctx.restore();
    });

    // Corner live telemetry & adaptive tier overlay
    ctx.save();
    ctx.fillStyle = t.textMuted;
    ctx.font = '500 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    const liveAccPct =
      cfg.drillId === 'path'
        ? s.pathTotalFrames > 0
          ? (s.pathOnFrames / s.pathTotalFrames) * 100
          : 100
        : cfg.drillId === 'pursuit'
        ? (s.pursuitState?.totalFrames ?? 0) > 0
          ? ((s.pursuitState?.totalOnFrames ?? 0) / (s.pursuitState?.totalFrames ?? 1)) * 100
          : 100
        : s.hits + s.misses > 0
        ? (s.hits / (s.hits + s.misses)) * 100
        : 100;
    const remainSec = Math.max(
      0,
      Math.ceil((cfg.durationSec * 1000 - s.elapsedMs) / 1000)
    );
    ctx.fillText(
      state === 'running'
        ? `ACC ${liveAccPct.toFixed(0)}% · ${remainSec}s`
        : `X:${String(Math.round(s.cursor.x)).padStart(4, '0')}  Y:${String(Math.round(s.cursor.y)).padStart(4, '0')}`,
      14,
      h - 14
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = cfg.adaptiveMode ? t.accent : t.textMuted;
    ctx.fillText(
      `LIVE T${s.liveTier.toFixed(1)} · ${s.liveSpeedFactor.toFixed(1)}x/${s.livePrecisionFactor.toFixed(1)}x`,
      w - 14,
      h - 14
    );
    ctx.restore();
  };

  // Pointer & Wheel Handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point2D => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nativeEvt = e.nativeEvent;
    const coalesced =
      typeof nativeEvt.getCoalescedEvents === 'function'
        ? nativeEvt.getCoalescedEvents()
        : [];
    const samples = coalesced.length > 0 ? coalesced : [nativeEvt];
    const s = simRef.current;
    const isRunning = runStateRef.current === 'running';
    const cfg = configRef.current;
    const now = performance.now();

    for (const ev of samples) {
      const pt: Point2D = {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      };
      const moveDelta = distance(s.cursor, pt);
      if (isRunning) {
        s.frameDistanceAccum += moveDelta;
      }
      s.cursor = pt;

      if (!isRunning) continue;

      // Record high-rate sub-frame trail samples for smooth path & pursuit ribbons
      let sampleTone: StatusTone = s.lastSampleTone;
      if (cfg.drillId === 'path' && s.pathPoints.length > 1 && !s.pathWaitingForStart) {
        const corridorHalf = getPathCorridorHalf(s.liveTier, s.livePrecisionFactor);
        let minPathDist = Infinity;
        for (let i = 0; i < s.pathPoints.length - 1; i++) {
          const d = distToSegment(pt, s.pathPoints[i], s.pathPoints[i + 1]);
          if (d < minPathDist) minPathDist = d;
        }
        sampleTone =
          minPathDist <= corridorHalf
            ? minPathDist > corridorHalf * 0.72
              ? 'drifting'
              : 'nominal'
            : 'critical';
      } else if (cfg.drillId === 'pursuit' && s.pursuitState) {
        const d = distance(pt, s.pursuitState.pos);
        sampleTone =
          d <= s.pursuitState.zoneRadius
            ? d > s.pursuitState.zoneRadius * 0.72
              ? 'drifting'
              : 'nominal'
            : 'critical';
      }

      const lastTrail = s.trail[s.trail.length - 1];
      if (!lastTrail || distance(lastTrail, pt) >= 1.5) {
        s.trail.push({ x: pt.x, y: pt.y, t: now, tone: sampleTone });
      }

      if (cfg.drillId === 'stability') {
        s.preClickSamples.push({ x: pt.x, y: pt.y, t: ev.timeStamp || now });
        const latestTs = ev.timeStamp || now;
        s.preClickSamples = s.preClickSamples.filter((p) => latestTs - p.t <= 160);
      }

      if (cfg.drillId === 'drag_lasso' && s.dragLasso) {
        const bounds = getDragLassoBounds(s.width, s.height);
        if (s.dragLasso.kind === 'dock' && s.dragLasso.dragging) {
          const clampedBlock = clampPointToBounds(pt, s.dragLasso.blockRadius, bounds);
          s.dragLasso.blockPos = clampedBlock;
          // Check obstacle collision
          for (const obs of s.dragLasso.obstacles) {
            if (distance(clampedBlock, obs) <= obs.r + s.dragLasso.blockRadius * 0.7) {
              s.dragLasso.dragging = false;
              s.dragLasso.blockPos = { ...s.dragLasso.start };
              s.misses += 1;
              s.streak = 0;
              if (cfg.adaptiveMode) {
                applyAdaptiveStep(s, -0.45, true, now);
                s.dragLasso.dockRadius = clamp(
                  (34 - s.liveTier * 1.7) / s.livePrecisionFactor,
                  12,
                  42
                );
              }
              s.feedbacks.push({
                x: clampedBlock.x,
                y: clampedBlock.y,
                text: 'Obstacle Hit',
                color: themeRef.current.err,
                createdAt: now,
              });
              break;
            }
          }
        } else if (s.dragLasso.kind === 'lasso' && s.dragLasso.drawing) {
          const clampedPt = clampPointToBounds(pt, 4, {
            minX: 4,
            maxX: Math.max(12, s.width - 4),
            minY: 4,
            maxY: Math.max(12, s.height - 4),
          });
          const pts = s.dragLasso.lassoPoints;
          if (pts.length === 0 || distance(pts[pts.length - 1], clampedPt) >= 4) {
            pts.push(clampedPt);
          }
        }
      } else if (cfg.drillId === 'micro_slot' && s.microSlot && s.microSlot.dragging) {
        const ms = s.microSlot;
        const rawCoord = ms.axis === 'horizontal' ? pt.x : pt.y;
        const nextOffset = clamp(rawCoord - ms.grabDelta, ms.railStart, ms.railEnd);
        ms.handleOffset = nextOffset;

        const hitBumper =
          nextOffset >= ms.bumperStart - ms.chipRadius * 0.25 &&
          nextOffset <= ms.bumperEnd + ms.chipRadius * 0.25;
        if (hitBumper) {
          ms.dragging = false;
          ms.handleOffset = ms.startOffset;
          s.misses += 1;
          s.streak = 0;
          if (cfg.adaptiveMode) {
            applyAdaptiveStep(s, -0.45, true, now);
            const updated = getMicroSlotParams(
              s.liveTier,
              s.liveSpeedFactor,
              s.livePrecisionFactor
            );
            ms.tolerancePx = updated.tolerancePx;
          }
          s.feedbacks.push({
            x: ms.axis === 'horizontal' ? nextOffset : ms.railCenter,
            y: ms.axis === 'horizontal' ? ms.railCenter : nextOffset,
            text: 'Overshoot Bumper',
            color: themeRef.current.err,
            createdAt: now,
          });
        }
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 3 || e.button === 4) {
      e.preventDefault();
    }
    const pt = getCanvasPoint(e);
    const s = simRef.current;
    s.cursor = pt;

    if (runStateRef.current !== 'running') return;
    const cfg = configRef.current;
    const now = performance.now();

    if (cfg.drillId === 'dexterity' && s.dexTarget) {
      const distToCenter = distance(pt, s.dexTarget);
      if (distToCenter <= s.dexTarget.radius + 3) {
        const rtMs = Math.max(80, s.elapsedMs - s.dexTarget.spawnElapsedMs);
        const fittsId = Math.log2(
          s.dexTarget.distanceFromPrev / (s.dexTarget.radius * 2) + 1
        );
        s.throughputBitsTotal += fittsId;
        s.hits += 1;
        s.streak += 1;
        s.bestStreak = Math.max(s.bestStreak, s.streak);
        s.driftSamples.push(distToCenter * 0.35);

        applyAdaptiveStep(s, s.streak >= 3 ? 0.25 : 0.15, cfg.adaptiveMode, now);

        s.feedbacks.push({
          x: s.dexTarget.x,
          y: s.dexTarget.y,
          text: `${Math.round(rtMs)}ms`,
          color: themeRef.current.ok,
          createdAt: now,
        });

        const nextPreview = s.nextDexPreview;
        const spawned = spawnDexterityTarget(
          s.dexTarget,
          s.liveTier,
          s.width,
          s.height,
          s.elapsedMs
        );
        if (nextPreview) {
          spawned.x = nextPreview.x;
          spawned.y = nextPreview.y;
          spawned.distanceFromPrev = Math.max(
            spawned.radius * 2,
            distance(s.dexTarget, spawned)
          );
        }
        s.dexTarget = spawned;
        s.nextDexPreview = spawnDexterityTarget(
          spawned,
          s.liveTier,
          s.width,
          s.height,
          s.elapsedMs
        );
      } else {
        s.misses += 1;
        const prevStreak = s.streak;
        s.streak = 0;
        if (cfg.adaptiveMode) {
          applyAdaptiveStep(s, -(prevStreak === 0 ? 0.45 : 0.35), true, now);
          const updated = getDexterityParams(
            s.liveTier,
            s.liveSpeedFactor,
            s.livePrecisionFactor
          );
          s.dexTarget.radius = updated.radius;
          s.dexTarget.maxTimeMs = updated.maxTimeMs;
        }
        s.feedbacks.push({
          x: pt.x,
          y: pt.y,
          text: 'Miss',
          color: themeRef.current.err,
          createdAt: now,
        });
      }
      s.lastClickPos = pt;
    } else if (cfg.drillId === 'stability' && s.stabTarget) {
      s.pointerDownPos = pt;
      s.pointerDownButton = e.button;
    } else if (cfg.drillId === 'drag_lasso' && s.dragLasso) {
      if (s.dragLasso.kind === 'dock') {
        if (distance(pt, s.dragLasso.blockPos) <= s.dragLasso.blockRadius + 10) {
          s.dragLasso.dragging = true;
        }
      } else {
        s.dragLasso.drawing = true;
        s.dragLasso.lassoPoints = [pt];
      }
    } else if (cfg.drillId === 'scroll_thumb' && s.scrollState) {
      const st = s.scrollState;
      const validButton =
        (st.confirmAction === 'middle' && e.button === 1) ||
        (st.confirmAction === 'thumb' && (e.button === 3 || e.button === 4)) ||
        (st.confirmAction === 'space_or_click' && e.button === 0) ||
        e.button === 1 ||
        e.button === 3 ||
        e.button === 4;

      if (validButton) {
        e.preventDefault();
        evaluateScrollConfirm(s, st, false);
      }
    } else if (cfg.drillId === 'double_tap' && s.doubleTapTarget) {
      if (e.button !== 0) return;
      const tgt = s.doubleTapTarget;
      const distToCenter = distance(pt, tgt);

      if (tgt.firstTapPos === null) {
        if (distToCenter <= tgt.radius + 2) {
          tgt.firstTapPos = pt;
          tgt.firstTapElapsedMs = s.elapsedMs;
        } else {
          s.misses += 1;
          s.streak = 0;
          if (cfg.adaptiveMode) {
            applyAdaptiveStep(s, -0.4, true, now);
            const nextParams = getDoubleTapParams(
              s.liveTier,
              s.liveSpeedFactor,
              s.livePrecisionFactor
            );
            tgt.radius = nextParams.radius;
            tgt.maxInterTapDriftPx = nextParams.maxInterTapDriftPx;
            tgt.cadenceWindowMs = nextParams.cadenceWindowMs;
          }
          s.feedbacks.push({
            x: pt.x,
            y: pt.y,
            text: 'Missed Ring',
            color: themeRef.current.err,
            createdAt: now,
          });
        }
      } else {
        const tapDrift = distance(tgt.firstTapPos, pt);
        s.driftSamples.push(tapDrift);
        const inside = distToCenter <= tgt.radius + 2;

        if (inside && tapDrift <= tgt.maxInterTapDriftPx) {
          s.hits += 1;
          s.streak += 1;
          s.bestStreak = Math.max(s.bestStreak, s.streak);
          applyAdaptiveStep(s, s.streak >= 3 ? 0.3 : 0.2, cfg.adaptiveMode, now);
          s.feedbacks.push({
            x: tgt.x,
            y: clamp(tgt.y - tgt.radius - 10, 28, s.height - 28),
            text: `Double Lock (${tapDrift.toFixed(1)}px)`,
            color: tapDrift <= 2.5 ? themeRef.current.ok : themeRef.current.accent,
            createdAt: now,
            vectorFrom: tgt.firstTapPos,
            vectorTo: pt,
          });
        } else {
          s.misses += 1;
          s.streak = 0;
          applyAdaptiveStep(s, -0.45, cfg.adaptiveMode, now);
          s.feedbacks.push({
            x: tgt.x,
            y: clamp(tgt.y - tgt.radius - 10, 28, s.height - 28),
            text: inside ? `Tap Slip ${tapDrift.toFixed(1)}px` : 'Tap 2 Off Ring',
            color: themeRef.current.err,
            createdAt: now,
            vectorFrom: tgt.firstTapPos,
            vectorTo: pt,
          });
        }

        s.lastDoubleTapPos = { x: tgt.x, y: tgt.y };
        s.doubleTapTarget = spawnDoubleTapTarget(
          s.lastDoubleTapPos,
          s.liveTier,
          s.width,
          s.height,
          s.elapsedMs
        );
      }
    } else if (cfg.drillId === 'micro_slot' && s.microSlot) {
      if (e.button !== 0) return;
      const ms = s.microSlot;
      const handlePt: Point2D =
        ms.axis === 'horizontal'
          ? { x: ms.handleOffset, y: ms.railCenter }
          : { x: ms.railCenter, y: ms.handleOffset };
      if (distance(pt, handlePt) <= ms.chipRadius + 12) {
        ms.dragging = true;
        ms.grabDelta = (ms.axis === 'horizontal' ? pt.x : pt.y) - ms.handleOffset;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const s = simRef.current;
    if (runStateRef.current !== 'running') return;
    const cfg = configRef.current;
    const now = performance.now();

    if (cfg.drillId === 'stability' && s.stabTarget && s.pointerDownPos) {
      const tgt = s.stabTarget;
      const downPos = s.pointerDownPos;
      s.pointerDownPos = null;

      const expectedBtn = tgt.requiredButton === 'right' ? 2 : 0;
      const wrongButton = s.pointerDownButton !== expectedBtn;
      const clickDrift = distance(downPos, pt);
      const lateralX = Math.abs(pt.x - downPos.x);
      const insideTarget = distance(downPos, tgt) <= tgt.outerRadius;

      s.driftSamples.push(clickDrift);

      const { maxDrift } = getStabilityParams(
        s.liveTier,
        s.liveSpeedFactor,
        s.livePrecisionFactor
      );

      if (wrongButton) {
        s.misses += 1;
        s.streak = 0;
        if (cfg.adaptiveMode) {
          applyAdaptiveStep(s, -0.45, true, now);
          const nextParams = getStabilityParams(
            s.liveTier,
            s.liveSpeedFactor,
            s.livePrecisionFactor
          );
          tgt.outerRadius = nextParams.outerRadius;
          tgt.innerRadius = clamp(nextParams.outerRadius * 0.42, 4.5, 16);
        }
        s.feedbacks.push({
          x: pt.x,
          y: pt.y,
          text: tgt.requiredButton === 'right' ? 'Use Right Click' : 'Use Left Click',
          color: themeRef.current.warn,
          createdAt: now,
        });
      } else if (!insideTarget) {
        s.misses += 1;
        s.streak = 0;
        if (cfg.adaptiveMode) {
          applyAdaptiveStep(s, -0.45, true, now);
          const nextParams = getStabilityParams(
            s.liveTier,
            s.liveSpeedFactor,
            s.livePrecisionFactor
          );
          tgt.outerRadius = nextParams.outerRadius;
          tgt.innerRadius = clamp(nextParams.outerRadius * 0.42, 4.5, 16);
        }
        s.feedbacks.push({
          x: pt.x,
          y: pt.y,
          text: 'Off Ring',
          color: themeRef.current.err,
          createdAt: now,
        });
      } else if (clickDrift <= maxDrift) {
        s.hits += 1;
        s.streak += 1;
        s.bestStreak = Math.max(s.bestStreak, s.streak);
        applyAdaptiveStep(s, s.streak >= 3 ? 0.3 : 0.2, cfg.adaptiveMode, now);
        s.feedbacks.push({
          x: tgt.x,
          y: tgt.y - tgt.outerRadius,
          text: `${clickDrift.toFixed(1)}px drift (Δx ${lateralX.toFixed(1)})`,
          color: clickDrift <= 2.5 ? themeRef.current.ok : themeRef.current.accent,
          createdAt: now,
          vectorFrom: downPos,
          vectorTo: pt,
        });
        s.stabTarget = spawnStabilityTarget(
          s.liveTier,
          s.width,
          s.height,
          s.elapsedMs
        );
      } else {
        s.misses += 1;
        s.streak = 0;
        if (cfg.adaptiveMode) {
          applyAdaptiveStep(s, -0.45, true, now);
          const nextParams = getStabilityParams(
            s.liveTier,
            s.liveSpeedFactor,
            s.livePrecisionFactor
          );
          tgt.outerRadius = nextParams.outerRadius;
          tgt.innerRadius = clamp(nextParams.outerRadius * 0.42, 4.5, 16);
        }
        s.feedbacks.push({
          x: tgt.x,
          y: tgt.y - tgt.outerRadius,
          text: `Slipped ${clickDrift.toFixed(1)}px`,
          color: themeRef.current.err,
          createdAt: now,
          vectorFrom: downPos,
          vectorTo: pt,
        });
      }
    } else if (cfg.drillId === 'drag_lasso' && s.dragLasso) {
      if (s.dragLasso.kind === 'dock' && s.dragLasso.dragging) {
        s.dragLasso.dragging = false;
        if (distance(s.dragLasso.blockPos, s.dragLasso.dock) <= s.dragLasso.dockRadius) {
          s.hits += 1;
          s.streak += 1;
          s.bestStreak = Math.max(s.bestStreak, s.streak);
          s.driftSamples.push(distance(s.dragLasso.blockPos, s.dragLasso.dock) * 0.25);
          applyAdaptiveStep(s, s.streak >= 2 ? 0.4 : 0.3, cfg.adaptiveMode, now);
          s.feedbacks.push({
            x: s.dragLasso.dock.x,
            y: s.dragLasso.dock.y,
            text: 'Docked Clean',
            color: themeRef.current.ok,
            createdAt: now,
          });
          s.dragRoundCount += 1;
          s.dragLasso = spawnDragLassoRound(
            s.dragRoundCount,
            s.liveTier,
            s.width,
            s.height,
            s.elapsedMs
          );
        } else {
          s.misses += 1;
          s.streak = 0;
          s.dragLasso.blockPos = { ...s.dragLasso.start };
          if (cfg.adaptiveMode) {
            applyAdaptiveStep(s, -0.45, true, now);
            s.dragLasso.dockRadius = clamp(
              (34 - s.liveTier * 1.7) / s.livePrecisionFactor,
              12,
              42
            );
          }
          s.feedbacks.push({
            x: pt.x,
            y: pt.y,
            text: 'Dropped Early',
            color: themeRef.current.warn,
            createdAt: now,
          });
        }
      } else if (s.dragLasso.kind === 'lasso' && s.dragLasso.drawing) {
        s.dragLasso.drawing = false;
        const poly = s.dragLasso.lassoPoints;
        const allTargetsInside = s.dragLasso.targets.every((tg) =>
          pointInPolygon(tg, poly)
        );
        const anyHazardInside = s.dragLasso.hazards.some((hz) =>
          pointInPolygon(hz, poly)
        );
        if (poly.length >= 6 && allTargetsInside && !anyHazardInside) {
          s.hits += 1;
          s.streak += 1;
          s.bestStreak = Math.max(s.bestStreak, s.streak);
          s.driftSamples.push(1.2);
          applyAdaptiveStep(s, s.streak >= 2 ? 0.4 : 0.3, cfg.adaptiveMode, now);
          s.feedbacks.push({
            x: pt.x,
            y: pt.y,
            text: 'Loop Clean',
            color: themeRef.current.ok,
            createdAt: now,
          });
          s.dragRoundCount += 1;
          s.dragLasso = spawnDragLassoRound(
            s.dragRoundCount,
            s.liveTier,
            s.width,
            s.height,
            s.elapsedMs
          );
        } else {
          s.misses += 1;
          s.streak = 0;
          s.dragLasso.lassoPoints = [];
          applyAdaptiveStep(s, -0.45, cfg.adaptiveMode, now);
          s.feedbacks.push({
            x: pt.x,
            y: pt.y,
            text: anyHazardInside ? 'Hazard Caught' : 'Incomplete Loop',
            color: themeRef.current.err,
            createdAt: now,
          });
        }
      }
    } else if (cfg.drillId === 'micro_slot' && s.microSlot && s.microSlot.dragging) {
      const ms = s.microSlot;
      ms.dragging = false;
      const errPx = Math.abs(ms.handleOffset - ms.slotOffset);
      s.driftSamples.push(errPx);

      if (errPx <= ms.tolerancePx) {
        s.hits += 1;
        s.streak += 1;
        s.bestStreak = Math.max(s.bestStreak, s.streak);
        applyAdaptiveStep(s, s.streak >= 2 ? 0.35 : 0.25, cfg.adaptiveMode, now);
        s.feedbacks.push({
          x: ms.axis === 'horizontal' ? ms.slotOffset : ms.railCenter,
          y: ms.axis === 'horizontal' ? ms.railCenter - 26 : ms.slotOffset,
          text: `Slotted (${errPx.toFixed(1)}px)`,
          color: themeRef.current.ok,
          createdAt: now,
        });
        s.microSlotRoundsDone += 1;
        s.microSlot = spawnMicroSlotRound(
          s.microSlotRoundsDone,
          s.liveTier,
          s.width,
          s.height,
          s.elapsedMs
        );
      } else {
        s.misses += 1;
        s.streak = 0;
        ms.handleOffset = ms.startOffset;
        if (cfg.adaptiveMode) {
          applyAdaptiveStep(s, -0.45, true, now);
          const updated = getMicroSlotParams(
            s.liveTier,
            s.liveSpeedFactor,
            s.livePrecisionFactor
          );
          ms.tolerancePx = updated.tolerancePx;
        }
        s.feedbacks.push({
          x: ms.axis === 'horizontal' ? ms.slotOffset : ms.railCenter,
          y: ms.axis === 'horizontal' ? ms.railCenter - 26 : ms.slotOffset,
          text: `Off Notch (${errPx.toFixed(1)}px)`,
          color: themeRef.current.warn,
          createdAt: now,
        });
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      if (
        runStateRef.current !== 'running' ||
        configRef.current.drillId !== 'scroll_thumb'
      ) {
        return;
      }
      e.preventDefault();
      const s = simRef.current;
      if (!s.scrollState) return;
      const rawDelta =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
          ? e.deltaY * 120
          : e.deltaY;
      const step = getScrollStepUnits(rawDelta, s.scrollState.bandHalfWidth, s.height);
      s.scrollState.needleValue = clamp(s.scrollState.needleValue + step, 0, 1000);
      s.scrollState.lastWheelTime = performance.now();
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-[56dvh] min-h-[300px] max-h-[520px] lg:h-full lg:min-h-[360px] lg:max-h-none bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl overflow-hidden select-none transition-colors"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute inset-0 block w-full h-full touch-none ${
          runState === 'running' ? 'cursor-crosshair' : 'cursor-default'
        }`}
      />

      {runState === 'idle' && (
        <div
          className="absolute inset-0 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
          style={{ backgroundColor: themeTokens.overlayScrim }}
        >
          <div className="max-w-md w-full text-center bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-3.5 sm:p-4 space-y-2.5 sm:space-y-3 my-auto">
            <div>
              <p className="text-[11px] font-mono text-[var(--ea-text-muted)] uppercase tracking-wider mb-0.5">
                {mode === 'daily' ? 'Daily Circuit' : 'Calibration Drill'}
              </p>
              <h3 className="text-base sm:text-lg font-semibold text-[var(--ea-text)] inline-flex items-center justify-center gap-2">
                <DrillIcon
                  drillId={config.drillId}
                  className="w-4 h-4 text-[var(--ea-accent)] shrink-0"
                />
                <span>{DRILL_CATALOG[config.drillId].name}</span>
              </h3>
            </div>

            <DrillVisualGuide drillId={config.drillId} compact />

            <button
              type="button"
              onClick={onRequestStart}
              className="w-full sm:w-auto px-6 py-2.5 sm:py-2 text-sm font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Drill
            </button>
          </div>
        </div>
      )}

      {runState === 'countdown' && (
        <div
          className="absolute inset-0 backdrop-blur-[2px] flex flex-col items-center justify-center"
          style={{ backgroundColor: themeTokens.overlayScrim }}
        >
          <span className="text-xs font-mono uppercase tracking-wider text-[var(--ea-text-muted)] mb-2">
            Stabilize Pointer
          </span>
          <span className="text-6xl font-bold font-mono tabular-nums text-[var(--ea-accent)]">
            {countdownValue}
          </span>
        </div>
      )}

      {runState === 'paused' && (
        <div
          className="absolute inset-0 backdrop-blur-[2px] flex flex-col items-center justify-center"
          style={{ backgroundColor: themeTokens.overlayScrim }}
        >
          <span className="text-xs font-mono uppercase tracking-wider text-[var(--ea-text-muted)] mb-1">
            Session Paused
          </span>
          <p className="text-lg font-semibold text-[var(--ea-text)]">
            Use the control panel to resume or reset.
          </p>
        </div>
      )}
    </div>
  );
};
