import { clampScale, dragFit, MAX_SCALE, MIN_SCALE, normaliseAngle, nudgeFit, pinchFit, startingFit } from '@/utils/tryOnFit';

const origin = { x: 0, y: 0, scale: 1, rotation: 0 };

describe('drag-and-fit try-on', () => {
  it('moves the piece with one finger', () => {
    expect(dragFit({ ...origin, x: 10, y: -5 }, 30, 40)).toEqual({ x: 40, y: 35, scale: 1, rotation: 0 });
  });

  it('resizes with the distance between two fingers', () => {
    const fit = pinchFit(origin, [{ x: 100, y: 100 }, { x: 200, y: 100 }], [{ x: 50, y: 100 }, { x: 250, y: 100 }]);
    expect(fit.scale).toBeCloseTo(2);
    expect(fit.x).toBeCloseTo(0);
    expect(fit.rotation).toBeCloseTo(0);
  });

  it('turns with the angle between two fingers and follows their midpoint', () => {
    const fit = pinchFit(origin, [{ x: 0, y: 0 }, { x: 100, y: 0 }], [{ x: 20, y: 10 }, { x: 20, y: 110 }]);
    expect(fit.rotation).toBeCloseTo(90);
    expect(fit.scale).toBeCloseTo(1);
    expect(fit.x).toBeCloseTo(-30);
    expect(fit.y).toBeCloseTo(60);
  });

  it('keeps the size within limits and ignores fingers that start together', () => {
    expect(pinchFit(origin, [{ x: 0, y: 0 }, { x: 100, y: 0 }], [{ x: 0, y: 0 }, { x: 1000, y: 0 }]).scale).toBe(MAX_SCALE);
    expect(pinchFit(origin, [{ x: 0, y: 0 }, { x: 0.5, y: 0 }], [{ x: 0, y: 0 }, { x: 300, y: 0 }]).scale).toBe(1);
    expect(clampScale(0.01)).toBe(MIN_SCALE);
  });

  it('steps size and angle with the buttons and wraps the angle', () => {
    expect(nudgeFit(origin, { scale: 1.1 }).scale).toBeCloseTo(1.1);
    expect(nudgeFit({ ...origin, rotation: 178 }, { rotation: 5 }).rotation).toBeCloseTo(-177);
    expect(normaliseAngle(-190)).toBeCloseTo(170);
  });

  it('starts earrings high and bangles low on the photo', () => {
    expect(startingFit('EARRINGS', 400).y).toBeLessThan(0);
    expect(startingFit('BANGLE', 400).y).toBeGreaterThan(0);
    expect(startingFit(undefined, 400)).toEqual(origin);
  });
});
