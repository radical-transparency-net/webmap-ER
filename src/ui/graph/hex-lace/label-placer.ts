import { HEX_GRID_TOKENS } from './tokens';
import {
  Point,
  CompassDir,
  HexNormalDir,
  OrientedBox,
  obbIntersects,
  obbIntersectsConvexPolygon,
  measureLabelObb,
  measurePillObb,
  measureMultiLineObb
} from './lattice';

export interface PlacedLabelBox {
  kind: 'node' | 'edge' | 'bundle' | 'zone';
  id: string;
  box: OrientedBox;
}

export interface LabelPlacerNode {
  id: string;
  label: string;
  labelLines?: string[];
  x: number;
  y: number;
  isSeed?: boolean;
  style: 'hub' | 'normal' | 'missing' | 'deprecated';
  preferredDir: CompassDir;
  preferredAngleDeg?: number;
  labelOffset: Point;
  labelAnchor: 'start' | 'middle' | 'end';
}

export interface LabelPlacerBundle {
  id: string;
  labelText: string;
  trunkMid?: Point;
  trunkDir?: Point;
  spans?: Array<[Point, Point]>;
  perpSign?: number;
  labelPos: Point;
  labelAngle?: number;
  pillWidth?: number;
  pillHeight?: number;
}

export type LabelPlacerEdge = LabelPlacerBundle;

export interface LabelPlacerZone {
  id: string;
  label: string;
  rtCode?: string;
  headerLabel?: string;
  points: Point[];
  preferredDir: CompassDir;
  sectorMidDeg?: number;
  edgeMap: Partial<Record<HexNormalDir, [Point, Point]>>;
  labelPos: Point;
  labelAngle: number;
  labelAnchor: 'start' | 'middle' | 'end';
  headerWidth?: number;
  headerHeight?: number;
}

export interface LabelPlacerOptions {
  pad?: number;
}

export interface LabelPlacerResult {
  labelBoxes: PlacedLabelBox[];
}

interface CollisionScore {
  hardHits: number;
  padHits: number;
}

const WORST_SCORE: CollisionScore = {
  hardHits: Number.POSITIVE_INFINITY,
  padHits: Number.POSITIVE_INFINITY
};

/** Truncate station display labels consistently with SAT measurement bounds. */
export function displayNodeLabel(label: string): string {
  return label.length > 26 ? label.slice(0, 24) + '…' : label;
}

/** Measure exact horizontal pixel box of a `rel=...` edge bundle pill. */
export function measureBundlePillSize(labelText: string): { width: number; height: number } {
  const obb = measurePillObb(labelText, 0, 0, 10, 19, 18);
  return { width: obb.halfW * 2, height: obb.halfH * 2 };
}

/** Measure exact horizontal OBB & SVG rect geometry of the seed hub caption pill. */
export function measureSeedPillObb(
  seedText: string,
  x: number,
  y: number,
  anchor: 'start' | 'middle' | 'end'
): { cx: number; cy: number; width: number; height: number; box: OrientedBox } {
  const width = Math.max(84, seedText.length * 7.8 + 24);
  const height = 24;
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const shiftX = anchor === 'start' ? halfW - 4 : anchor === 'end' ? -(halfW - 4) : 0;
  const cx = x + shiftX;
  const cy = y;
  return {
    cx,
    cy,
    width,
    height,
    box: { cx, cy, halfW, halfH, angleDeg: 0 }
  };
}

/** Measure exact horizontal pixel box of a two-part `[RT-Pxx | Category]` metro header badge. */
export function measureZoneHeaderSize(
  rtCode: string,
  headerLabel: string
): { width: number; height: number; capWidth: number } {
  const capWidth = Math.max(46, Math.round(rtCode.length * 6.4 + 14));
  const bodyWidth = Math.max(54, Math.round(headerLabel.length * 6.2 + 16));
  return { width: capWidth + bodyWidth, height: 22, capWidth };
}

function compassOffset(dir: CompassDir, radius: number): { offset: Point; anchor: 'start' | 'middle' | 'end' } {
  switch (dir) {
    case 'E':
      return { offset: [radius, 4], anchor: 'start' };
    case 'W':
      return { offset: [-radius, 4], anchor: 'end' };
    case 'NE':
      return { offset: [radius * 0.78, -radius * 0.68], anchor: 'start' };
    case 'SE':
      return { offset: [radius * 0.78, radius * 0.88], anchor: 'start' };
    case 'NW':
      return { offset: [-radius * 0.78, -radius * 0.68], anchor: 'end' };
    case 'SW':
      return { offset: [-radius * 0.78, radius * 0.88], anchor: 'end' };
    case 'N':
      return { offset: [0, -radius - 2], anchor: 'middle' };
    case 'S':
      return { offset: [0, radius + 9], anchor: 'middle' };
  }
}

