export type Point = [number, number];
export type HexNormalDir = 'E' | 'SE' | 'SW' | 'W' | 'NW' | 'NE';
export type CompassDir = HexNormalDir | 'N' | 'S';

export const HEX_DIRS: Array<[HexNormalDir, Point]> = [
  ['E', [1.0, 0.0]],
  ['SE', [0.5, Math.sqrt(3) / 2.0]],
  ['SW', [-0.5, Math.sqrt(3) / 2.0]],
  ['W', [-1.0, 0.0]],
  ['NW', [-0.5, -Math.sqrt(3) / 2.0]],
  ['NE', [0.5, -Math.sqrt(3) / 2.0]]
];

const OPPOSITE_DIR: Record<CompassDir, CompassDir> = {
  N: 'S',
  S: 'N',
  E: 'W',
  W: 'E',
  NE: 'SW',
  SW: 'NE',
  NW: 'SE',
  SE: 'NW'
};

/** Format a numeric coordinate for SVG path strings, stripping trailing zeros and `-0`. */
export function fmt(v: number): string {
  const s = v.toFixed(2).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}

/** Convert odd-r pointy-top hex lattice coordinates (supporting fractional rows) to pixel space. */
export function hexToPx(col: number, row: number, gridR: number): Point {
  const dx = Math.sqrt(3) * gridR;
  const dy = 1.5 * gridR;
  const rInt = Math.round(row);
  let rowShift = 0;
  if (Math.abs(row - rInt) < 1e-6) {
    rowShift = rInt % 2 !== 0 ? 0.5 : 0.0;
  } else {
    const r0 = Math.floor(row);
    const t = row - r0;
    const s0 = r0 % 2 !== 0 ? 0.5 : 0.0;
    const s1 = (r0 + 1) % 2 !== 0 ? 0.5 : 0.0;
    rowShift = s0 + t * (s1 - s0);
  }
  return [(col + rowShift) * dx, row * dy];
}

/** Compute the 6 vertices of a pointy-top hexagon centered at `(cx, cy)` with circumradius `r`. */
export function pointyHexVertices(cx: number, cy: number, r: number): Point[] {
  const verts: Point[] = [];
  for (let k = 0; k < 6; k++) {
    const rad = ((30 + 60 * k) * Math.PI) / 180;
    verts.push([cx + r * Math.cos(rad), cy + r * Math.sin(rad)]);
  }
  return verts;
}

function stepDiagOne(col: number, row: number, dir: 'NE' | 'SE' | 'NW' | 'SW'): [number, number] {
  const isOdd = Math.round(row) % 2 !== 0;
  if (dir === 'NE') return [col + (isOdd ? 1 : 0), row - 1];
  if (dir === 'SE') return [col + (isOdd ? 1 : 0), row + 1];
  if (dir === 'NW') return [col + (isOdd ? 0 : -1), row - 1];
  return [col + (isOdd ? 0 : -1), row + 1];
}

/** Advance `(col, row)` along a 60° or 90° lattice compass bearing, supporting negative and fractional steps. */
export function stepCompass(col: number, row: number, direction: CompassDir, steps: number): [number, number] {
  let d = direction;
  let count = steps;
  if (count < 0) {
    d = OPPOSITE_DIR[d];
    count = -count;
  }
  if (d === 'E') return [col + count, row];
  if (d === 'W') return [col - count, row];
  if (d === 'N') return [col, row - 2 * count];
  if (d === 'S') return [col, row + 2 * count];

  const whole = Math.floor(count + 1e-9);
  const frac = Math.max(0, count - whole);
  let c = col;
  let r = row;
  for (let i = 0; i < whole; i++) {
    [c, r] = stepDiagOne(c, r, d);
  }
  if (frac > 1e-6) {
    const [nc, nr] = stepDiagOne(c, r, d);
    c = c + frac * (nc - c);
    r = r + frac * (nr - r);
  }
  return [c, r];
}

/** Return symmetric perpendicular lane-slot multipliers for `n` parallel tracks. */
export function slotOffsets(n: number): number[] {
  if (n <= 1) return [0];
  const step = n === 2 ? 1.8 : n === 3 ? 0.75 : 0.7;
  const mid = (n + 1) / 2;
  const out: number[] = [];
  for (let k = 1; k <= n; k++) {
    out.push(Number(((k - mid) * step).toFixed(4)));
  }
  return out;
}

