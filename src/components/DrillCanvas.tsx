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
  type Circle2D,
  type PlayBounds,
  type Point2D,
} from '../utils/drillMath';
import { DRILL_CATALOG, getMinPassHits } from '../utils/storage';
import type { ThemeTokens } from '../utils/theme';
import { DrillVisualGuide } from './DrillVisualGuide';

const MAX_TIER = 10;

function getPathCorridorHalf(tier: number, precisionFactor: number): number {
  return clamp((38 - tier * 2.3) / precisionFactor, 12, 42);
}

function getPathLapSeconds(tier: number, speedFactor: number): number {
  return clamp((8.5 - tier * 0.45) / speedFactor, 2.8, 10);
}

function getDexterityParams(
  tier: number,
  speedFactor: number,
  precisionFactor: number
): { radius: number; maxTimeMs: number } {
  const baseRadius = clamp(36 - tier * 2.4, 12, 38) / precisionFactor;
  return {
    radius: clamp(baseRadius, 10, 42),
    maxTimeMs: clamp((2400 - tier * 145) / speedFactor, 720, 3200),
  };
}

function getStabilityParams(
  tier: number,
  speedFactor: number,
  precisionFactor: number
): { outerRadius: number; maxDrift: number; maxTimeMs: number } {
  return {
    outerRadius: clamp((30 - tier * 1.5) / precisionFactor, 14, 34),
    maxDrift: 6.5,
    maxTimeMs: clamp((4400 - tier * 210) / speedFactor, 1500, 6200),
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
  return clamp((7800 - tier * 360) / speedFactor, 2600, 11500);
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
    clamp((62 - tier * 4.2) / precisionFactor, 18, 72)
  );
}

