import { DiscoveredLink } from '../../../core/wrx/types';
import { DiagnosticReport } from '../../../core/triage/diagnostics';
import { RelationProvenance } from '../../../core/state/store';
import { HEX_GRID_TOKENS, LINK_FAMILIES, LinkFamilyKey, EdgeStyleKey, resolveLinkFamily } from './tokens';
import { StationType, inferStationType } from './icons';
import {
  Point,
  CompassDir,
  HexNormalDir,
  hexToPx,
  stepCompass,
  slotOffsets,
  offsetPolyline,
  trimPolylineToHexes,
  buildFilletedPath,
  computeHexHullZone
} from './lattice';

export type StationStyle = 'hub' | 'normal' | 'missing' | 'deprecated';

export interface HexStationNode {
  id: string;
  label: string;
  fullUri: string;
  col: number;
  row: number;
  x: number;
  y: number;
  stationType: StationType;
  style: StationStyle;
  familyKey: LinkFamilyKey | 'hub';
  isSeed?: boolean;
  isGhost?: boolean;
  rel?: string;
  badge?: string;
  source?: string;
  provenance?: string;
  labelOffset: Point;
  labelAnchor: 'start' | 'middle' | 'end';
}

export interface HexTransitEdge {
  id: string;
  source: string;
  target: string;
  rel: string;
  familyKey: LinkFamilyKey;
  style: EdgeStyleKey;
  dashed: boolean;
  laneOffset: number;
  pathD: string;
  spans: Array<[Point, Point]>;
  dockPoint: Point;
  labelText: string;
  labelPos: Point;
  labelAngle: number;
  linkType?: string;
  profile?: string;
  sourceKind?: string;
}

export interface HexZone {
  id: string;
  familyKey: LinkFamilyKey;
  label: string;
  points: Point[];
  shade: 0 | 1 | 2;
  labelPos: Point;
  labelAngle: number;
  labelAnchor: 'start' | 'middle' | 'end';
}

export interface HexFamilySummary {
  familyKey: LinkFamilyKey;
  label: string;
  count: number;
  missingCount: number;
}

export interface HexTopologyOptions {
  showMissingLinks?: boolean;
  showNonRtLinks?: boolean;
  report?: DiagnosticReport;
  activePatternId?: string;
  activeFamilyFilter?: string | null;
  provenanceHistory?: RelationProvenance[];
}

export interface HexTopologyLayout {
  seedUri: string;
  nodes: HexStationNode[];
  edges: HexTransitEdge[];
  zones: HexZone[];
  activeFamilies: HexFamilySummary[];
  nonRtCount: number;
  bounds: { minX: number; minY: number; width: number; height: number };
}

interface PendingItem {
  id: string;
  sourceId: string;
  targetId: string;
  rel: string;
  familyKey: LinkFamilyKey;
  style: EdgeStyleKey;
  isGhost: boolean;
  linkType?: string;
  profile?: string;
  sourceKind?: string;
}

const SECTOR_CONFIGS: Record<number, CompassDir[]> = {
  1: ['E'],
  2: ['E', 'W'],
  3: ['NE', 'SE', 'W'],
  4: ['NE', 'SE', 'SW', 'NW'],
  5: ['NE', 'E', 'SE', 'SW', 'NW'],
  6: ['NE', 'E', 'SE', 'SW', 'W', 'NW']
};
const EXTRA_SECTORS: CompassDir[] = ['N', 'S', 'NE', 'SE', 'SW', 'NW'];

/** Extract a concise display label from a URI path or hostname. */
export function formatUriLabel(uri: string): string {
  try {
    const u = new URL(uri);
    const parts = u.pathname.split('/').filter(Boolean);
    return parts.pop() || u.hostname;
  } catch {
    return uri.length > 18 ? uri.slice(-18) : uri;
  }
}

function uprightAngle(dx: number, dy: number): number {
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg <= -90) deg += 180;
  if (deg > 90) deg -= 180;
  return deg;
}