function lineIntersect(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
  const den = (p1[0] - p2[0]) * (p3[1] - p4[1]) - (p1[1] - p2[1]) * (p3[0] - p4[0]);
  if (Math.abs(den) < 1e-6) return null;
  const a = p1[0] * p2[1] - p1[1] * p2[0];
  const b = p3[0] * p4[1] - p3[1] * p4[0];
  return [
    (a * (p3[0] - p4[0]) - (p1[0] - p2[0]) * b) / den,
    (a * (p3[1] - p4[1]) - (p1[1] - p2[1]) * b) / den
  ];
}

/** Offset a polyline laterally by `offset` px using mitered intersections capped at `3 * |offset|`. */
export function offsetPolyline(pts: Point[], offset: number): Point[] {
  if (Math.abs(offset) < 1e-6 || pts.length < 2) return pts.map(p => [p[0], p[1]]);
  const segs: Array<[Point, Point]> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    segs.push([
      [ax + nx * offset, ay + ny * offset],
      [bx + nx * offset, by + ny * offset]
    ]);
  }
  const out: Point[] = [segs[0][0]];
  for (let i = 0; i < segs.length - 1; i++) {
    const s1 = segs[i];
    const s2 = segs[i + 1];
    const inter = lineIntersect(s1[0], s1[1], s2[0], s2[1]);
    if (!inter || Math.hypot(inter[0] - s1[1][0], inter[1] - s1[1][1]) > Math.abs(offset) * 3) {
      out.push([0.5 * (s1[1][0] + s2[0][0]), 0.5 * (s1[1][1] + s2[0][1])]);
    } else {
      out.push(inter);
    }
  }
  out.push(segs[segs.length - 1][1]);
  return out;
}

/** Unsigned distance from `(px, py)` to segment `(ax, ay)-(bx, by)`. */
export function sdSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom > 0 ? Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom)) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h);
}

/** Ray-casting point-in-polygon test. */
export function pointInPoly(x: number, y: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Signed distance from `(x, y)` to polygon `poly` (negative inside, positive outside). */
export function sdPoly(x: number, y: number, poly: Point[]): number {
  let minD2 = Number.POSITIVE_INFINITY;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const d = sdSegment(x, y, ax, ay, bx, by);
    if (d * d < minD2) minD2 = d * d;
  }
  const dist = Math.sqrt(minD2);
  return pointInPoly(x, y, poly) ? -dist : dist;
}

/** Bisect segment `[pIn, pOut]` to find the zero-crossing boundary of `fn`. */
export function bisectBoundary(pIn: Point, pOut: Point, fn: (x: number, y: number) => number, iters = 16): Point {
  let loX = pIn[0];
  let loY = pIn[1];
  let hiX = pOut[0];
  let hiY = pOut[1];
  let vLo = fn(loX, loY);
  for (let i = 0; i < iters; i++) {
    const mx = 0.5 * (loX + hiX);
    const my = 0.5 * (loY + hiY);
    const vm = fn(mx, my);
    if ((vLo <= 0 && vm <= 0) || (vLo >= 0 && vm >= 0)) {
      loX = mx;
      loY = my;
      vLo = vm;
    } else {
      hiX = mx;
      hiY = my;
    }
  }
  return [0.5 * (loX + hiX), 0.5 * (loY + hiY)];
}

