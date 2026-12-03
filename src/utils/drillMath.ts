export interface Point2D {
  x: number;
  y: number;
}

export function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Evaluates a Catmull-Rom spline through normalized control points,
 * then resamples it to uniform arc-length spacing so pacing gates move at
 * constant physical speed across short and long segments.
 */
export function buildSplinePath(
  controlPoints: Point2D[],
  width: number,
  height: number,
  samplesPerSegment = 40
): Point2D[] {
  const padX = Math.max(64, width * 0.1);
  const padY = Math.max(64, height * 0.14);
  const usableW = Math.max(120, width - padX * 2);
  const usableH = Math.max(120, height - padY * 2);

  const scaled = controlPoints.map((p) => ({
    x: padX + p.x * usableW,
    y: padY + p.y * usableH,
  }));

  if (scaled.length < 2) return scaled;

  const dense: Point2D[] = [];
  for (let i = 0; i < scaled.length - 1; i++) {
    const p0 = scaled[Math.max(0, i - 1)];
    const p1 = scaled[i];
    const p2 = scaled[i + 1];
    const p3 = scaled[Math.min(scaled.length - 1, i + 2)];

    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;

      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);

      dense.push({ x, y });
    }
  }
  dense.push(scaled[scaled.length - 1]);

  // Arc-length reparameterization (~140 evenly spaced vertices)
  const cumulative: number[] = [0];
  for (let i = 1; i < dense.length; i++) {
    cumulative.push(cumulative[i - 1] + distance(dense[i - 1], dense[i]));
  }
  const totalLen = cumulative[cumulative.length - 1];
  if (totalLen < 1) return dense;

  const targetCount = Math.max(96, Math.min(180, Math.round(totalLen / 6)));
  const uniform: Point2D[] = [];
  let segIdx = 0;

  for (let k = 0; k <= targetCount; k++) {
    const targetDist = (k / targetCount) * totalLen;
    while (segIdx < cumulative.length - 2 && cumulative[segIdx + 1] < targetDist) {
      segIdx++;
    }
    const segStart = cumulative[segIdx];
    const segEnd = cumulative[segIdx + 1];
    const segSpan = segEnd - segStart;
    const alpha = segSpan > 1e-6 ? clamp((targetDist - segStart) / segSpan, 0, 1) : 0;
    uniform.push({
      x: lerp(dense[segIdx].x, dense[segIdx + 1].x, alpha),
      y: lerp(dense[segIdx].y, dense[segIdx + 1].y, alpha),
    });
  }

  return uniform;
}

/**
 * Smoothly interpolates a position along a polyline for progress in [0, 1].
 */
export function samplePolylineAt(points: Point2D[], progress: number): Point2D {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];
  const p = clamp(progress, 0, 1) * (points.length - 1);
  const idx = Math.min(points.length - 2, Math.floor(p));
  const frac = p - idx;
  return {
    x: lerp(points[idx].x, points[idx + 1].x, frac),
    y: lerp(points[idx].y, points[idx + 1].y, frac),
  };
}

export const PATH_TEMPLATES: Point2D[][] = [
  // Horizontal forearm sweep + S-wave
  [
    { x: 0.04, y: 0.5 },
    { x: 0.22, y: 0.2 },
    { x: 0.48, y: 0.78 },
    { x: 0.74, y: 0.22 },
    { x: 0.96, y: 0.52 },
  ],
  // Double arc figure sweep
  [
    { x: 0.08, y: 0.25 },
    { x: 0.45, y: 0.14 },
    { x: 0.88, y: 0.35 },
    { x: 0.52, y: 0.55 },
    { x: 0.12, y: 0.78 },
    { x: 0.55, y: 0.88 },
    { x: 0.94, y: 0.72 },
  ],
  // Precision zigzag switchbacks
  [
    { x: 0.06, y: 0.76 },
    { x: 0.26, y: 0.22 },
    { x: 0.46, y: 0.78 },
    { x: 0.68, y: 0.2 },
    { x: 0.92, y: 0.76 },
  ],
  // Orbital loop return
  [
    { x: 0.15, y: 0.5 },
    { x: 0.3, y: 0.16 },
    { x: 0.72, y: 0.18 },
    { x: 0.88, y: 0.52 },
    { x: 0.68, y: 0.84 },
    { x: 0.28, y: 0.82 },
    { x: 0.15, y: 0.5 },
  ],
];

/**
 * Ray-casting point-in-polygon check for freehand lasso selection.
 */
export function pointInPolygon(pt: Point2D, polygon: Point2D[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Distance from point p to segment ab.
 */
export function distToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const l2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  if (l2 === 0) return distance(p, a);
  const t = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2, 0, 1);
  return distance(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
}

export interface Circle2D {
  x: number;
  y: number;
  r: number;
}

export interface PlayBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function isCircleInBounds(
  circle: Circle2D,
  bounds: PlayBounds,
  margin = 0
): boolean {
  const r = circle.r + margin;
  return (
    circle.x - r >= bounds.minX &&
    circle.x + r <= bounds.maxX &&
    circle.y - r >= bounds.minY &&
    circle.y + r <= bounds.maxY
  );
}

export function clampPointToBounds(
  pt: Point2D,
  radius: number,
  bounds: PlayBounds
): Point2D {
  const minX = bounds.minX + radius;
  const maxX = Math.max(minX, bounds.maxX - radius);
  const minY = bounds.minY + radius;
  const maxY = Math.max(minY, bounds.maxY - radius);
  return {
    x: clamp(pt.x, minX, maxX),
    y: clamp(pt.y, minY, maxY),
  };
}

export function hasMinimumClearance(
  candidate: Circle2D,
  others: readonly Circle2D[],
  minEdgeGap = 0
): boolean {
  return others.every(
    (other) => distance(candidate, other) >= candidate.r + other.r + minEdgeGap
  );
}
