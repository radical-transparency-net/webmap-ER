import { HEX_GRID_TOKENS } from './tokens';
import {
  Point,
  CompassDir,
  HexNormalDir,
  OrientedBox,
  obbIntersects,
  measureLabelObb
} from './lattice';

export interface PlacedLabelBox {
  kind: 'node' | 'edge' | 'zone';
  id: string;
  box: OrientedBox;
}

export interface LabelPlacerNode {
  id: string;
  label: string;
  x: number;
  y: number;
  isSeed?: boolean;
  style: 'hub' | 'normal' | 'missing' | 'deprecated';
  preferredDir: CompassDir;
  labelOffset: Point;
  labelAnchor: 'start' | 'middle' | 'end';
}

export interface LabelPlacerEdge {
  id: string;
  labelText: string;
  spans: Array<[Point, Point]>;
  perpSign: number;
  labelPos: Point;
  labelAngle: number;
}

export interface LabelPlacerZone {
  id: string;
  label: string;
  points: Point[];
  preferredDir: CompassDir;
  edgeMap: Partial<Record<HexNormalDir, [Point, Point]>>;
  labelPos: Point;
  labelAngle: number;
  labelAnchor: 'start' | 'middle' | 'end';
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

/** Truncate long node labels to at most 26 characters with a trailing ellipsis. */
export function displayNodeLabel(label: string): string {
  return label.length > 26 ? label.slice(0, 24) + '…' : label;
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

function uprightAngle(dx: number, dy: number): number {
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg <= -90) deg += 180;
  if (deg > 90) deg -= 180;
  return deg;
}

function countCollisions(box: OrientedBox, obstacles: OrientedBox[], pad = 2): number {
  let hits = 0;
  for (const obs of obstacles) {
    if (obbIntersects(box, obs, pad)) hits++;
  }
  return hits;
}

function scoreBox(box: OrientedBox, obstacles: OrientedBox[], pad: number): CollisionScore {
  return {
    hardHits: countCollisions(box, obstacles, 0),
    padHits: countCollisions(box, obstacles, pad)
  };
}

function isBetterScore(cand: CollisionScore, best: CollisionScore): boolean {
  if (cand.hardHits !== best.hardHits) return cand.hardHits < best.hardHits;
  return cand.padHits < best.padHits;
}

function isCleanScore(score: CollisionScore): boolean {
  return score.hardHits === 0 && score.padHits === 0;
}

function searchSpiralFallback(
  anchorPt: Point,
  text: string,
  angleDeg: number,
  anchor: 'start' | 'middle' | 'end',
  fontSize: number,
  obstacles: OrientedBox[],
  pad: number,
  startRadius: number
): { pos: Point; box: OrientedBox; score: CollisionScore } {
  const anglesPerRing = 12;
  const maxRings = 30;
  const ringStep = 14;

  let bestPos: Point = [anchorPt[0], anchorPt[1]];
  let bestBox = measureLabelObb(text, anchorPt[0], anchorPt[1], anchor, fontSize, angleDeg);
  let bestScore = WORST_SCORE;

  for (let ring = 0; ring < maxRings; ring++) {
    const rad = startRadius + ring * ringStep;
    for (let k = 0; k < anglesPerRing; k++) {
      const theta = (k * Math.PI * 2) / anglesPerRing;
      const px = anchorPt[0] + rad * Math.cos(theta);
      const py = anchorPt[1] + rad * Math.sin(theta);
      const box = measureLabelObb(text, px, py, anchor, fontSize, angleDeg);
      const score = scoreBox(box, obstacles, pad);
      if (isBetterScore(score, bestScore)) {
        bestScore = score;
        bestPos = [px, py];
        bestBox = box;
        if (isCleanScore(score)) {
          return { pos: bestPos, box: bestBox, score: bestScore };
        }
      }
    }
  }

  return { pos: bestPos, box: bestBox, score: bestScore };
}

function placeRadialNodeLabel(
  node: LabelPlacerNode,
  orderedDirs: CompassDir[],
  radii: number[],
  obstacles: OrientedBox[],
  labelBoxes: PlacedLabelBox[],
  pad: number
): void {
  const text = displayNodeLabel(node.label);
  let bestOffset = node.labelOffset;
  let bestAnchor = node.labelAnchor;
  let bestBox = measureLabelObb(text, node.x + bestOffset[0], node.y + bestOffset[1], bestAnchor, 11, 0);
  let bestScore = WORST_SCORE;

  outerNode: for (const rad of radii) {
    for (const dir of orderedDirs) {
      const cand = compassOffset(dir, rad);
      const box = measureLabelObb(text, node.x + cand.offset[0], node.y + cand.offset[1], cand.anchor, 11, 0);
      const score = scoreBox(box, obstacles, pad);
      if (isBetterScore(score, bestScore)) {
        bestScore = score;
        bestOffset = cand.offset;
        bestAnchor = cand.anchor;
        bestBox = box;
        if (isCleanScore(score)) break outerNode;
      }
    }
  }

  if (!isCleanScore(bestScore)) {
    const spiral = searchSpiralFallback(
      [node.x, node.y],
      text,
      0,
      'middle',
      11,
      obstacles,
      pad,
      radii[0] + 14
    );
    if (isBetterScore(spiral.score, bestScore)) {
      bestOffset = [spiral.pos[0] - node.x, spiral.pos[1] - node.y];
      bestAnchor = 'middle';
      bestBox = spiral.box;
    }
  }

  node.labelOffset = bestOffset;
  node.labelAnchor = bestAnchor;
  obstacles.push(bestBox);
  labelBoxes.push({ kind: 'node', id: node.id, box: bestBox });
}

/**
 * Resolve collision-free positions for seed hubs, edge rel= labels, station URIs, and L0 zone headers
 * against station hex obstacles and previously placed labels using 4-axis SAT OBB checks.
 * Mutates `labelOffset`/`labelAnchor` on nodes, `labelPos`/`labelAngle` on edges, and
 * `labelPos`/`labelAngle`/`labelAnchor` on zones in place.
 */
export function resolveNonOverlappingLabels(
  nodes: LabelPlacerNode[],
  edges: LabelPlacerEdge[],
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

  // Pass 1 — Seed hub URI labels
  const hubDirs: CompassDir[] = ['S', 'N', 'SW', 'SE', 'NW', 'NE', 'W', 'E'];
  const hubRadii = [
    HEX_GRID_TOKENS.hub_outer_r + 26,
    HEX_GRID_TOKENS.hub_outer_r + 44,
    HEX_GRID_TOKENS.hub_outer_r + 62
  ];
  for (const hub of nodes) {
    if (!hub.isSeed) continue;
    placeRadialNodeLabel(hub, hubDirs, hubRadii, obstacles, labelBoxes, nodePad);
  }

  // Pass 2 — Edge rel= labels
  for (const edge of edges) {
    if (edge.spans.length === 0) continue;

    let mainSpan = edge.spans[0];
    let bestLen = -1;
    for (const span of edge.spans) {
      const len = Math.hypot(span[1][0] - span[0][0], span[1][1] - span[0][1]);
      if (len > bestLen) {
        bestLen = len;
        mainSpan = span;
      }
    }

    const isZeroSpan = bestLen < 1e-3;
    const dx = isZeroSpan ? 0 : mainSpan[1][0] - mainSpan[0][0];
    const dy = isZeroSpan ? 0 : mainSpan[1][1] - mainSpan[0][1];
    const nx = isZeroSpan ? 0 : -dy / bestLen;
    const ny = isZeroSpan ? -1 : dx / bestLen;
    const angle = isZeroSpan ? 0 : uprightAngle(dx, dy);

    const tSlots = isZeroSpan ? [0] : [0.5, 0.38, 0.62, 0.3, 0.7, 0.22, 0.78];
    const s = edge.perpSign >= 0 ? 1 : -1;
    const perpDists = [13 * s, -13 * s, 22 * s, -22 * s, 32 * s, -32 * s, 42 * s, -42 * s, 54 * s, -54 * s];

    let bestPos: Point = mainSpan[0];
    let bestBox = measureLabelObb(edge.labelText, bestPos[0], bestPos[1], 'middle', 10, angle);
    let bestScore = WORST_SCORE;

    outerEdge: for (const pDist of perpDists) {
      for (const t of tSlots) {
        const px = mainSpan[0][0] + t * dx + nx * pDist;
        const py = mainSpan[0][1] + t * dy + ny * pDist;
        const box = measureLabelObb(edge.labelText, px, py, 'middle', 10, angle);
        const score = scoreBox(box, obstacles, edgePad);
        if (isBetterScore(score, bestScore)) {
          bestScore = score;
          bestPos = [px, py];
          bestBox = box;
          if (isCleanScore(score)) break outerEdge;
        }
      }
    }

    if (!isCleanScore(bestScore)) {
      const anchorPt: Point = isZeroSpan
        ? mainSpan[0]
        : [0.5 * (mainSpan[0][0] + mainSpan[1][0]), 0.5 * (mainSpan[0][1] + mainSpan[1][1])];
      const spiral = searchSpiralFallback(anchorPt, edge.labelText, angle, 'middle', 10, obstacles, edgePad, 24);
      if (isBetterScore(spiral.score, bestScore)) {
        bestPos = spiral.pos;
        bestBox = spiral.box;
      }
    }

    edge.labelPos = bestPos;
    edge.labelAngle = angle;
    obstacles.push(bestBox);
    labelBoxes.push({ kind: 'edge', id: edge.id, box: bestBox });
  }

  // Pass 3 — Station URI labels
  const allDirs: CompassDir[] = ['N', 'S', 'E', 'W', 'NE', 'SE', 'NW', 'SW'];
  const stationRadii = [
    HEX_GRID_TOKENS.node_r + 24,
    HEX_GRID_TOKENS.node_r + 40,
    HEX_GRID_TOKENS.node_r + 56,
    HEX_GRID_TOKENS.node_r + 72,
    HEX_GRID_TOKENS.node_r + 88
  ];
  for (const node of nodes) {
    if (node.isSeed) continue;
    const orderedDirs: CompassDir[] = [
      node.preferredDir,
      ...allDirs.filter(d => d !== node.preferredDir)
    ];
    placeRadialNodeLabel(node, orderedDirs, stationRadii, obstacles, labelBoxes, nodePad);
  }

  // Pass 4 — L0 Pattern Zone headers placed outside hull along outward unit normal
  const normalOrder: HexNormalDir[] = ['NE', 'NW', 'E', 'W', 'SE', 'SW'];
  const normalOffsets = [14, 24, 34, 46, 58, 72];
  const tangentShifts = [0, 26, -26, 52, -52, 80, -80];

  for (const zone of zones) {
    const edgeMapEntries = Object.values(zone.edgeMap).filter((e): e is [Point, Point] => Boolean(e));
    if (zone.points.length === 0 && edgeMapEntries.length === 0) continue;

    const centroidPts =
      zone.points.length > 0 ? zone.points : edgeMapEntries.flatMap(([p0, p1]) => [p0, p1]);
    const cx = centroidPts.reduce((acc, p) => acc + p[0], 0) / centroidPts.length;
    const cy = centroidPts.reduce((acc, p) => acc + p[1], 0) / centroidPts.length;

    const prefNormal: HexNormalDir =
      zone.preferredDir === 'N' ? 'NE' : zone.preferredDir === 'S' ? 'SE' : zone.preferredDir;
    const candidateNormals: HexNormalDir[] = [
      prefNormal,
      ...normalOrder.filter(n => n !== prefNormal)
    ];

    const candidateSegments: Array<[Point, Point]> = [];
    for (const nDir of candidateNormals) {
      const edge = zone.edgeMap[nDir];
      if (edge && Math.hypot(edge[1][0] - edge[0][0], edge[1][1] - edge[0][1]) >= 1e-3) {
        candidateSegments.push(edge);
      }
    }
    if (zone.points.length >= 2) {
      for (let i = 0; i < zone.points.length; i++) {
        const p0 = zone.points[i];
        const p1 = zone.points[(i + 1) % zone.points.length];
        if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) >= 1e-3) {
          candidateSegments.push([p0, p1]);
        }
      }
    }