/** Trim polyline endpoints flush to the source and target pointy-top hex rims. */
export function trimPolylineToHexes(
  pts: Point[],
  srcCenter: Point,
  srcR: number,
  tgtCenter: Point,
  tgtR: number
): Point[] {
  if (pts.length < 2) return pts;
  let out: Point[] = pts.map(p => [p[0], p[1]]);

  const srcPoly = pointyHexVertices(srcCenter[0], srcCenter[1], srcR);
  if (sdPoly(out[0][0], out[0][1], srcPoly) < 0) {
    for (let idx = 0; idx < out.length - 1; idx++) {
      const a = out[idx];
      const b = out[idx + 1];
      if (sdPoly(b[0], b[1], srcPoly) >= 0) {
        const hit = bisectBoundary(a, b, (x, y) => sdPoly(x, y, srcPoly));
        out = [hit, ...out.slice(idx + 1)];
        break;
      }
    }
  }

  const tgtPoly = pointyHexVertices(tgtCenter[0], tgtCenter[1], tgtR);
  if (sdPoly(out[out.length - 1][0], out[out.length - 1][1], tgtPoly) < 0) {
    for (let idx = out.length - 1; idx > 0; idx--) {
      const bIn = out[idx];
      const aOut = out[idx - 1];
      if (sdPoly(aOut[0], aOut[1], tgtPoly) >= 0) {
        const hit = bisectBoundary(bIn, aOut, (x, y) => sdPoly(x, y, tgtPoly));
        out = [...out.slice(0, idx), hit];
        break;
      }
    }
  }

  const cleaned: Point[] = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    if (Math.hypot(out[i][0] - prev[0], out[i][1] - prev[1]) > 0.8) {
      cleaned.push(out[i]);
    }
  }
  return cleaned.length >= 2 ? cleaned : out;
}

/** Build an SVG path string with quadratic Bezier corner fillets and return the straight spans. */
export function buildFilletedPath(pts: Point[], filletR: number): { d: string; spans: Array<[Point, Point]> } {
  if (pts.length < 2) return { d: '', spans: [] };
  if (pts.length === 2) {
    return {
      d: `M ${fmt(pts[0][0])} ${fmt(pts[0][1])} L ${fmt(pts[1][0])} ${fmt(pts[1][1])}`,
      spans: [[pts[0], pts[1]]]
    };
  }

  const cmds: string[] = [`M ${fmt(pts[0][0])} ${fmt(pts[0][1])}`];
  const spans: Array<[Point, Point]> = [];
  let curStart = pts[0];

  for (let i = 1; i < pts.length - 1; i++) {
    const pPrev = pts[i - 1];
    const pCur = pts[i];
    const pNext = pts[i + 1];
    const vxIn = pCur[0] - pPrev[0];
    const vyIn = pCur[1] - pPrev[1];
    const vxOut = pNext[0] - pCur[0];
    const vyOut = pNext[1] - pCur[1];
    const lIn = Math.hypot(vxIn, vyIn);
    const lOut = Math.hypot(vxOut, vyOut);
    if (lIn < 1e-3 || lOut < 1e-3) continue;

    const uxIn = vxIn / lIn;
    const uyIn = vyIn / lIn;
    const uxOut = vxOut / lOut;
    const uyOut = vyOut / lOut;

    if (Math.abs(uxIn * uyOut - uyIn * uxOut) < 1e-3) continue;

    const cut = Math.min(filletR, 0.42 * lIn, 0.42 * lOut);
    const pEnter: Point = [pCur[0] - uxIn * cut, pCur[1] - uyIn * cut];
    const pExit: Point = [pCur[0] + uxOut * cut, pCur[1] + uyOut * cut];

    cmds.push(`L ${fmt(pEnter[0])} ${fmt(pEnter[1])}`);
    cmds.push(`Q ${fmt(pCur[0])} ${fmt(pCur[1])}, ${fmt(pExit[0])} ${fmt(pExit[1])}`);
    spans.push([curStart, pEnter]);
    curStart = pExit;
  }

  cmds.push(`L ${fmt(pts[pts.length - 1][0])} ${fmt(pts[pts.length - 1][1])}`);
  spans.push([curStart, pts[pts.length - 1]]);
  return { d: cmds.join(' '), spans };
}

