import { DiscoveredLink } from '../../../core/wrx/types';
import { DiagnosticReport } from '../../../core/triage/diagnostics';
import { RelationProvenance } from '../../../core/state/store';
import {
  HEX_GRID_TOKENS,
  LINK_FAMILIES,
  LinkFamilyKey,
  EdgeStyleKey,
  PatternGroupKey,
  PATTERN_GROUP_ORDER,
  PATTERN_GROUPS,
  resolveLinkFamily,
  resolvePrimaryPatternGroup
} from './tokens';
import { StationType, inferStationType } from './icons';
import {
  Point,
  CompassDir,
  HexNormalDir,
  obbCorners,
  hexToPx,
  stepCompass,
  slotOffsets,
  offsetPolyline,
  trimPolylineToHexes,
  buildFilletedPath,
  computeHexHullZone
} from './lattice';
import { PlacedLabelBox, resolveNonOverlappingLabels } from './label-placer';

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
  patternKey: PatternGroupKey | 'hub';
  preferredDir: CompassDir;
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
  patternKey: PatternGroupKey;
  style: EdgeStyleKey;
  dashed: boolean;
  laneOffset: number;
  perpSign: number;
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
  patternKey: PatternGroupKey;
  label: string;
  points: Point[];
  shade: 0 | 1 | 2;
  preferredDir: CompassDir;
  edgeMap: Partial<Record<HexNormalDir, [Point, Point]>>;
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

export interface HexPatternSummary {
  patternKey: PatternGroupKey;
  rtCode: string;
  label: string;
  accentFamily: LinkFamilyKey;
  count: number;
  missingCount: number;
}

export interface HexTopologyOptions {
  showMissingLinks?: boolean;
  showNonRtLinks?: boolean;
  report?: DiagnosticReport;
  deducedPatternId?: string;
  /** Ignored for layout stability; highlighting is handled in renderer/panel. */
  activePatternId?: string;
  activeFamilyFilter?: string | null;
  provenanceHistory?: RelationProvenance[];
}

export interface HexTopologyLayout {
  seedUri: string;
  nodes: HexStationNode[];
  edges: HexTransitEdge[];
  zones: HexZone[];
  activePatterns: HexPatternSummary[];
  activeFamilies: HexFamilySummary[];
  labelBoxes: PlacedLabelBox[];
  nonRtCount: number;
  bounds: { minX: number; minY: number; width: number; height: number };
}