function countCollisions(box: OrientedBox, obstacles: OrientedBox[], pad: number): number {
  let hits = 0;
  for (const obs of obstacles) {
    if (obbIntersects(box, obs, pad)) hits++;
  }
  return hits;
}

function scoreBox(
  box: OrientedBox,
  obstacles: OrientedBox[],
  pad: number,
  disallowedPolys: Point[][] = []
): CollisionScore {
  let hardHits = countCollisions(box, obstacles, 0);
  for (const poly of disallowedPolys) {
    if (obbIntersectsConvexPolygon(box, poly, 0)) hardHits++;
  }
  if (pad <= 0) {
    return { hardHits, padHits: hardHits };
  }
  let padHits = countCollisions(box, obstacles, pad);
  for (const poly of disallowedPolys) {
    if (obbIntersectsConvexPolygon(box, poly, pad)) padHits++;
  }
  return { hardHits, padHits };
}

function isBetterScore(next: CollisionScore, best: CollisionScore): boolean {
  if (next.hardHits !== best.hardHits) return next.hardHits < best.hardHits;
  return next.padHits < best.padHits;
}

function searchSpiralFallback(
  center: Point,
  buildBox: (px: number, py: number) => OrientedBox,
  obstacles: OrientedBox[],
  pad: number,
  startRadius: number,
  initialBest: { px: number; py: number; box: OrientedBox; score: CollisionScore },
  disallowedPolys: Point[][] = []
): { px: number; py: number; box: OrientedBox; score: CollisionScore } {
  let best = initialBest;
  const maxRings = 42;
  const anglesPerRing = 12;
  const ringStep = 16;

  for (let ring = 0; ring < maxRings; ring++) {
    const rad = startRadius + ring * ringStep;
    for (let aIdx = 0; aIdx < anglesPerRing; aIdx++) {
      const theta = ((aIdx * 360) / anglesPerRing + ring * 15) * (Math.PI / 180);
      const px = center[0] + rad * Math.cos(theta);
      const py = center[1] + rad * Math.sin(theta);
      const box = buildBox(px, py);
      const score = scoreBox(box, obstacles, pad, disallowedPolys);
      if (isBetterScore(score, best.score)) {
        best = { px, py, box, score };
        if (score.hardHits === 0 && score.padHits === 0) return best;
      }
    }
  }
  return best;
}

function compassOrderFromAngle(angleDeg?: number, fallback: CompassDir = 'E'): CompassDir[] {
  const allDirs: CompassDir[] = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'];
  if (angleDeg === undefined || !Number.isFinite(angleDeg)) {
    return [fallback, ...allDirs.filter(d => d !== fallback)];
  }
  const dirVec: Record<CompassDir, number> = {
    E: 0, SE: 45, S: 90, SW: 135, W: 180, NW: -135, N: -90, NE: -45
  };
  return [...allDirs].sort((a, b) => {
    const da = Math.abs((((angleDeg - dirVec[a]) % 360 + 540) % 360) - 180);
    const db = Math.abs((((angleDeg - dirVec[b]) % 360 + 540) % 360) - 180);
    return da - db;
  });
}

function measureNodeBox(node: LabelPlacerNode, x: number, y: number, anchor: 'start' | 'middle' | 'end'): OrientedBox {
  if (node.isSeed) {
    const seedText = node.labelLines?.length ? node.labelLines.join(' ') : displayNodeLabel(node.label);
    return measureSeedPillObb(seedText, x, y, anchor).box;
  }
  if (node.labelLines && node.labelLines.length > 0) {
    return measureMultiLineObb(node.labelLines, x, y, anchor, 11, 14);
  }
  const text = displayNodeLabel(node.label);
  return measureLabelObb(text, x, y, anchor, 11, 0);
}