/** Clip an initially large bounding box against directional half-planes via Sutherland-Hodgman. */
export function clipHalfPlanes(
  planes: Array<[HexNormalDir, Point, number]>
): { points: Point[]; edgeMap: Partial<Record<HexNormalDir, [Point, Point]>> } {
  const big = 1e5;
  let poly: Point[] = [
    [-big, -big],
    [big, -big],
    [big, big],
    [-big, big]
  ];

  for (const [, [nx, ny], d] of planes) {
    if (poly.length === 0) break;
    const out: Point[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const da = nx * a[0] + ny * a[1] - d;
      const db = nx * b[0] + ny * b[1] - d;
      const aIn = da <= 1e-6;
      const bIn = db <= 1e-6;
      if (aIn && bIn) {
        out.push(b);
      } else if (aIn && !bIn) {
        const t = Math.abs(da - db) > 1e-9 ? da / (da - db) : 0;
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      } else if (!aIn && bIn) {
        const t = Math.abs(da - db) > 1e-9 ? da / (da - db) : 0;
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        out.push(b);
      }
    }
    poly = out;
  }

  const cleaned: Point[] = [];
  for (const p of poly) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-3) {
      cleaned.push(p);
    }
  }
  if (
    cleaned.length >= 2 &&
    Math.hypot(cleaned[0][0] - cleaned[cleaned.length - 1][0], cleaned[0][1] - cleaned[cleaned.length - 1][1]) <= 1e-3
  ) {
    cleaned.pop();
  }

  const edgeMap: Partial<Record<HexNormalDir, [Point, Point]>> = {};
  for (const [dname, [nx, ny], d] of planes) {
    for (let i = 0; i < cleaned.length; i++) {
      const p0 = cleaned[i];
      const p1 = cleaned[(i + 1) % cleaned.length];
      if (
        Math.abs(nx * p0[0] + ny * p0[1] - d) < 1e-2 &&
        Math.abs(nx * p1[0] + ny * p1[1] - d) < 1e-2 &&
        Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1.0
      ) {
        edgeMap[dname] = [p0, p1];
        break;
      }
    }
  }

  return { points: cleaned, edgeMap };
}

/** Compute a 6-sided lattice-snapped `hex_hull` bounding zone around `points`. */
export function computeHexHullZone(
  points: Point[],
  gridR: number,
  padDx = 0.85
): { points: Point[]; edgeMap: Partial<Record<HexNormalDir, [Point, Point]>> } {
  if (points.length === 0) return { points: [], edgeMap: {} };
  const dx = Math.sqrt(3) * gridR;
  const halfDx = 0.5 * dx;
  const planes: Array<[HexNormalDir, Point, number]> = HEX_DIRS.map(([dname, [nx, ny]]) => {
    const base = Math.max(...points.map(([px, py]) => nx * px + ny * py));
    const rawD = base + padDx * dx;
    const snappedD = Math.ceil((rawD - 1e-6) / halfDx) * halfDx;
    return [dname, [nx, ny], snappedD];
  });
  return clipHalfPlanes(planes);
}

export interface OrientedBox {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  angleDeg: number;
}

/** Return the 4 rotated world-space corners of an `OrientedBox`. */
export function obbCorners(box: OrientedBox): [Point, Point, Point, Point] {
  const rad = (box.angleDeg * Math.PI) / 180;
  const ca = Math.cos(rad);
  const sa = Math.sin(rad);
  const signs: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ];
  return signs.map(([sx, sy]) => {
    const lx = sx * box.halfW;
    const ly = sy * box.halfH;
    return [box.cx + lx * ca - ly * sa, box.cy + lx * sa + ly * ca] as Point;
  }) as [Point, Point, Point, Point];
}

