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

export interface LabelPlacerResult {
  labelBoxes: PlacedLabelBox[];
}

function displayNodeLabel(label: string): string {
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

/**
 * Resolve collision-free positions for seed hub, edge rel=, station URI, and L0 zone labels
 * against station hex obstacles and previously placed labels using 4-axis SAT OBB checks.
 */
export function resolveNonOverlappingLabels(
  nodes: LabelPlacerNode[],
  edges: LabelPlacerEdge[],
  zones: LabelPlacerZone[]
): LabelPlacerResult {
  const obstacles: OrientedBox[] = [];
  const labelBoxes: PlacedLabelBox[] = [];

  // Seed fixed hex station obstacles
  for (const n of nodes) {
    const r = n.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
    obstacles.push({ cx: n.x, cy: n.y, halfW: r + 6, halfH: r + 6, angleDeg: 0 });
  }

  // Pass 1 — Seed hub URI label
  const hub = nodes.find(n => n.isSeed);
  if (hub) {
    const hubText = displayNodeLabel(hub.label);
    const dirs: CompassDir[] = ['S', 'N', 'SW', 'SE', 'NW', 'NE', 'W', 'E'];
    const radii = [
      HEX_GRID_TOKENS.hub_outer_r + 16,
      HEX_GRID_TOKENS.hub_outer_r + 34,
      HEX_GRID_TOKENS.hub_outer_r + 52
    ];
    let bestOffset = hub.labelOffset;
    let bestAnchor = hub.labelAnchor;
    let bestBox = measureLabelObb(hubText, hub.x + bestOffset[0], hub.y + bestOffset[1], bestAnchor, 11, 0);
    let bestHits = Number.POSITIVE_INFINITY;

    outerHub: for (const rad of radii) {
      for (const dir of dirs) {
        const cand = compassOffset(dir, rad);
        const box = measureLabelObb(hubText, hub.x + cand.offset[0], hub.y + cand.offset[1], cand.anchor, 11, 0);
        const hits = countCollisions(box, obstacles, 3);
        if (hits < bestHits) {
          bestHits = hits;
          bestOffset = cand.offset;
          bestAnchor = cand.anchor;
          bestBox = box;
          if (hits === 0) break outerHub;
        }
      }
    }

    hub.labelOffset = bestOffset;
    hub.labelAnchor = bestAnchor;
    obstacles.push(bestBox);
    labelBoxes.push({ kind: 'node', id: hub.id, box: bestBox });
  }

  // Pass 2 — Edge rel= labels
  for (const edge of edges) {
    const mainSpan = edge.spans[0];
    if (!mainSpan) continue;
    const dx = mainSpan[1][0] - mainSpan[0][0];
    const dy = mainSpan[1][1] - mainSpan[0][1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const angle = uprightAngle(dx, dy);

    const tSlots = [0.5, 0.38, 0.62, 0.3, 0.7, 0.22, 0.78];
    const s = edge.perpSign >= 0 ? 1 : -1;
    const perpDists = [13 * s, -13 * s, 22 * s, -22 * s, 32 * s, -32 * s, 42 * s, -42 * s, 54 * s, -54 * s];

    let bestPos: Point = edge.labelPos;
    let bestBox = measureLabelObb(edge.labelText, bestPos[0], bestPos[1], 'middle', 10, angle);
    let bestHits = Number.POSITIVE_INFINITY;

    outerEdge: for (const pDist of perpDists) {
      for (const t of tSlots) {
        const px = mainSpan[0][0] + t * dx + nx * pDist;
        const py = mainSpan[0][1] + t * dy + ny * pDist;
        const box = measureLabelObb(edge.labelText, px, py, 'middle', 10, angle);
        const hits = countCollisions(box, obstacles, 2);
        if (hits < bestHits) {
          bestHits = hits;
          bestPos = [px, py];
          bestBox = box;
          if (hits === 0) break outerEdge;
        }
      }
    }

    edge.labelPos = bestPos;
    edge.labelAngle = angle;
    obstacles.push(bestBox);
    labelBoxes.push({ kind: 'edge', id: edge.id, box: bestBox });
  }

  // Pass 3 — Station URI labels
  for (const node of nodes) {
    if (node.isSeed) continue;
    const text = displayNodeLabel(node.label);
    const allDirs: CompassDir[] = ['N', 'S', 'E', 'W', 'NE', 'SE', 'NW', 'SW'];
    const orderedDirs: CompassDir[] = [
      node.preferredDir,
      ...allDirs.filter(d => d !== node.preferredDir)
    ];
    const radii = [
      HEX_GRID_TOKENS.node_r + 13,
      HEX_GRID_TOKENS.node_r + 28,
      HEX_GRID_TOKENS.node_r + 44,
      HEX_GRID_TOKENS.node_r + 60,
      HEX_GRID_TOKENS.node_r + 76
    ];

    let bestOffset = node.labelOffset;
    let bestAnchor = node.labelAnchor;
    let bestBox = measureLabelObb(text, node.x + bestOffset[0], node.y + bestOffset[1], bestAnchor, 11, 0);
    let bestHits = Number.POSITIVE_INFINITY;

    outerNode: for (const rad of radii) {
      for (const dir of orderedDirs) {
        const cand = compassOffset(dir, rad);
        const box = measureLabelObb(text, node.x + cand.offset[0], node.y + cand.offset[1], cand.anchor, 11, 0);
        const hits = countCollisions(box, obstacles, 3);
        if (hits < bestHits) {
          bestHits = hits;
          bestOffset = cand.offset;
          bestAnchor = cand.anchor;
          bestBox = box;
          if (hits === 0) break outerNode;
        }
      }
    }

    node.labelOffset = bestOffset;
    node.labelAnchor = bestAnchor;
    obstacles.push(bestBox);
    labelBoxes.push({ kind: 'node', id: node.id, box: bestBox });
  }

  // Pass 4 — L0 Pattern Zone headers placed outside hull along outward unit normal
  const normalOrder: HexNormalDir[] = ['NE', 'NW', 'E', 'W', 'SE', 'SW'];
  for (const zone of zones) {
    if (zone.points.length === 0) continue;
    const cx = zone.points.reduce((acc, p) => acc + p[0], 0) / zone.points.length;
    const cy = zone.points.reduce((acc, p) => acc + p[1], 0) / zone.points.length;

    const prefNormal: HexNormalDir =
      zone.preferredDir === 'N' ? 'NE' : zone.preferredDir === 'S' ? 'SE' : zone.preferredDir;
    const candidateNormals: HexNormalDir[] = [
      prefNormal,
      ...normalOrder.filter(n => n !== prefNormal)
    ];

    const normalOffsets = [14, 24, 34, 46, 58, 72];
    const tangentShifts = [0, 26, -26, 52, -52, 80, -80];

    let bestPos: Point = zone.labelPos;
    let bestAngle = zone.labelAngle;
    let bestBox = measureLabelObb(zone.label, bestPos[0], bestPos[1], 'middle', 9.5, bestAngle);
    let bestHits = Number.POSITIVE_INFINITY;

    outerZone: for (const normOff of normalOffsets) {
      for (const nDir of candidateNormals) {
        const edge = zone.edgeMap[nDir];
        if (!edge) continue;
        const [p0, p1] = edge;
        const mx = 0.5 * (p0[0] + p1[0]);
        const my = 0.5 * (p0[1] + p1[1]);
        const edx = p1[0] - p0[0];
        const edy = p1[1] - p0[1];
        const elen = Math.hypot(edx, edy) || 1;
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
          const hits = countCollisions(box, obstacles, 3);
          if (hits < bestHits) {
            bestHits = hits;
            bestPos = [px, py];
            bestAngle = angle;
            bestBox = box;
            if (hits === 0) break outerZone;
          }
        }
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