function placeRadialNodeLabel(
  node: LabelPlacerNode,
  dirs: CompassDir[],
  radii: number[],
  obstacles: OrientedBox[],
  labelBoxes: PlacedLabelBox[],
  pad: number
): void {
  let bestOffset = node.labelOffset;
  let bestAnchor = node.labelAnchor;
  let bestBox = measureNodeBox(node, node.x + bestOffset[0], node.y + bestOffset[1], bestAnchor);
  let bestScore = WORST_SCORE;

  outer: for (const rad of radii) {
    for (const dir of dirs) {
      const cand = compassOffset(dir, rad);
      const box = measureNodeBox(node, node.x + cand.offset[0], node.y + cand.offset[1], cand.anchor);
      const score = scoreBox(box, obstacles, pad);
      if (isBetterScore(score, bestScore)) {
        bestScore = score;
        bestOffset = cand.offset;
        bestAnchor = cand.anchor;
        bestBox = box;
        if (score.hardHits === 0 && score.padHits === 0) break outer;
      }
    }
  }

  if (bestScore.hardHits > 0) {
    const fallbackStart = (radii[radii.length - 1] ?? 60) + 18;
    const spiral = searchSpiralFallback(
      [node.x, node.y],
      (px, py) => measureNodeBox(node, px, py, 'middle'),
      obstacles,
      pad,
      fallbackStart,
      { px: node.x + bestOffset[0], py: node.y + bestOffset[1], box: bestBox, score: bestScore }
    );
    if (isBetterScore(spiral.score, bestScore)) {
      bestOffset = [spiral.px - node.x, spiral.py - node.y];
      bestAnchor = 'middle';
      bestBox = spiral.box;
    }
  }

  node.labelOffset = bestOffset;
  node.labelAnchor = bestAnchor;
  obstacles.push(bestBox);
  labelBoxes.push({ kind: 'node', id: node.id, box: bestBox });
}

function buildZoneCandidateSegments(zone: LabelPlacerZone): Array<[Point, Point]> {
  const segs: Array<[Point, Point]> = [];
  const normalOrder: HexNormalDir[] = ['NE', 'NW', 'E', 'W', 'SE', 'SW'];
  const prefNormal: HexNormalDir =
    zone.preferredDir === 'N' ? 'NE' : zone.preferredDir === 'S' ? 'SE' : zone.preferredDir;
  const candidateNormals: HexNormalDir[] = [prefNormal, ...normalOrder.filter(n => n !== prefNormal)];

  for (const nDir of candidateNormals) {
    const edge = zone.edgeMap[nDir];
    if (edge && Math.hypot(edge[1][0] - edge[0][0], edge[1][1] - edge[0][1]) > 1e-3) {
      segs.push(edge);
    }
  }
  if (zone.points.length >= 2) {
    for (let i = 0; i < zone.points.length; i++) {
      const p0 = zone.points[i];
      const p1 = zone.points[(i + 1) % zone.points.length];
      if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1e-3) {
        segs.push([p0, p1]);
      }
    }
  }
  return segs;
}

function zoneCentroid(zone: LabelPlacerZone): Point | null {
  if (zone.points.length > 0) {
    const sx = zone.points.reduce((acc, p) => acc + p[0], 0);
    const sy = zone.points.reduce((acc, p) => acc + p[1], 0);
    return [sx / zone.points.length, sy / zone.points.length];
  }
  const edgeVerts: Point[] = [];
  for (const edge of Object.values(zone.edgeMap)) {
    if (edge) {
      edgeVerts.push(edge[0], edge[1]);
    }
  }
  if (edgeVerts.length === 0) return null;
  return [
    edgeVerts.reduce((acc, p) => acc + p[0], 0) / edgeVerts.length,
    edgeVerts.reduce((acc, p) => acc + p[1], 0) / edgeVerts.length
  ];
}

/**
 * Resolve collision-free horizontal positions for seed hub pills, edge bundle pills,
 * 2-line station labels, and two-part RT-Pattern headers using 4-axis SAT OBB checks.
 */