function getScrollMaxTimeMs(tier: number, speedFactor: number): number {
  return clamp((6600 - tier * 310) / speedFactor, 2200, 9800);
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
      s.speedSamples = [];
      s.driftSamples = [];
      s.throughputBitsTotal = 0;
      s.completedThisRun = false;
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
  }, [config.drillId, config.tier, config.durationSec, runState]);

  // Helper initializers per drill
  const spawnDexterityTarget = (
    prevPos: Point2D,
    tier: number,
    w: number,
    h: number,
    elapsedMs: number
  ): DexterityTarget => {
    const cfg = configRef.current;
    const { radius, maxTimeMs } = getDexterityParams(
      tier,
      cfg.speedFactor,
      cfg.precisionFactor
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
    const cfg = configRef.current;
    const pad = 90;
    const bx = pad + Math.random() * Math.max(60, w - pad * 2);
    const by = pad + Math.random() * Math.max(60, h - pad * 2);
    const { outerRadius, maxTimeMs } = getStabilityParams(
      tier,
      cfg.speedFactor,
      cfg.precisionFactor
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
    const cfg = configRef.current;
    const maxTimeMs = getDragLassoMaxTimeMs(tier, cfg.speedFactor);
    const bounds = getDragLassoBounds(w, h);
    const usableW = bounds.maxX - bounds.minX;
    const usableH = bounds.maxY - bounds.minY;

    if (roundIdx % 2 === 0) {
      const leftToRight = roundIdx % 4 === 0;
      const blockRadius = 17;
      const dockRadius = clamp((34 - tier * 1.7) / cfg.precisionFactor, 15, 38);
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
      const obsRadius = clamp((18 + tier * 1.1) * Math.sqrt(cfg.precisionFactor), 15, 32);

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
      (134 - tier * 2.6) / Math.pow(cfg.precisionFactor, 0.3),
      88,
      138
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
    const cfg = configRef.current;
    const { trackHeight } = getScrollTrackBounds(canvasHeight);
    const bandHalfWidth = getScrollBandHalf(tier, cfg.precisionFactor, canvasHeight);
    const maxTimeMs = getScrollMaxTimeMs(tier, cfg.speedFactor);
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

  // Sync high-DPI canvas dimensions without ResizeObserver to avoid layout feedback loops
  const syncCanvasSize = () => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const w = Math.max(360, Math.floor(container.clientWidth));
    const h = Math.max(420, Math.floor(container.clientHeight));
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
          cfg.precisionFactor,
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
      if (cfg.adaptiveMode) {
        s.liveTier = clamp(s.liveTier + (s.streak >= 2 ? 0.35 : 0.25), 1, MAX_TIER);
      }
      s.feedbacks.push({
        x: s.width * 0.5 + 110,
        y: trackTop + (st.bandCenter / 1000) * trackHeight,
        text: usedFallback ? 'Locked (Space)' : 'Locked Clean',
        color: themeRef.current.ok,
        createdAt: performance.now(),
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
      if (cfg.adaptiveMode) {
        s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
        st.bandHalfWidth = getScrollBandHalf(s.liveTier, cfg.precisionFactor, s.height);
      }
      s.feedbacks.push({
        x: s.width * 0.5 + 110,
        y: trackTop + (st.needleValue / 1000) * trackHeight,
        text: `Off Band (${Math.round(dist)}u)`,
        color: themeRef.current.err,
        createdAt: performance.now(),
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
      } else {
        const total = s.hits + s.misses;
        accuracyPct = total > 0 ? (s.hits / total) * 100 : 0;
      }

      const minHits = getMinPassHits(cfg.drillId, cfg.durationSec);
      const passed =
        cfg.drillId === 'path'
          ? s.pathTotalFrames >= 60 && accuracyPct >= 55
          : s.hits >= minHits && accuracyPct >= 50;

      let finalTier = s.liveTier;
      if (!passed) {
        const zeroAttempt =
          cfg.drillId === 'path' ? accuracyPct < 20 : s.hits === 0;
        const maxAllowedTier = Math.max(1, cfg.tier - (zeroAttempt ? 2 : 1));
        finalTier = clamp(Math.min(s.liveTier, maxAllowedTier), 1, MAX_TIER);
      }

      const activeSec = Math.max(1, cfg.durationSec);
      const throughput =
        cfg.drillId === 'dexterity'
          ? s.throughputBitsTotal / activeSec
          : (s.hits / activeSec) * (1 + finalTier * 0.25);

      const tierMult = 1 + (finalTier - 1) * 0.12;
      const hasScoringAction = cfg.drillId === 'path' ? s.pathOnFrames > 0 : s.hits > 0;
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
        speedFactor: Number(cfg.speedFactor.toFixed(1)),
        precisionFactor: Number(cfg.precisionFactor.toFixed(1)),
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
            const corridorHalf = getPathCorridorHalf(s.liveTier, cfg.precisionFactor);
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
            const baseSecondsPerLap = getPathLapSeconds(s.liveTier, cfg.speedFactor);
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
            if (cfg.adaptiveMode) {
              s.liveTier = clamp(
                s.liveTier - (prevStreak === 0 ? 0.45 : 0.35),
                1,
                MAX_TIER
              );
            }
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
            if (cfg.adaptiveMode) {
              s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
            }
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
            // Subtle micro-oscillation at advanced tiers scaled by Tempo
            s.stabTarget.phase += dt * 0.0022 * cfg.speedFactor;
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
            if (cfg.adaptiveMode) {
              s.liveTier = clamp(s.liveTier - 0.5, 1, MAX_TIER);
            }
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
            if (cfg.adaptiveMode) {
              s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
            }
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
        }

        // Velocity calculation
        const stepDist = distance(s.cursor, s.prevCursor);
        const instSpeed = stepDist / Math.max(0.001, dt / 1000);
        s.prevCursor = { ...s.cursor };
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
          const corridorHalf = getPathCorridorHalf(s.liveTier, cfg.precisionFactor);
          if (waitingForPathStart) {
            currentTone = 'drifting';
            statusLabel = 'Move to Start Gate';
            subMetricLabel = 'Track';
            subMetricValue = `#${s.pathIndex + 1} Ready`;
          } else {
            const idxFloat = s.pathProgress * (s.pathPoints.length - 1);
            const idx = Math.floor(idxFloat);
            const gatePt = s.pathPoints[clamp(idx, 0, s.pathPoints.length - 1)];

            // Closest distance to entire path
            let minPathDist = Infinity;
            for (let i = 0; i < s.pathPoints.length - 1; i += 2) {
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
                s.liveTier = clamp(s.liveTier + 0.35, 1, MAX_TIER);
              } else if (windowAcc < 0.45) {
                s.liveTier = clamp(s.liveTier - 0.65, 1, MAX_TIER);
              } else if (windowAcc < 0.65) {
                s.liveTier = clamp(s.liveTier - 0.35, 1, MAX_TIER);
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
        }

        s.trail.push({ x: s.cursor.x, y: s.cursor.y, t: now, tone: currentTone });
        s.trail = s.trail.filter((pt) => now - pt.t < 420);
        s.feedbacks = s.feedbacks.filter((fb) => now - fb.createdAt < 950);

        // Sparkline sampling every 500ms
        if (now - s.lastSparkSampleMs >= 500) {
          s.lastSparkSampleMs = now;
          const accNow =
            cfg.drillId === 'path'
              ? s.pathTotalFrames > 0
                ? (s.pathOnFrames / s.pathTotalFrames) * 100
                : 100
              : s.hits + s.misses > 0
              ? (s.hits / (s.hits + s.misses)) * 100
              : 100;
          s.sparkline.push(Math.round(accNow));
          if (s.sparkline.length > 32) s.sparkline.shift();
        }

        // Emit HUD telemetry at ~10Hz
        if (now - s.lastHudEmit >= 100) {
          s.lastHudEmit = now;
          const accuracyPct =
            cfg.drillId === 'path'
              ? s.pathTotalFrames > 0
                ? (s.pathOnFrames / s.pathTotalFrames) * 100
                : 100
              : s.hits + s.misses > 0
              ? (s.hits / (s.hits + s.misses)) * 100
              : 100;
          const avgSpeed =
            s.speedSamples.length > 0
              ? s.speedSamples.reduce((a, b) => a + b, 0) / s.speedSamples.length
              : 0;
          const avgDrift =
            s.driftSamples.length > 0
              ? s.driftSamples.reduce((a, b) => a + b, 0) / s.driftSamples.length
              : 0;
          const elapsedSec = Math.max(0.5, s.elapsedMs / 1000);
          const throughput =
            cfg.drillId === 'dexterity'
              ? s.throughputBitsTotal / elapsedSec
              : (s.hits / elapsedSec) * (1 + s.liveTier * 0.2);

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
      const corridorHalf = getPathCorridorHalf(s.liveTier, cfg.precisionFactor);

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

      // Moving pacing gate (or pulsing Start Gate while waiting)
      const idx = clamp(
        Math.floor(s.pathProgress * (pts.length - 1)),
        0,
        pts.length - 1
      );
      const gate = waitingStart ? startPt : pts[idx];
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
          bandHalfWidth: getScrollBandHalf(s.liveTier, cfg.precisionFactor, h),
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

    // Corner live coordinate & adaptive tier overlay
    ctx.save();
    ctx.fillStyle = t.textMuted;
    ctx.font = '500 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `X:${String(Math.round(s.cursor.x)).padStart(4, '0')}  Y:${String(Math.round(s.cursor.y)).padStart(4, '0')}`,
      14,
      h - 14
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = cfg.adaptiveMode ? t.accent : t.textMuted;
    ctx.fillText(
      `LIVE TIER T${s.liveTier.toFixed(1)}`,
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
    const pt = getCanvasPoint(e);
    const s = simRef.current;
    s.cursor = pt;

    if (runStateRef.current !== 'running') return;
    const cfg = configRef.current;

    if (cfg.drillId === 'stability') {
      s.preClickSamples.push({ x: pt.x, y: pt.y, t: performance.now() });
      s.preClickSamples = s.preClickSamples.filter(
        (p) => performance.now() - p.t <= 160
      );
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
              s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
              s.dragLasso.dockRadius = clamp(
                (34 - s.liveTier * 1.7) / cfg.precisionFactor,
                15,
                38
              );
            }
            s.feedbacks.push({
              x: clampedBlock.x,
              y: clampedBlock.y,
              text: 'Obstacle Hit',
              color: themeRef.current.err,
              createdAt: performance.now(),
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
        if (pts.length === 0 || distance(pts[pts.length - 1], clampedPt) >= 6) {
          pts.push(clampedPt);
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

        if (cfg.adaptiveMode) {
          s.liveTier = clamp(s.liveTier + (s.streak >= 3 ? 0.25 : 0.15), 1, MAX_TIER);
        }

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
          s.liveTier = clamp(
            s.liveTier - (prevStreak === 0 ? 0.45 : 0.35),
            1,
            MAX_TIER
          );
          const updated = getDexterityParams(
            s.liveTier,
            cfg.speedFactor,
            cfg.precisionFactor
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
        cfg.speedFactor,
        cfg.precisionFactor
      );

      if (wrongButton) {
        s.misses += 1;
        s.streak = 0;
        if (cfg.adaptiveMode) {
          s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
          const nextParams = getStabilityParams(
            s.liveTier,
            cfg.speedFactor,
            cfg.precisionFactor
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
          s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
          const nextParams = getStabilityParams(
            s.liveTier,
            cfg.speedFactor,
            cfg.precisionFactor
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
        if (cfg.adaptiveMode) {
          s.liveTier = clamp(s.liveTier + (s.streak >= 3 ? 0.3 : 0.2), 1, MAX_TIER);
        }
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
          s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
          const nextParams = getStabilityParams(
            s.liveTier,
            cfg.speedFactor,
            cfg.precisionFactor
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
          if (cfg.adaptiveMode) {
            s.liveTier = clamp(s.liveTier + (s.streak >= 2 ? 0.4 : 0.3), 1, MAX_TIER);
          }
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
            s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
            s.dragLasso.dockRadius = clamp(
              (34 - s.liveTier * 1.7) / cfg.precisionFactor,
              15,
              38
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
          if (cfg.adaptiveMode) {
            s.liveTier = clamp(s.liveTier + (s.streak >= 2 ? 0.4 : 0.3), 1, MAX_TIER);
          }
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
          if (cfg.adaptiveMode) {
            s.liveTier = clamp(s.liveTier - 0.45, 1, MAX_TIER);
          }
          s.feedbacks.push({
            x: pt.x,
            y: pt.y,
            text: anyHazardInside ? 'Hazard Caught' : 'Incomplete Loop',
            color: themeRef.current.err,
            createdAt: now,
          });
        }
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
      className="relative flex-1 min-h-[460px] lg:min-h-[540px] bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl overflow-hidden select-none transition-colors"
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
          className="absolute inset-0 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: themeTokens.overlayScrim }}
        >
          <div className="max-w-lg w-full text-center bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-5 space-y-4">
            <div>
              <p className="text-xs font-mono text-[var(--ea-text-muted)] uppercase tracking-wider mb-1">
                {mode === 'daily' ? 'Guided Daily Circuit' : 'Freeplay Calibration'}
              </p>
              <h3 className="text-xl font-semibold text-[var(--ea-text)]">
                {DRILL_CATALOG[config.drillId].name}
              </h3>
            </div>

            <DrillVisualGuide drillId={config.drillId} compact />

            <button
              type="button"
              onClick={onRequestStart}
              className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            Stabilize Grip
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
