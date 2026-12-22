/**
 * Where a piece of jewellery sits on the user's photo in the drag-and-fit try-on.
 * x and y are the offset of the piece's centre from the photo's centre, in points;
 * scale multiplies the piece's base size; rotation is in degrees.
 */
export interface Fit {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface Point {
  x: number;
  y: number;
}

export const MIN_SCALE = 0.2;
export const MAX_SCALE = 4;

export const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** Keeps the angle in (-180, 180] so repeated turns don't grow without bound. */
export const normaliseAngle = (deg: number) => {
  const a = ((deg % 360) + 360) % 360;
  return a > 180 ? a - 360 : a;
};

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const angle = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** One finger: move the piece by how far the finger travelled. */
export function dragFit(start: Fit, dx: number, dy: number): Fit {
  return { ...start, x: start.x + dx, y: start.y + dy };
}

/**
 * Two fingers: size follows the change in distance between them, rotation the change
 * in their angle, and position the movement of their midpoint.
 */
export function pinchFit(start: Fit, from: [Point, Point], to: [Point, Point]): Fit {
  const d0 = distance(from[0], from[1]);
  const d1 = distance(to[0], to[1]);
  const ratio = d0 > 1 ? d1 / d0 : 1;
  const m0 = midpoint(from[0], from[1]);
  const m1 = midpoint(to[0], to[1]);
  return {
    x: start.x + (m1.x - m0.x),
    y: start.y + (m1.y - m0.y),
    scale: clampScale(start.scale * ratio),
    rotation: normaliseAngle(start.rotation + (angle(to[0], to[1]) - angle(from[0], from[1]))),
  };
}

/** The +/− buttons, for people who can't or don't want to pinch. */
export function nudgeFit(fit: Fit, change: { scale?: number; rotation?: number }): Fit {
  return {
    ...fit,
    scale: clampScale(fit.scale * (change.scale ?? 1)),
    rotation: normaliseAngle(fit.rotation + (change.rotation ?? 0)),
  };
}

/** A sensible first position: earrings and tikka near the top, necklaces lower, rings and bangles low. */
export function startingFit(category: string | undefined, photoHeight: number): Fit {
  const fraction: Record<string, number> = {
    MAANG_TIKKA: -0.3,
    EARRINGS: -0.12,
    NOSE_PIN: -0.08,
    NECKLACE: 0.12,
    PENDANT: 0.12,
    CHAIN: 0.12,
    MANGALSUTRA: 0.15,
    RING: 0.3,
    BANGLE: 0.3,
    BRACELET: 0.3,
  };
  return { x: 0, y: (fraction[category ?? ''] ?? 0) * photoHeight, scale: 1, rotation: 0 };
}