/** Test intersection between two 2D `OrientedBox` bounds via 4-axis SAT projection. */
export function obbIntersects(a: OrientedBox, b: OrientedBox, pad = 2): boolean {
  const halfPad = pad * 0.5;
  const rBound =
    Math.abs(a.halfW + halfPad) +
    Math.abs(a.halfH + halfPad) +
    Math.abs(b.halfW + halfPad) +
    Math.abs(b.halfH + halfPad);
  const dx = a.cx - b.cx;
  const dy = a.cy - b.cy;
  if (dx * dx + dy * dy > rBound * rBound) return false;

  const aPadded: OrientedBox = { ...a, halfW: a.halfW + halfPad, halfH: a.halfH + halfPad };
  const bPadded: OrientedBox = { ...b, halfW: b.halfW + halfPad, halfH: b.halfH + halfPad };
  const ca = obbCorners(aPadded);
  const cb = obbCorners(bPadded);

  const axes: Point[] = [];
  for (const angDeg of [aPadded.angleDeg, bPadded.angleDeg]) {
    const rad = (angDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    axes.push([c, s], [-s, c]);
  }

  for (const [ax, ay] of axes) {
    let minA = Number.POSITIVE_INFINITY;
    let maxA = Number.NEGATIVE_INFINITY;
    for (const [px, py] of ca) {
      const proj = px * ax + py * ay;
      if (proj < minA) minA = proj;
      if (proj > maxA) maxA = proj;
    }
    let minB = Number.POSITIVE_INFINITY;
    let maxB = Number.NEGATIVE_INFINITY;
    for (const [px, py] of cb) {
      const proj = px * ax + py * ay;
      if (proj < minB) minB = proj;
      if (proj > maxB) maxB = proj;
    }
    if (maxA < minB || maxB < minA) return false;
  }
  return true;
}

/** Build a conservative `OrientedBox` for an SVG text label including halo stroke padding. */
export function measureLabelObb(
  text: string,
  x: number,
  y: number,
  anchor: 'start' | 'middle' | 'end',
  fontSize: number,
  angleDeg = 0
): OrientedBox {
  const width = Math.max(14, text.length * fontSize * 0.66 + 10);
  const height = fontSize + 8;
  const halfW = width * 0.5;
  const halfH = height * 0.5;

  const localShiftX = anchor === 'start' ? halfW - 4 : anchor === 'end' ? -(halfW - 4) : 0;
  const localShiftY = -fontSize * 0.30;

  const rad = (angleDeg * Math.PI) / 180;
  const ca = Math.cos(rad);
  const sa = Math.sin(rad);

  return {
    cx: x + localShiftX * ca - localShiftY * sa,
    cy: y + localShiftX * sa + localShiftY * ca,
    halfW,
    halfH,
    angleDeg
  };
}

export const ALLOWED_METRO_BEARINGS_DEG: readonly number[] = [
  0, 30, 45, 60, 90, 120, 135, 150, 180, -150, -135, -120, -90, -60, -45, -30
];

/** Wrap any angle in degrees into `(-180, 180]`. */
function wrapDeg(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d <= -180) d += 360;
  return d;
}

/** Shortest signed angular delta `b - a` in `[-180, 180]`. */
function angularDeltaDeg(a: number, b: number): number {
  return wrapDeg(b - a);
}

/**
 * Project polar angle `angleRad` onto the perimeter of a pointy-top regular hexagon
 * of circumradius `hexRadius` centered at `(0, 0)`.
 * Vertices sit at `30° + 60°*k`, and flat edge normals sit at `0°, ±60°, ±120°, 180°`.
 */
export function hexRingPoint(angleRad: number, hexRadius: number): Point {
  const cos30 = Math.sqrt(3) * 0.5;
  const twoPi = Math.PI * 2;
  const deg = (((angleRad * 180) / Math.PI) % 360 + 360) % 360;
  const facetIdx = Math.floor(((deg + 30) % 360) / 60);
  const normalDeg = facetIdx * 60;
  const normalRad = (normalDeg * Math.PI) / 180;
  const relRad = (((angleRad - normalRad) % twoPi) + twoPi) % twoPi;
  const signedRel = relRad > Math.PI ? relRad - twoPi : relRad;
  const radial = (hexRadius * cos30) / Math.max(0.5, Math.cos(signedRel));
  return [radial * Math.cos(angleRad), radial * Math.sin(angleRad)];
}

/** Return the 6 corner vertices of a concentric pointy-top hexagon ring centered at `(0, 0)`. */
export function pointyHexRingVertices(hexRadius: number): Point[] {
  return pointyHexVertices(0, 0, hexRadius);
}

/**
 * Snap an arbitrary bearing in degrees to the nearest 60-deg hex-lace bearing
 * (`0, ±30, ±60, ±90, ±120, ±150, 180`) or optional 45-deg skewed-X diagonal (`±45, ±135`).
 */
export function snapMetroBearing(angleDeg: number): number {
  const target = wrapDeg(angleDeg);
  let best = ALLOWED_METRO_BEARINGS_DEG[0];
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const cand of ALLOWED_METRO_BEARINGS_DEG) {
    const diff = Math.abs(angularDeltaDeg(cand, target));
    if (diff < bestDiff - 1e-6) {
      bestDiff = diff;
      best = cand;
    }
  }
  return best;
}