function compassLabelOffset(dir: CompassDir, radius: number): { offset: Point; anchor: 'start' | 'middle' | 'end' } {
  const pad = radius + 11;
  switch (dir) {
    case 'E':
      return { offset: [pad, 4], anchor: 'start' };
    case 'W':
      return { offset: [-pad, 4], anchor: 'end' };
    case 'NE':
      return { offset: [pad * 0.72, -pad * 0.72], anchor: 'start' };
    case 'SE':
      return { offset: [pad * 0.72, pad * 0.85], anchor: 'start' };
    case 'NW':
      return { offset: [-pad * 0.72, -pad * 0.72], anchor: 'end' };
    case 'SW':
      return { offset: [-pad * 0.72, pad * 0.85], anchor: 'end' };
    case 'N':
      return { offset: [0, -pad - 2], anchor: 'middle' };
    case 'S':
      return { offset: [0, pad + 6], anchor: 'middle' };
  }
}

function perpCompassStep(dir: CompassDir): CompassDir {
  switch (dir) {
    case 'E':
    case 'W':
      return 'S';
    case 'NE':
    case 'SW':
      return 'SE';
    case 'SE':
    case 'NW':
      return 'NE';
    case 'N':
    case 'S':
      return 'E';
  }
}

/** Build a hex-lattice transit layout with family sectors, parallel edge lanes, and L0 hull zones. */
export function buildHexTopologyLayout(
  seedUri: string,
  links: DiscoveredLink[],
  options: HexTopologyOptions = {}
): HexTopologyLayout {
  const gridR = HEX_GRID_TOKENS.r;
  const rootId = seedUri || 'https://example.org/resource';
  const showMissing = options.showMissingLinks !== false;
  const showNonRt = !!options.showNonRtLinks;

  // 1. Partition RT vs Non-RT links
  let nonRtCount = 0;
  const visibleLinks: DiscoveredLink[] = [];
  for (const l of links) {
    const { isRt } = resolveLinkFamily(l.rel);
    if (!isRt) {
      nonRtCount++;
      if (!showNonRt) continue;
    }
    visibleLinks.push(l);
  }

  // 2. Collect projected missing gaps
  const missingRels: string[] = [];
  if (showMissing && options.report) {
    const activePattern =
      options.activePatternId && options.activePatternId !== 'ALL'
        ? options.report.patterns.find(p => p.patternId === options.activePatternId)
        : null;

    const candidateRels = activePattern
      ? [...activePattern.missingRequired, ...activePattern.missingRecommended]
      : options.report.gaps.map(g => g.rel);

    for (const rel of candidateRels) {
      if (
        !missingRels.includes(rel) &&
        !visibleLinks.some(l => l.rel.toLowerCase() === rel.toLowerCase())
      ) {
        missingRels.push(rel);
      }
    }
  }

  // 3. Build pending edge items (resolving anchors for multi-hop)
  const knownTargets = new Set(visibleLinks.map(l => l.target));
  const pending: PendingItem[] = [];

  visibleLinks.forEach((l, idx) => {
    const { familyKey } = resolveLinkFamily(l.rel);
    const isTransport =
      familyKey === 'transport' || l.source === 'sitemap-xml';
    const anchorMatch = l.anchor && l.anchor !== rootId && knownTargets.has(l.anchor) ? l.anchor : rootId;
    if (anchorMatch === l.target) return; // skip self-loops
    pending.push({
      id: `edge-${idx}-${l.rel}`,
      sourceId: anchorMatch,
      targetId: l.target,
      rel: l.rel,
      familyKey,
      style: familyKey === 'deprecated' ? 'deprecated' : isTransport ? 'transport' : 'declared',
      isGhost: false,
      linkType: l.type,
      profile: l.profile,
      sourceKind: l.source
    });
  });

  missingRels.forEach((rel, idx) => {
    const { familyKey } = resolveLinkFamily(rel);
    const ghostId = `ghost-${rel}`;
    pending.push({
      id: `ghost-edge-${idx}-${rel}`,
      sourceId: rootId,
      targetId: ghostId,
      rel,
      familyKey,
      style: 'inferred',
      isGhost: true
    });
  });

  // 4. Create root Interchange Hub at (0,0)
  const nodes: HexStationNode[] = [];
  const nodeMap = new Map<string, HexStationNode>();
  const occupied = new Set<string>(['0,0']);

  const rootNode: HexStationNode = {
    id: rootId,
    label: formatUriLabel(rootId),
    fullUri: rootId,
    col: 0,
    row: 0,
    x: 0,
    y: 0,
    stationType: inferStationType('', rootId, true),
    style: 'hub',
    familyKey: 'hub',
    isSeed: true,
    labelOffset: [0, HEX_GRID_TOKENS.hub_outer_r + 15],
    labelAnchor: 'middle'
  };
  nodes.push(rootNode);
  nodeMap.set(rootId, rootNode);

  // 5. Group top-level (direct from seed) items by familyKey
  const directItems = pending.filter(p => p.sourceId === rootId);
  const hopItems = pending.filter(p => p.sourceId !== rootId);

  const familyBuckets = new Map<LinkFamilyKey, PendingItem[]>();

  function addToBucket(item: PendingItem, famKey: LinkFamilyKey) {
    const arr = familyBuckets.get(famKey) || [];
    arr.push(item);
    familyBuckets.set(famKey, arr);
  }

  for (const item of directItems) {
    addToBucket(item, item.familyKey);
  }

  // Ensure every non-self-loop pending item is reachable from rootId;
  // promote unreachable anchor heads to rootId so isolated chains/cycles render cleanly.
  function computeReachableFromRoot(): Set<string> {
    const adj = new Map<string, string[]>();
    for (const item of pending) {
      const list = adj.get(item.sourceId) || [];
      list.push(item.targetId);
      adj.set(item.sourceId, list);
    }
    const visited = new Set<string>([rootId]);
    const queue: string[] = [rootId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const nxt of adj.get(curr) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    return visited;
  }

  let reachable = computeReachableFromRoot();
  while (true) {
    const idx = hopItems.findIndex(it => !reachable.has(it.sourceId));
    if (idx === -1) break;
    const [promoted] = hopItems.splice(idx, 1);
    promoted.sourceId = rootId;
    directItems.push(promoted);
    addToBucket(promoted, promoted.familyKey);
    reachable = computeReachableFromRoot();
  }

  // Only populated families get sectors & zones
  const populatedKeys = Array.from(familyBuckets.keys());
  const sectorList: CompassDir[] =
    populatedKeys.length <= 6
      ? SECTOR_CONFIGS[populatedKeys.length] || []
      : [...SECTOR_CONFIGS[6], ...EXTRA_SECTORS.slice(0, populatedKeys.length - 6)];

  const familySector = new Map<LinkFamilyKey, CompassDir>();
  populatedKeys.forEach((fk, i) => {
    familySector.set(fk, sectorList[i] || 'E');
  });

  const zoneMembers = new Map<LinkFamilyKey, Point[]>();

  function reserveCell(startCol: number, startRow: number, dir: CompassDir, preferredRadius: number): [number, number] {
    const perp = perpCompassStep(dir);
    for (let ring = 0; ring < 12; ring++) {
      const dist = preferredRadius + Math.floor(ring / 3) * 2;
      const lateralOffsets = [0, 1, -1, 2, -2, 3, -3];
      for (const lat of lateralOffsets) {
        let [c, r] = stepCompass(startCol, startRow, dir, dist);
        if (lat !== 0) {
          [c, r] = stepCompass(c, r, perp, lat * 2);
        }
        const key = `${Math.round(c * 10)},${Math.round(r * 10)}`;
        if (!occupied.has(key)) {
          occupied.add(key);
          return [c, r];
        }
      }
    }
    const [fc, fr] = stepCompass(startCol, startRow, dir, preferredRadius + 6);
    occupied.add(`${Math.round(fc * 10)},${Math.round(fr * 10)}`);
    return [fc, fr];
  }

  // 6. Place direct target nodes per populated family
  populatedKeys.forEach((fk, famIdx) => {
    const items = familyBuckets.get(fk) || [];
    const dir = familySector.get(fk) || 'E';
    const baseDist = famIdx >= 6 ? 5 : 3;
    const pts: Point[] = [];

    const uniqueTargets: PendingItem[] = [];
    const seenTgt = new Set<string>();
    for (const it of items) {
      if (!seenTgt.has(it.targetId)) {
        seenTgt.add(it.targetId);
        uniqueTargets.push(it);
      }
    }

    uniqueTargets.forEach((it, idx) => {
      if (nodeMap.has(it.targetId)) {
        const existing = nodeMap.get(it.targetId)!;
        pts.push([existing.x, existing.y]);
        return;
      }
      const stepDist = baseDist + Math.floor(idx / 3) * 2;
      const [col, row] = reserveCell(0, 0, dir, stepDist);
      const [x, y] = hexToPx(col, row, gridR);
      const { offset, anchor } = compassLabelOffset(dir, HEX_GRID_TOKENS.node_r);
      const prov = options.provenanceHistory?.find(p => p.targetUri === it.targetId || p.rel.toLowerCase() === it.rel.toLowerCase());

      const node: HexStationNode = {
        id: it.targetId,
        label: it.isGhost ? `Missing: rel="${it.rel}"` : formatUriLabel(it.targetId),
        fullUri: it.isGhost ? `Missing relation rel="${it.rel}"` : it.targetId,
        col,
        row,
        x,
        y,
        stationType: inferStationType(it.rel, it.targetId, false),
        style: it.isGhost ? 'missing' : it.style === 'deprecated' ? 'deprecated' : 'normal',
        familyKey: fk,
        isGhost: it.isGhost,
        rel: it.rel,
        badge: it.isGhost ? '?' : undefined,
        source: it.sourceKind,
        provenance: prov?.source,
        labelOffset: offset,
        labelAnchor: anchor
      };
      nodes.push(node);
      nodeMap.set(node.id, node);
      pts.push([x, y]);
    });

    zoneMembers.set(fk, pts);
  });

  // 7. Place multi-hop anchor nodes outward along parent sector (cycle-safe, maxDepth=3)
  const depthMap = new Map<string, number>([[rootId, 0]]);
  nodes.forEach(n => {
    if (!n.isSeed) depthMap.set(n.id, 1);
  });

  let progress = true;
  let pass = 0;
  const placedHopIds = new Set<string>();
  while (progress && pass < 3) {
    progress = false;
    pass++;
    for (const it of hopItems) {
      if (placedHopIds.has(it.id)) continue;
      const parent = nodeMap.get(it.sourceId);
      if (!parent) continue;
      const parentDepth = depthMap.get(parent.id) ?? 1;
      if (parentDepth >= 3) continue;

      placedHopIds.add(it.id);
      progress = true;

      if (!nodeMap.has(it.targetId)) {
        const parentFamily = parent.familyKey === 'hub' ? it.familyKey : parent.familyKey;
        const dir = familySector.get(parentFamily) || familySector.get(it.familyKey) || 'E';
        const [col, row] = reserveCell(parent.col, parent.row, dir, 3);
        const [x, y] = hexToPx(col, row, gridR);
        const { offset, anchor } = compassLabelOffset(dir, HEX_GRID_TOKENS.node_r);

        const hopNode: HexStationNode = {
          id: it.targetId,
          label: formatUriLabel(it.targetId),
          fullUri: it.targetId,
          col,
          row,
          x,
          y,
          stationType: inferStationType(it.rel, it.targetId, false),
          style: it.style === 'deprecated' ? 'deprecated' : 'normal',
          familyKey: parentFamily,
          rel: it.rel,
          source: it.sourceKind,
          labelOffset: offset,
          labelAnchor: anchor
        };
        nodes.push(hopNode);
        nodeMap.set(hopNode.id, hopNode);
        depthMap.set(hopNode.id, parentDepth + 1);

        const bucketPts = zoneMembers.get(parentFamily) || [];
        bucketPts.push([x, y]);
        zoneMembers.set(parentFamily, bucketPts);
      }
    }
  }

  // 8. Route edges & bundle parallel corridors (canonical undirected pairing prevents bidirectional overlap)
  const pairGroups = new Map<string, PendingItem[]>();
  for (const it of pending) {
    if (!nodeMap.has(it.sourceId) || !nodeMap.has(it.targetId)) continue;
    const [a, b] = [it.sourceId, it.targetId].sort();
    const key = `${a}<->${b}`;
    const arr = pairGroups.get(key) || [];
    arr.push(it);
    pairGroups.set(key, arr);
  }

  const edges: HexTransitEdge[] = [];
  pairGroups.forEach(group => {
    const slots = slotOffsets(group.length);
    group.forEach((it, idx) => {
      const src = nodeMap.get(it.sourceId)!;
      const tgt = nodeMap.get(it.targetId)!;
      const laneMult = slots[idx] ?? 0;
      const orientedMult = it.sourceId <= it.targetId ? laneMult : -laneMult;
      const laneOffset = orientedMult * HEX_GRID_TOKENS.lane_step;
      const srcR = src.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
      const tgtR = tgt.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;

      const rawPts: Point[] = [[src.x, src.y], [tgt.x, tgt.y]];
      const shifted = offsetPolyline(rawPts, laneOffset);
      const trimmed = trimPolylineToHexes(shifted, [src.x, src.y], srcR, [tgt.x, tgt.y], tgtR);
      const { d, spans } = buildFilletedPath(trimmed, HEX_GRID_TOKENS.fillet_r);

      const mainSpan = spans[0] || [trimmed[0], trimmed[trimmed.length - 1]];
      const tPos = group.length === 1 ? 0.52 : 0.38 + (idx / Math.max(group.length - 1, 1)) * 0.28;
      const lx = mainSpan[0][0] + tPos * (mainSpan[1][0] - mainSpan[0][0]);
      const ly = mainSpan[0][1] + tPos * (mainSpan[1][1] - mainSpan[0][1]);
      const sdx = mainSpan[1][0] - mainSpan[0][0];
      const sdy = mainSpan[1][1] - mainSpan[0][1];
      const slen = Math.hypot(sdx, sdy) || 1;
      const nx = -sdy / slen;
      const ny = sdx / slen;
      const perpSign = laneOffset !== 0 ? Math.sign(laneOffset) : (idx % 2 === 0 ? -1 : 1);

      const relDisplay = it.rel.startsWith('http') ? formatUriLabel(it.rel) : it.rel;
      edges.push({
        id: it.id,
        source: it.sourceId,
        target: it.targetId,
        rel: it.rel,
        familyKey: it.familyKey,
        style: it.style,
        dashed: it.style === 'inferred' || it.style === 'deprecated',
        laneOffset,
        pathD: d,
        spans,
        dockPoint: trimmed[trimmed.length - 1],
        labelText: `rel=${relDisplay}`,
        labelPos: [lx + nx * 10 * perpSign, ly + ny * 10 * perpSign],
        labelAngle: uprightAngle(sdx, sdy),
        linkType: it.linkType,
        profile: it.profile,
        sourceKind: it.sourceKind
      });
    });
  });

  // 9. Compute L0 Monochrome Honeycomb Zones for populated families
  const zones: HexZone[] = [];
  zoneMembers.forEach((pts, fk) => {
    if (pts.length === 0) return;
    const { points, edgeMap } = computeHexHullZone(pts, gridR, 0.85);
    const dir = familySector.get(fk) || 'E';
    const preferredEdge: HexNormalDir = dir === 'N' ? 'NE' : dir === 'S' ? 'SE' : dir;
    const edge = edgeMap[preferredEdge] || edgeMap.NE || edgeMap.NW || [points[0], points[1]];
    const ex = 0.5 * (edge[0][0] + edge[1][0]);
    const ey = 0.5 * (edge[0][1] + edge[1][1]);
    const edx = edge[1][0] - edge[0][0];
    const edy = edge[1][1] - edge[0][1];

    zones.push({
      id: `zone-${fk}`,
      familyKey: fk,
      label: LINK_FAMILIES[fk].shortLabel,
      points,
      shade: 0,
      labelPos: [ex, ey - 6],
      labelAngle: uprightAngle(edx, edy),
      labelAnchor: 'middle'
    });
  });

  // 10. Summarize active families across all routed edges
  const summaryKeys: LinkFamilyKey[] = [...populatedKeys];
  for (const e of edges) {
    if (!summaryKeys.includes(e.familyKey)) {
      summaryKeys.push(e.familyKey);
    }
  }
  const activeFamilies: HexFamilySummary[] = summaryKeys.map(fk => {
    const famEdges = edges.filter(e => e.familyKey === fk);
    const missingCount = famEdges.filter(e => e.style === 'inferred').length;
    return {
      familyKey: fk,
      label: LINK_FAMILIES[fk].label,
      count: famEdges.length - missingCount,
      missingCount
    };
  });

  // 11. Compute label-aware bounding box
  let minX = -80;
  let minY = -80;
  let maxX = 80;
  let maxY = 80;

  for (const n of nodes) {
    minX = Math.min(minX, n.x - 90);
    maxX = Math.max(maxX, n.x + 90);
    minY = Math.min(minY, n.y - 55);
    maxY = Math.max(maxY, n.y + 60);
  }
  for (const z of zones) {
    for (const [zx, zy] of z.points) {
      minX = Math.min(minX, zx - 28);
      maxX = Math.max(maxX, zx + 28);
      minY = Math.min(minY, zy - 28);
      maxY = Math.max(maxY, zy + 28);
    }
  }

  return {
    seedUri: rootId,
    nodes,
    edges,
    zones,
    activeFamilies,
    nonRtCount,
    bounds: {
      minX: Math.round(minX),
      minY: Math.round(minY),
      width: Math.round(maxX - minX),
      height: Math.round(maxY - minY)
    }
  };
}
