import { describe, it, expect } from 'vitest';
import {
  fmt,
  hexToPx,
  pointyHexVertices,
  stepCompass,
  slotOffsets,
  offsetPolyline,
  trimPolylineToHexes,
  buildFilletedPath,
  computeHexHullZone,
  obbCorners,
  obbIntersects,
  measureLabelObb
} from '../src/ui/graph/hex-lace/lattice';

describe('60-deg Tullegrond Lattice Geometry', () => {
  it('computes odd-r pointy-top hex coordinates with +0.5*DX odd row shift', () => {
    const r = 26;
    const dx = Math.sqrt(3) * r;
    expect(hexToPx(0, 0, r)).toEqual([0, 0]);
    const [x1, y1] = hexToPx(0, 1, r);
    expect(x1).toBeCloseTo(0.5 * dx, 5);
    expect(y1).toBeCloseTo(1.5 * r, 5);
  });

  it('steps along exact 60-deg and 90-deg lattice bearings', () => {
    const r = 26;
    const p0 = hexToPx(0, 0, r);
    const [cNE, rNE] = stepCompass(0, 0, 'NE', 2);
    const pNE = hexToPx(cNE, rNE, r);
    const angleDeg = (Math.atan2(pNE[1] - p0[1], pNE[0] - p0[0]) * 180) / Math.PI;
    expect(angleDeg).toBeCloseTo(-60, 2);

    const [cS, rS] = stepCompass(0, 0, 'S', 1);
    const pS = hexToPx(cS, rS, r);
    expect(pS[0]).toBeCloseTo(0, 5);
    expect(pS[1]).toBeGreaterThan(0);

    // Negative and fractional diagonal stepping
    expect(stepCompass(2, 1, 'E', -2)).toEqual([0, 1]);
    const [cHalf, rHalf] = stepCompass(0, 0, 'SE', 0.5);
    expect(cHalf).toBeCloseTo(0, 6);
    expect(rHalf).toBeCloseTo(0.5, 6);
  });

  it('computes pointy-top hex vertices and formats numbers cleanly', () => {
    const verts = pointyHexVertices(10, 20, 26);
    expect(verts).toHaveLength(6);
    expect(verts[0][0]).toBeCloseTo(10 + 26 * Math.cos(Math.PI / 6), 5);
    expect(verts[0][1]).toBeCloseTo(20 + 26 * Math.sin(Math.PI / 6), 5);

    expect(fmt(-0)).toBe('0');
    expect(fmt(12.345)).toBe('12.35');
    expect(fmt(10.5)).toBe('10.5');
    expect(fmt(10)).toBe('10');
  });

  it('trims polylines flush to source and target hex rims and fillets corners', () => {
    const src = hexToPx(0, 0, 26);
    const mid = hexToPx(2, 0, 26);
    const tgt = hexToPx(3, -2, 26);
    const trimmed = trimPolylineToHexes([src, mid, tgt], src, 26, tgt, 18.5);
    expect(Math.hypot(trimmed[0][0] - src[0], trimmed[0][1] - src[1])).toBeGreaterThan(20);
    expect(Math.hypot(trimmed[trimmed.length - 1][0] - tgt[0], trimmed[trimmed.length - 1][1] - tgt[1])).toBeGreaterThan(15);

    const filleted = buildFilletedPath(trimmed, 14);
    expect(filleted.d).toContain('Q ');
    expect(filleted.spans.length).toBeGreaterThanOrEqual(2);
    expect(slotOffsets(1)).toEqual([0]);
    expect(slotOffsets(2)).toEqual([-0.9, 0.9]);
    expect(slotOffsets(3)).toEqual([-0.75, 0, 0.75]);
    expect(slotOffsets(4)).toEqual([-1.05, -0.35, 0.35, 1.05]);
  });

  it('offsets polylines and handles short/degenerate filleted paths', () => {
    const shifted = offsetPolyline(
      [
        [0, 0],
        [100, 0],
        [100, 100]
      ],
      10
    );
    expect(shifted).toHaveLength(3);
    expect(shifted[0]).toEqual([0, 10]);
    expect(shifted[1][0]).toBeCloseTo(90, 5);
    expect(shifted[1][1]).toBeCloseTo(10, 5);
    expect(shifted[2]).toEqual([90, 100]);

    expect(buildFilletedPath([[0, 0]], 14)).toEqual({ d: '', spans: [] });
    const twoPt = buildFilletedPath(
      [
        [0, 0],
        [50, 0]
      ],
      14
    );
    expect(twoPt.d).toBe('M 0 0 L 50 0');
    expect(twoPt.spans).toHaveLength(1);
  });

  it('computes 6-sided lattice-snapped hex_hull zones with edgeMap', () => {
    const pts = [hexToPx(2, -2, 26), hexToPx(3, -2, 26)];
    const hull = computeHexHullZone(pts, 26, 0.85);
    expect(hull.points.length).toBe(6);
    expect(hull.edgeMap.NE).toBeDefined();
    expect(hull.edgeMap.SW).toBeDefined();
    expect(computeHexHullZone([], 26)).toEqual({ points: [], edgeMap: {} });
  });

  it('computes 2D SAT OBB intersections and measures anchored rotated labels', () => {
    const a = { cx: 0, cy: 0, halfW: 30, halfH: 10, angleDeg: 0 };
    const bOverlap = { cx: 40, cy: 5, halfW: 20, halfH: 10, angleDeg: 0 };
    const bSeparate = { cx: 80, cy: 0, halfW: 20, halfH: 10, angleDeg: 0 };
    expect(obbIntersects(a, bOverlap, 0)).toBe(true);
    expect(obbIntersects(a, bSeparate, 0)).toBe(false);

    // Touching within pad margin counts as intersecting
    const bPadTouch = { cx: 51, cy: 0, halfW: 20, halfH: 10, angleDeg: 0 };
    expect(obbIntersects(a, bPadTouch, 0)).toBe(false);
    expect(obbIntersects(a, bPadTouch, 2)).toBe(true);

    // Rotated 60-deg corner bounds and anchor offsets
    const startBox = measureLabelObb('rel=profile', 100, 50, 'start', 10, 60);
    expect(obbCorners(startBox)).toHaveLength(4);
    expect(startBox.angleDeg).toBe(60);
    const middleBox = measureLabelObb('rel=profile', 100, 50, 'middle', 10, 0);
    expect(middleBox.cx).toBeCloseTo(100, 4);
  });
});