interface PendingItem {
  id: string;
  sourceId: string;
  targetId: string;
  rel: string;
  familyKey: LinkFamilyKey;
  patternKey: PatternGroupKey;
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
const OVERFLOW_SECTORS: CompassDir[] = ['N', 'S', 'NE', 'SE', 'SW', 'NW'];

const DIR_BEARING_DEG: Record<CompassDir, number> = {
  E: 0,
  SE: 60,
  S: 90,
  SW: 120,
  W: 180,
  NW: -120,
  N: -90,
  NE: -60
};

/** Format a URI into a concise display label using its final path segment or hostname. */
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
  const pad = radius + 13;
  switch (dir) {
    case 'E':
      return { offset: [pad, 4], anchor: 'start' };
    case 'W':
      return { offset: [-pad, 4], anchor: 'end' };
    case 'NE':
      return { offset: [pad * 0.78, -pad * 0.68], anchor: 'start' };
    case 'SE':
      return { offset: [pad * 0.78, pad * 0.88], anchor: 'start' };
    case 'NW':
      return { offset: [-pad * 0.78, -pad * 0.68], anchor: 'end' };
    case 'SW':
      return { offset: [-pad * 0.78, pad * 0.88], anchor: 'end' };
    case 'N':
      return { offset: [0, -pad - 2], anchor: 'middle' };
    case 'S':
      return { offset: [0, pad + 9], anchor: 'middle' };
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

function isPatternKey(id?: string): id is PatternGroupKey {
  return !!id && id !== 'OTHER' && id in PATTERN_GROUPS;
}

function resolveRelevantPatterns(
  visibleLinks: DiscoveredLink[],
  report?: DiagnosticReport,
  deducedPatternId?: string
): Set<PatternGroupKey> {
  const relevant = new Set<PatternGroupKey>();
  let hasRtLinks = false;

  for (const l of visibleLinks) {
    const { isRt } = resolveLinkFamily(l.rel);
    if (!isRt) continue;
    hasRtLinks = true;
    const pg = resolvePrimaryPatternGroup(l.rel);
    if (pg !== 'OTHER') relevant.add(pg);
  }

  if (report) {
    for (const pat of report.patterns) {
      if ((pat.status === 'SATISFIED' || pat.status === 'PARTIAL') && isPatternKey(pat.patternId)) {
        relevant.add(pat.patternId);
      }
    }
  }

  if (isPatternKey(deducedPatternId)) {
    relevant.add(deducedPatternId);
  }

  if (!hasRtLinks && relevant.size === 0) {
    relevant.add('PT-01');
    relevant.add('PT-04');
  }

  return relevant;
}

/** Build a stable RT-Pattern hex-lattice transit layout with collision-free labels and L0 hull zones. */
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

  // 2. Resolve relevant RT-Patterns purely from URI links & deduced pattern (ignoring activePatternId)
  const relevantPatterns = resolveRelevantPatterns(visibleLinks, options.report, options.deducedPatternId);

  // Collect missing relations for relevant patterns, assigned to canonical primary pattern homes
  const missingEntries: Array<{ rel: string; patternKey: PatternGroupKey }> = [];
  const seenMissing = new Set<string>();
  if (showMissing && options.report) {
    for (const patKey of PATTERN_GROUP_ORDER) {
      if (patKey === 'OTHER' || !relevantPatterns.has(patKey)) continue;
      const patReport = options.report.patterns.find(p => p.patternId === patKey);
      if (!patReport) continue;
      for (const rel of [...patReport.missingRequired, ...patReport.missingRecommended]) {
        const norm = rel.toLowerCase();
        if (seenMissing.has(norm)) continue;
        if (visibleLinks.some(l => l.rel.toLowerCase() === norm)) continue;
        seenMissing.add(norm);
        const owner = resolvePrimaryPatternGroup(rel);
        const targetPatternKey: PatternGroupKey =
          owner !== 'OTHER' && relevantPatterns.has(owner) ? owner : patKey;
        missingEntries.push({
          rel,
          patternKey: targetPatternKey
        });
      }
    }
  }

  // 3. Build pending edge items
  const knownTargets = new Set(visibleLinks.map(l => l.target));
  const pending: PendingItem[] = [];

  visibleLinks.forEach((l, idx) => {
    const { familyKey } = resolveLinkFamily(l.rel);
    const patternKey = resolvePrimaryPatternGroup(l.rel);
    const isTransport = familyKey === 'transport' || l.source === 'sitemap-xml';
    const anchorMatch = l.anchor && l.anchor !== rootId && knownTargets.has(l.anchor) ? l.anchor : rootId;
    if (anchorMatch === l.target) return;
    pending.push({
      id: `edge-${idx}-${l.rel}`,
      sourceId: anchorMatch,
      targetId: l.target,
      rel: l.rel,
      familyKey,
      patternKey,
      style: familyKey === 'deprecated' ? 'deprecated' : isTransport ? 'transport' : 'declared',
      isGhost: false,
      linkType: l.type,
      profile: l.profile,
      sourceKind: l.source
    });
  });

  missingEntries.forEach((entry, idx) => {
    const { familyKey } = resolveLinkFamily(entry.rel);
    pending.push({
      id: `ghost-edge-${idx}-${entry.rel}`,
      sourceId: rootId,
      targetId: `ghost-${entry.rel}`,
      rel: entry.rel,
      familyKey,
      patternKey: entry.patternKey,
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
    patternKey: 'hub',
    preferredDir: 'S',
    isSeed: true,
    labelOffset: [0, HEX_GRID_TOKENS.hub_outer_r + 16],
    labelAnchor: 'middle'
  };
  nodes.push(rootNode);
  nodeMap.set(rootId, rootNode);

  // 5. Group items by RT-Pattern subgroup & keep unreachable anchor chains promoted cleanly
  const patternBuckets = new Map<PatternGroupKey, PendingItem[]>();
  const addToBucket = (item: PendingItem, pk: PatternGroupKey) => {
    const arr = patternBuckets.get(pk) || [];
    arr.push(item);
    patternBuckets.set(pk, arr);
  };

  for (const item of pending) {
    if (item.sourceId === rootId) {
      addToBucket(item, item.patternKey);
    }
  }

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

  let promoted = true;
  while (promoted) {
    promoted = false;
    const reachable = computeReachableFromRoot();
    for (const item of pending) {
      if (!reachable.has(item.sourceId)) {
        item.sourceId = rootId;
        addToBucket(item, item.patternKey);
        promoted = true;
        break;
      }
    }
  }

  const hopItems = pending.filter(p => p.sourceId !== rootId);

  // Deterministic canonical order PT-01..PT-09, OTHER
  const populatedPatterns = PATTERN_GROUP_ORDER.filter(pk => patternBuckets.has(pk));
  const sectorList: CompassDir[] =
    populatedPatterns.length <= 6
      ? SECTOR_CONFIGS[populatedPatterns.length] || []
      : [...SECTOR_CONFIGS[6], ...OVERFLOW_SECTORS.slice(0, populatedPatterns.length - 6)];

  const patternSector = new Map<PatternGroupKey, CompassDir>();
  populatedPatterns.forEach((pk, i) => {
    patternSector.set(pk, sectorList[i] || 'E');
  });

  const zoneMembers = new Map<PatternGroupKey, Point[]>();
  const dx = Math.sqrt(3) * gridR;
  const wedgeHalfDeg: number | undefined =
    populatedPatterns.length <= 1
      ? undefined
      : populatedPatterns.length === 2
        ? 65
        : populatedPatterns.length === 3
          ? 40
          : populatedPatterns.length === 4
            ? 28
            : populatedPatterns.length <= 6
              ? 19
              : 14;

  const interZoneMinDist = 2.4 * dx;
  const intraZoneMinDist = 1.45 * dx;

  function minSameSectorProjection(dir: CompassDir, ownerPatternKey: PatternGroupKey): number {
    const rayRad = (DIR_BEARING_DEG[dir] * Math.PI) / 180;
    const ux = Math.cos(rayRad);
    const uy = Math.sin(rayRad);
    let minProj = Number.NEGATIVE_INFINITY;
    for (const [k, pts] of zoneMembers.entries()) {
      if (k === ownerPatternKey || patternSector.get(k) !== dir) continue;
      for (const [zx, zy] of pts) {
        const needed = zx * ux + zy * uy + interZoneMinDist;
        if (needed > minProj) minProj = needed;
      }
    }
    return minProj;
  }

  function reserveCell(
    startCol: number,
    startRow: number,
    dir: CompassDir,
    preferredRadius: number,
    ownerPatternKey: PatternGroupKey,
    enforceWedgeHalfDeg?: number
  ): [number, number] {
    const perp = perpCompassStep(dir);
    const rayBearing = DIR_BEARING_DEG[dir];
    const rayRad = (rayBearing * Math.PI) / 180;
    const ux = Math.cos(rayRad);
    const uy = Math.sin(rayRad);
    const minSameDirProj = minSameSectorProjection(dir, ownerPatternKey);

    const cellKey = (c: number, r: number): string =>
      `${Math.round(c * 10)},${Math.round(r * 10)}`;

    const isCellValid = (
      c: number,
      r: number,
      enforceWedge: boolean,
      checkIntra: boolean
    ): boolean => {
      if (occupied.has(cellKey(c, r))) return false;
      const [px, py] = hexToPx(c, r, gridR);
      if (px * ux + py * uy < minSameDirProj) return false;

      if (enforceWedge && enforceWedgeHalfDeg !== undefined) {
        const ptBearing = (Math.atan2(py, px) * 180) / Math.PI;
        const diff = ((ptBearing - rayBearing + 540) % 360) - 180;
        if (Math.abs(diff) > enforceWedgeHalfDeg) return false;
      }

      for (const [k, pts] of zoneMembers.entries()) {
        if (k === ownerPatternKey && !checkIntra) continue;
        const minDist = k === ownerPatternKey ? intraZoneMinDist : interZoneMinDist;
        for (const [zx, zy] of pts) {
          if (Math.hypot(px - zx, py - zy) < minDist) {
            return false;
          }
        }
      }
      return true;
    };

    const claim = (c: number, r: number): [number, number] => {
      occupied.add(cellKey(c, r));
      return [c, r];
    };

    const findAlongRay = (
      maxRing: number,
      enforceWedge: boolean,
      checkIntra: boolean
    ): [number, number] | null => {
      for (let ring = 0; ring <= maxRing; ring++) {
        const [fc, fr] = stepCompass(startCol, startRow, dir, preferredRadius + ring);
        if (isCellValid(fc, fr, enforceWedge, checkIntra)) {
          return claim(fc, fr);
        }
      }
      return null;
    };

    for (let ring = 0; ring <= 35; ring++) {
      const dist = preferredRadius + ring;
      const [baseC, baseR] = stepCompass(startCol, startRow, dir, dist);
      const maxLat = Math.min(10, Math.floor(dist * 0.4) + 2);
      const lateralSteps: number[] = [0];
      for (let s = 1; s <= maxLat; s++) {
        lateralSteps.push(s, -s);
      }
      for (const lat of lateralSteps) {
        const [c, r] = lat === 0 ? [baseC, baseR] : stepCompass(baseC, baseR, perp, lat);
        if (isCellValid(c, r, true, true)) {
          return claim(c, r);
        }
      }
    }

    // Fallback pass 1: relax intra-zone spacing while enforcing inter-zone clearance + wedge cone
    const pass1 = findAlongRay(55, true, false);
    if (pass1) return pass1;

    // Fallback pass 2: relax wedge cone while still strictly enforcing inter-zone clearance
    const pass2 = findAlongRay(65, false, false);
    if (pass2) return pass2;

    // Last resort: pick first unoccupied cell outward along dir
    for (let extra = 0; extra <= 80; extra++) {
      const [fc, fr] = stepCompass(startCol, startRow, dir, preferredRadius + extra);
      if (!occupied.has(cellKey(fc, fr))) {
        return claim(fc, fr);
      }
    }
    const [fc, fr] = stepCompass(startCol, startRow, dir, preferredRadius + 81);
    return claim(fc, fr);
  }

  // 6 & 7. Place direct target nodes and multi-hop anchor chains in two waves:
  // primary sectors (patIdx < 6) + their multi-hop chains first, then overflow sectors (patIdx >= 6) + theirs,
  // so inner-sector multi-hop chains never have to jump over outer overflow zones.
  const depthMap = new Map<string, number>([[rootId, 0]]);
  const placedHopIds = new Set<string>();

  function placeDirectPattern(pk: PatternGroupKey, patIdx: number): void {
    const items = patternBuckets.get(pk) || [];
    const dir = patternSector.get(pk) || 'E';
    const stepPx = dir === 'N' || dir === 'S' ? 3 * gridR : dx;
    const minProj = minSameSectorProjection(dir, pk);
    let baseDist = patIdx >= 6 ? (dir === 'N' || dir === 'S' ? 5 : 9) : 4;
    if (Number.isFinite(minProj)) {
      baseDist = Math.max(baseDist, Math.ceil(minProj / stepPx));
    }
    const pts: Point[] = [];
    zoneMembers.set(pk, pts);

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
        return;
      }
      const stepDist = baseDist + Math.floor(idx / 3) * 2;
      const [col, row] = reserveCell(0, 0, dir, stepDist, pk, wedgeHalfDeg);
      const [x, y] = hexToPx(col, row, gridR);
      const { offset, anchor } = compassLabelOffset(dir, HEX_GRID_TOKENS.node_r);
      const prov = options.provenanceHistory?.find(
        p => p.targetUri === it.targetId || p.rel.toLowerCase() === it.rel.toLowerCase()
      );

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
        familyKey: it.familyKey,
        patternKey: pk,
        preferredDir: dir,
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
      depthMap.set(node.id, 1);
      pts.push([x, y]);
    });
  }

  function placeMultiHopChains(): void {
    let progress = true;
    let pass = 0;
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
          const zoneKey = parent.patternKey === 'hub' ? it.patternKey : parent.patternKey;
          const dir = patternSector.get(zoneKey) || patternSector.get(it.patternKey) || 'E';
          const [col, row] = reserveCell(parent.col, parent.row, dir, 3, zoneKey, wedgeHalfDeg);
          const [x, y] = hexToPx(col, row, gridR);
          const { offset, anchor } = compassLabelOffset(dir, HEX_GRID_TOKENS.node_r);
          const prov = options.provenanceHistory?.find(
            p => p.targetUri === it.targetId || p.rel.toLowerCase() === it.rel.toLowerCase()
          );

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
            familyKey: it.familyKey,
            patternKey: zoneKey,
            preferredDir: dir,
            rel: it.rel,
            source: it.sourceKind,
            provenance: prov?.source,
            labelOffset: offset,
            labelAnchor: anchor
          };
          nodes.push(hopNode);
          nodeMap.set(hopNode.id, hopNode);
          depthMap.set(hopNode.id, parentDepth + 1);

          const bucketPts = zoneMembers.get(zoneKey) || [];
          bucketPts.push([x, y]);
          zoneMembers.set(zoneKey, bucketPts);
        }
      }
    }
  }

  populatedPatterns.slice(0, 6).forEach((pk, patIdx) => placeDirectPattern(pk, patIdx));
  placeMultiHopChains();
  populatedPatterns.slice(6).forEach((pk, offset) => placeDirectPattern(pk, 6 + offset));
  placeMultiHopChains();

  // 8. Route edges & bundle parallel corridors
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
        patternKey: it.patternKey,
        style: it.style,
        dashed: it.style === 'inferred' || it.style === 'deprecated',
        laneOffset,
        perpSign,
        pathD: d,
        spans,
        dockPoint: trimmed[trimmed.length - 1],
        labelText: `rel=${relDisplay}`,
        labelPos: [lx + nx * 13 * perpSign, ly + ny * 13 * perpSign],
        labelAngle: uprightAngle(sdx, sdy),
        linkType: it.linkType,
        profile: it.profile,
        sourceKind: it.sourceKind
      });
    });
  });

  // 9. Compute L0 Monochrome Honeycomb Zones for populated RT-Patterns
  const zones: HexZone[] = [];
  zoneMembers.forEach((pts, pk) => {
    if (pts.length === 0) return;
    const { points, edgeMap } = computeHexHullZone(pts, gridR, 0.85);
    const dir = patternSector.get(pk) || 'E';
    const preferredEdge: HexNormalDir = dir === 'N' ? 'NE' : dir === 'S' ? 'SE' : dir;
    const edge = edgeMap[preferredEdge] || edgeMap.NE || edgeMap.NW || [points[0], points[1]];
    const ex = 0.5 * (edge[0][0] + edge[1][0]);
    const ey = 0.5 * (edge[0][1] + edge[1][1]);
    const edx = edge[1][0] - edge[0][0];
    const edy = edge[1][1] - edge[0][1];
    const pDef = PATTERN_GROUPS[pk];

    zones.push({
      id: `zone-${pk}`,
      familyKey: pDef.accentFamily,
      patternKey: pk,
      label: pDef.shortLabel,
      points,
      shade: 0,
      preferredDir: dir,
      edgeMap,
      labelPos: [ex, ey - 14],
      labelAngle: uprightAngle(edx, edy),
      labelAnchor: 'middle'
    });
  });

  // 10. Resolve non-overlapping labels across nodes, edges, and zones
  const { labelBoxes } = resolveNonOverlappingLabels(nodes, edges, zones);

  // 11. Summarize active RT-Patterns (and retain family summaries)
  const summaryPatternKeys = PATTERN_GROUP_ORDER.filter(
    pk => populatedPatterns.includes(pk) || edges.some(e => e.patternKey === pk)
  );
  const activePatterns: HexPatternSummary[] = summaryPatternKeys.map(pk => {
    const patEdges = edges.filter(e => e.patternKey === pk);
    const missingCount = patEdges.filter(e => e.style === 'inferred').length;
    const def = PATTERN_GROUPS[pk];
    return {
      patternKey: pk,
      rtCode: def.rtCode,
      label: def.label,
      accentFamily: def.accentFamily,
      count: patEdges.length - missingCount,
      missingCount
    };
  });

  const famKeys: LinkFamilyKey[] = [];
  for (const e of edges) {
    if (!famKeys.includes(e.familyKey)) famKeys.push(e.familyKey);
  }
  const activeFamilies: HexFamilySummary[] = famKeys.map(fk => {
    const famEdges = edges.filter(e => e.familyKey === fk);
    const missingCount = famEdges.filter(e => e.style === 'inferred').length;
    return {
      familyKey: fk,
      label: LINK_FAMILIES[fk].label,
      count: famEdges.length - missingCount,
      missingCount
    };
  });

  // 12. Compute label-aware bounding box across nodes, zone vertices, and placed label OBBs
  let minX = -80;
  let minY = -80;
  let maxX = 80;
  let maxY = 80;

  for (const n of nodes) {
    const r = n.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
    minX = Math.min(minX, n.x - r - 24);
    maxX = Math.max(maxX, n.x + r + 24);
    minY = Math.min(minY, n.y - r - 24);
    maxY = Math.max(maxY, n.y + r + 24);
  }
  for (const z of zones) {
    for (const [zx, zy] of z.points) {
      minX = Math.min(minX, zx - 24);
      maxX = Math.max(maxX, zx + 24);
      minY = Math.min(minY, zy - 24);
      maxY = Math.max(maxY, zy + 24);
    }
  }
  for (const { box } of labelBoxes) {
    for (const [cx, cy] of obbCorners(box)) {
      minX = Math.min(minX, cx - 24);
      maxX = Math.max(maxX, cx + 24);
      minY = Math.min(minY, cy - 24);
      maxY = Math.max(maxY, cy + 24);
    }
  }

  return {
    seedUri: rootId,
    nodes,
    edges,
    zones,
    activePatterns,
    activeFamilies,
    labelBoxes,
    nonRtCount,
    bounds: {
      minX: Math.round(minX),
      minY: Math.round(minY),
      width: Math.round(maxX - minX),
      height: Math.round(maxY - minY)
    }
  };
}