export interface RoutedMetroTrack {
  d: string;
  spans: Array<[Point, Point]>;
  dockPoint: Point;
  trunkMid: Point;
  trunkDir: Point;
}

/**
 * Route an outward trunk-and-branch metro track:
 * travels straight from `src` along snapped bearing `trunkDeg` shifted perpendicularly by `laneOffset`
 * up to `branchDist`, bends via `buildFilletedPath` cleanly along the nearest snapped vector toward `tgt`,
 * and trims flush to `[srcR, tgtR]`.
 */
export function routeTrunkBranchPath(
  src: Point,
  tgt: Point,
  trunkDeg: number,
  branchDist: number,
  laneOffset: number,
  srcR: number,
  tgtR: number,
  filletR = 16
): RoutedMetroTrack {
  const trunkRad = (trunkDeg * Math.PI) / 180;
  const ux = Math.cos(trunkRad);
  const uy = Math.sin(trunkRad);
  const nx = -uy;
  const ny = ux;

  const directDist = Math.hypot(tgt[0] - src[0], tgt[1] - src[1]);
  const clampedBranch = Math.min(Math.max(branchDist, srcR + 28), Math.max(srcR + 34, directDist * 0.72));

  const startPt: Point = [src[0] + nx * laneOffset, src[1] + ny * laneOffset];
  const elbow: Point = [src[0] + ux * clampedBranch + nx * laneOffset, src[1] + uy * clampedBranch + ny * laneOffset];

  const remDx = tgt[0] - elbow[0];
  const remDy = tgt[1] - elbow[1];
  const remLen = Math.hypot(remDx, remDy);

  const rawPts: Point[] = [startPt];
  if (remLen > 12) {
    // Only keep elbow when target lies meaningfully away from the trunk line
    const crossPerp = Math.abs(remDx * uy - remDy * ux);
    if (crossPerp > 6) {
      rawPts.push(elbow);
      // Optional intermediate snapped elbow when final approach exceeds 30 deg from trunk
      const remDeg = (Math.atan2(remDy, remDx) * 180) / Math.PI;
      const snappedApproach = snapMetroBearing(remDeg);
      if (Math.abs(angularDeltaDeg(snappedApproach, remDeg)) > 9 && remLen > 56) {
        const aRad = (snappedApproach * Math.PI) / 180;
        const hop = remLen * 0.52;
        rawPts.push([elbow[0] + Math.cos(aRad) * hop, elbow[1] + Math.sin(aRad) * hop]);
      }
    }
  }
  rawPts.push([tgt[0], tgt[1]]);

  const trimmed = trimPolylineToHexes(rawPts, src, srcR, tgt, tgtR);
  const { d, spans } = buildFilletedPath(trimmed, filletR);
  const trunkSpan = spans[0] || [trimmed[0], trimmed[trimmed.length - 1]];
  const trunkMid: Point = [
    0.5 * (trunkSpan[0][0] + trunkSpan[1][0]),
    0.5 * (trunkSpan[0][1] + trunkSpan[1][1])
  ];

  return {
    d,
    spans,
    dockPoint: trimmed[trimmed.length - 1],
    trunkMid,
    trunkDir: [ux, uy]
  };
}

/**
 * Route a cross-sector track around `(0, 0)` along concentric pointy-top hex bypass channels
 * so tracks to multi-pattern merged targets never slice across the central Interchange Hub.
 */