    let hasCandidate = false;
    let bestPos: Point = [cx, cy];
    let bestAngle = 0;
    let bestBox = measureLabelObb(zone.label, cx, cy, 'middle', 9.5, 0);
    let bestScore = WORST_SCORE;

    outerZone: for (const normOff of normalOffsets) {
      for (const [p0, p1] of candidateSegments) {
        const mx = 0.5 * (p0[0] + p1[0]);
        const my = 0.5 * (p0[1] + p1[1]);
        const edx = p1[0] - p0[0];
        const edy = p1[1] - p0[1];
        const elen = Math.hypot(edx, edy);
        if (elen < 1e-3) continue;
        const tx = edx / elen;
        const ty = edy / elen;

        // Outward unit normal verified against zone centroid
        let nx = -ty;
        let ny = tx;
        if ((mx - cx) * nx + (my - cy) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        const angle = uprightAngle(edx, edy);

        for (const tShift of tangentShifts) {
          const px = mx + nx * normOff + tx * tShift;
          const py = my + ny * normOff + ty * tShift;
          const box = measureLabelObb(zone.label, px, py, 'middle', 9.5, angle);
          const score = scoreBox(box, obstacles, nodePad);
          if (!hasCandidate || isBetterScore(score, bestScore)) {
            hasCandidate = true;
            bestScore = score;
            bestPos = [px, py];
            bestAngle = angle;
            bestBox = box;
            if (isCleanScore(score)) break outerZone;
          }
        }
      }
    }

    if (!hasCandidate || !isCleanScore(bestScore)) {
      const spiral = searchSpiralFallback([cx, cy], zone.label, 0, 'middle', 9.5, obstacles, nodePad, 32);
      if (!hasCandidate || isBetterScore(spiral.score, bestScore)) {
        bestPos = spiral.pos;
        bestAngle = 0;
        bestBox = spiral.box;
      }
    }

    zone.labelPos = bestPos;
    zone.labelAngle = bestAngle;
    zone.labelAnchor = 'middle';
    obstacles.push(bestBox);
    labelBoxes.push({ kind: 'zone', id: zone.id, box: bestBox });
  }

  return { labelBoxes };
}