export function resolveNonOverlappingLabels(
  nodes: LabelPlacerNode[],
  bundles: LabelPlacerBundle[],
  zones: LabelPlacerZone[],
  options?: LabelPlacerOptions
): LabelPlacerResult {
  const nodePad = options?.pad ?? 3;
  const edgePad = options?.pad ?? 2;
  const obstacles: OrientedBox[] = [];
  const labelBoxes: PlacedLabelBox[] = [];

  // Seed fixed hex station obstacles
  for (const n of nodes) {
    const r = n.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
    obstacles.push({ cx: n.x, cy: n.y, halfW: r + 6, halfH: r + 6, angleDeg: 0 });
  }

  // Pass 1 — Seed Interchange Hub caption pill (all horizontal)
  const hubDirs: CompassDir[] = ['S', 'N', 'SW', 'SE', 'NW', 'NE', 'W', 'E'];
  const hubRadii = [
    HEX_GRID_TOKENS.hub_outer_r + 22,
    HEX_GRID_TOKENS.hub_outer_r + 40,
    HEX_GRID_TOKENS.hub_outer_r + 60
  ];
  for (const hub of nodes) {
    if (!hub.isSeed) continue;
    placeRadialNodeLabel(hub, hubDirs, hubRadii, obstacles, labelBoxes, nodePad);
  }

  // Pass 2 — Horizontal rel=... Bundle Pills (or legacy spans fallback)
  for (const bundle of bundles) {
    if (bundle.spans && bundle.spans.length === 0 && !bundle.trunkMid) continue;

    const pillSize =
      bundle.pillWidth && bundle.pillHeight
        ? { width: bundle.pillWidth, height: bundle.pillHeight }
        : measureBundlePillSize(bundle.labelText);

    const buildPillBox = (px: number, py: number): OrientedBox => ({
      cx: px,
      cy: py,
      halfW: pillSize.width * 0.5,
      halfH: pillSize.height * 0.5,
      angleDeg: 0
    });

    const candidates: Point[] = [];
    if (bundle.trunkMid) {
      const [mx, my] = bundle.trunkMid;
      const [rawTx, rawTy] = bundle.trunkDir ?? [0, 0];
      const tLen = Math.hypot(rawTx, rawTy);
      const ux = tLen > 1e-6 ? rawTx / tLen : 1;
      const uy = tLen > 1e-6 ? rawTy / tLen : 0;
      const nx = -uy;
      const ny = ux;
      const alongShifts = [0, -22, 22, -46, 46];
      const perpDists = [0, 18, -18, 34, -34, 52, -52];
      for (const pDist of perpDists) {
        for (const aShift of alongShifts) {
          candidates.push([mx + ux * aShift + nx * pDist, my + uy * aShift + ny * pDist]);
        }
      }
    } else if (bundle.spans && bundle.spans.length > 0) {
      let mainSpan = bundle.spans[0];
      let bestLen = -1;
      for (const sp of bundle.spans) {
        const l = Math.hypot(sp[1][0] - sp[0][0], sp[1][1] - sp[0][1]);
        if (l > bestLen) {
          bestLen = l;
          mainSpan = sp;
        }
      }
      const dx = mainSpan[1][0] - mainSpan[0][0];
      const dy = mainSpan[1][1] - mainSpan[0][1];
      const len = bestLen > 1e-3 ? bestLen : 1;
      const ux = bestLen > 1e-3 ? dx / len : 1;
      const uy = bestLen > 1e-3 ? dy / len : 0;
      const nx = -uy;
      const ny = ux;
      const s = (bundle.perpSign ?? 1) >= 0 ? 1 : -1;
      const perpDists = [0, 14 * s, -14 * s, 26 * s, -26 * s, 40 * s, -40 * s, 56 * s, -56 * s];
      const tSlots = [0.5, 0.36, 0.64, 0.24, 0.76];
      for (const pDist of perpDists) {
        for (const t of tSlots) {
          candidates.push([mainSpan[0][0] + t * dx + nx * pDist, mainSpan[0][1] + t * dy + ny * pDist]);
        }
      }
    } else {
      candidates.push(bundle.labelPos);
    }

    let bestPos: Point = candidates[0] || bundle.labelPos;
    let bestBox = buildPillBox(bestPos[0], bestPos[1]);
    let bestScore = WORST_SCORE;

    for (const [px, py] of candidates) {
      const box = buildPillBox(px, py);
      const score = scoreBox(box, obstacles, edgePad);
      if (isBetterScore(score, bestScore)) {
        bestScore = score;
        bestPos = [px, py];
        bestBox = box;
        if (score.hardHits === 0 && score.padHits === 0) break;
      }
    }

    if (bestScore.hardHits > 0) {
      const anchorPt = bundle.trunkMid || bestPos;
      const spiral = searchSpiralFallback(anchorPt, buildPillBox, obstacles, edgePad, 24, {
        px: bestPos[0],
        py: bestPos[1],
        box: bestBox,
        score: bestScore
      });
      if (isBetterScore(spiral.score, bestScore)) {
        bestPos = [spiral.px, spiral.py];
        bestBox = spiral.box;
      }
    }

    bundle.labelPos = bestPos;
    if (bundle.labelAngle !== undefined) bundle.labelAngle = 0;
    obstacles.push(bestBox);
    labelBoxes.push({ kind: 'bundle', id: bundle.id, box: bestBox });
  }

  // Pass 3 — Multi-line Station URI labels radiating along polar sector direction
  const stationRadii = [
    HEX_GRID_TOKENS.node_r + 24,
    HEX_GRID_TOKENS.node_r + 42,
    HEX_GRID_TOKENS.node_r + 60,
    HEX_GRID_TOKENS.node_r + 78,
    HEX_GRID_TOKENS.node_r + 98
  ];
  for (const node of nodes) {
    if (node.isSeed) continue;
    const orderedDirs = compassOrderFromAngle(node.preferredAngleDeg, node.preferredDir);
    placeRadialNodeLabel(node, orderedDirs, stationRadii, obstacles, labelBoxes, nodePad);
  }

  // Pass 4 — Two-part horizontal RT-Pxx Metro-Line Header Badges outside zone hulls
  for (const zone of zones) {
    const centroid = zoneCentroid(zone);
    if (!centroid) continue;
    const [cx, cy] = centroid;

    const headerDims =
      zone.headerWidth && zone.headerHeight
        ? { width: zone.headerWidth, height: zone.headerHeight }
        : zone.rtCode && zone.headerLabel
          ? measureZoneHeaderSize(zone.rtCode, zone.headerLabel)
          : { width: Math.max(70, zone.label.length * 6.5 + 18), height: 22 };

    const buildHeaderBox = (px: number, py: number): OrientedBox => ({
      cx: px,
      cy: py,
      halfW: headerDims.width * 0.5,
      halfH: headerDims.height * 0.5,
      angleDeg: 0
    });

    // Reject headers intersecting non-owner L0 zone hulls so headers never drift into adjacent patterns
    const otherZonePolys = zones
      .filter(other => other.id !== zone.id && other.points.length >= 3)
      .map(other => other.points);

    const candidatePts: Point[] = [];
    if (zone.points.length > 0) {
      const targetAngleRad = ((zone.sectorMidDeg ?? Math.atan2(cy, cx) * (180 / Math.PI)) * Math.PI) / 180;
      const ux = Math.cos(targetAngleRad);
      const uy = Math.sin(targetAngleRad);
      let maxProj = Number.NEGATIVE_INFINITY;
      let anchorPt: Point = [cx, cy];
      for (const [vx, vy] of zone.points) {
        const proj = vx * ux + vy * uy;
        if (proj > maxProj) {
          maxProj = proj;
          anchorPt = [vx, vy];
        }
      }
      const nx = -uy;
      const ny = ux;
      for (const off of [26, 40, 56, 74]) {
        for (const tShift of [0, 32, -32, 64, -64]) {
          candidatePts.push([anchorPt[0] + ux * off + nx * tShift, anchorPt[1] + uy * off + ny * tShift]);
        }
      }
    }

    const segments = buildZoneCandidateSegments(zone);
    for (const off of [24, 38, 54, 72]) {
      for (const [p0, p1] of segments) {
        const mx = 0.5 * (p0[0] + p1[0]);
        const my = 0.5 * (p0[1] + p1[1]);
        const edx = p1[0] - p0[0];
        const edy = p1[1] - p0[1];
        const elen = Math.hypot(edx, edy);
        if (elen < 1e-3) continue;
        const tx = edx / elen;
        const ty = edy / elen;
        let nx = -ty;
        let ny = tx;
        if ((mx - cx) * nx + (my - cy) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        for (const tShift of [0, 30, -30, 62, -62]) {
          candidatePts.push([mx + nx * off + tx * tShift, my + ny * off + ty * tShift]);
        }
      }
    }

    if (candidatePts.length === 0) candidatePts.push(zone.labelPos);

    let bestPos: Point = candidatePts[0];
    let bestBox = buildHeaderBox(bestPos[0], bestPos[1]);
    let bestScore = WORST_SCORE;

    for (const [px, py] of candidatePts) {
      const box = buildHeaderBox(px, py);
      const score = scoreBox(box, obstacles, nodePad, otherZonePolys);
      if (isBetterScore(score, bestScore)) {
        bestScore = score;
        bestPos = [px, py];
        bestBox = box;
        if (score.hardHits === 0 && score.padHits === 0) break;
      }
    }

    if (bestScore.hardHits > 0) {
      const spiral = searchSpiralFallback(
        bestPos,
        buildHeaderBox,
        obstacles,
        nodePad,
        36,
        { px: bestPos[0], py: bestPos[1], box: bestBox, score: bestScore },
        otherZonePolys
      );
      if (isBetterScore(spiral.score, bestScore)) {
        bestPos = [spiral.px, spiral.py];
        bestBox = spiral.box;
      }
    }

    zone.labelPos = bestPos;
    zone.labelAngle = 0;
    zone.labelAnchor = 'middle';
    zone.headerWidth = headerDims.width;
    zone.headerHeight = headerDims.height;
    obstacles.push(bestBox);
    labelBoxes.push({ kind: 'zone', id: zone.id, box: bestBox });
  }

  return { labelBoxes };
}