export function routeHexBypassPath(
  src: Point,
  tgt: Point,
  bypassRadius: number,
  laneOffset: number,
  srcR: number,
  tgtR: number,
  filletR = 16
): RoutedMetroTrack {
  const a0 = Math.atan2(src[1], src[0]);
  const a1 = Math.atan2(tgt[1], tgt[0]);
  let delta = a1 - a0;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;

  const channelR = Math.max(96, bypassRadius + laneOffset);
  const steps = Math.max(2, Math.min(5, Math.ceil(Math.abs(delta) / (Math.PI / 3))));
  const rawPts: Point[] = [[src[0], src[1]]];

  // If departing from central hub (0, 0), step cleanly out along a snapped ray near target/bypass start
  if (Math.hypot(src[0], src[1]) < 8) {
    const exitAngle = a1 - delta * 0.65;
    rawPts.push(hexRingPoint(exitAngle, channelR));
    rawPts.push(hexRingPoint((exitAngle + a1) * 0.5, channelR));
  } else {
    for (let i = 1; i <= steps; i++) {
      const a = a0 + (delta * i) / (steps + 1);
      rawPts.push(hexRingPoint(a, channelR));
    }
  }
  rawPts.push([tgt[0], tgt[1]]);

  const trimmed = trimPolylineToHexes(rawPts, src, srcR, tgt, tgtR);
  const { d, spans } = buildFilletedPath(trimmed, filletR);
  const midSpan = spans[Math.floor(spans.length / 2)] || [trimmed[0], trimmed[trimmed.length - 1]];
  const sdx = midSpan[1][0] - midSpan[0][0];
  const sdy = midSpan[1][1] - midSpan[0][1];
  const slen = Math.hypot(sdx, sdy) || 1;

  return {
    d,
    spans,
    dockPoint: trimmed[trimmed.length - 1],
    trunkMid: [0.5 * (midSpan[0][0] + midSpan[1][0]), 0.5 * (midSpan[0][1] + midSpan[1][1])],
    trunkDir: [sdx / slen, sdy / slen]
  };
}

/** Measure a horizontal pill badge centered at `(cx, cy)`. */
export function measurePillObb(
  text: string,
  cx: number,
  cy: number,
  fontSize = 10,
  height = 19,
  padX = 18
): OrientedBox {
  const width = Math.max(36, text.length * fontSize * 0.64 + padX);
  return {
    cx,
    cy,
    halfW: width * 0.5,
    halfH: height * 0.5,
    angleDeg: 0
  };
}

/** Measure a horizontal 1- or 2-line SVG text block centered or anchored horizontally at `(x, y)`. */
export function measureMultiLineObb(
  lines: string[],
  x: number,
  y: number,
  anchor: 'start' | 'middle' | 'end',
  fontSize = 11,
  lineHeight = 14
): OrientedBox {
  const cleanLines = lines.length > 0 ? lines : [''];
  const maxLen = Math.max(...cleanLines.map(l => l.length), 1);
  const width = Math.max(18, maxLen * fontSize * 0.64 + 10);
  const height = fontSize + Math.max(0, cleanLines.length - 1) * lineHeight + 8;
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const shiftX = anchor === 'start' ? halfW - 4 : anchor === 'end' ? -(halfW - 4) : 0;
  const topOffset = -fontSize * 0.72;
  const cy = y + topOffset + height * 0.5 - 3;

  return {
    cx: x + shiftX,
    cy,
    halfW,
    halfH,
    angleDeg: 0
  };
}

/** Check exact 2D SAT intersection between an OBB and any convex polygon (with optional expansion padding). */
export function obbIntersectsConvexPolygon(box: OrientedBox, poly: Point[], pad = 0): boolean {
  if (poly.length < 3) return false;
  const halfPad = pad * 0.5;
  const corners = obbCorners({ ...box, halfW: box.halfW + halfPad, halfH: box.halfH + halfPad });

  const axes: Point[] = [];
  const rad = (box.angleDeg * Math.PI) / 180;
  axes.push([Math.cos(rad), Math.sin(rad)], [-Math.sin(rad), Math.cos(rad)]);
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % poly.length];
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    if (len > 1e-6) {
      axes.push([-dy / len, dx / len]);
    }
  }

  for (const [ax, ay] of axes) {
    let minA = Number.POSITIVE_INFINITY;
    let maxA = Number.NEGATIVE_INFINITY;
    for (const [cx, cy] of corners) {
      const p = cx * ax + cy * ay;
      if (p < minA) minA = p;
      if (p > maxA) maxA = p;
    }
    let minB = Number.POSITIVE_INFINITY;
    let maxB = Number.NEGATIVE_INFINITY;
    for (const [px, py] of poly) {
      const p = px * ax + py * ay;
      if (p < minB) minB = p;
      if (p > maxB) maxB = p;
    }
    if (maxA < minB || maxB < minA) return false;
  }
  return true;
}
