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
  hexRingPoint,
  pointyHexRingVertices,
  snapMetroBearing,
  routeTrunkBranchPath,
  routeHexBypassPath,
  slotOffsets,
  computeHexHullZone
} from './lattice';
import {
  canonicalizeStationUri,
  extractSeedStem,
  extractContextualLabel,
  elideSeedPrefix,
  disambiguateStationLabels,
  formatStationLabelLines
} from './uri-labels';
import {
  PlacedLabelBox,
  measureBundlePillSize,
  measureZoneHeaderSize,
  resolveNonOverlappingLabels
} from './label-placer';

export type StationStyle = 'hub' | 'normal' | 'missing' | 'deprecated';

export interface HexStationNode {
  id: string;
  canonicalKey: string;
  allTargetUris: string[];
  incomingRels: string[];
  hopDepth: 0 | 1 | 2 | 3;
  label: string;
  labelLines: string[];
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
  preferredAngleDeg: number;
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
  bundleId: string;
  linkType?: string;
  profile?: string;
  sourceKind?: string;
}

export interface HexEdgeBundleLabel {
  id: string;
  source: string;
  patternKey: PatternGroupKey;
  rel: string;
  count: number;
  style: EdgeStyleKey;
  isGhost: boolean;
  edgeIds: string[];
  labelText: string;
  trunkMid: Point;
  trunkDir: Point;
  labelPos: Point;
  pillWidth: number;
  pillHeight: number;
}

export interface HexZone {
  id: string;
  familyKey: LinkFamilyKey;
  patternKey: PatternGroupKey;
  rtCode: string;
  headerLabel: string;
  label: string;
  points: Point[];
  shade: 0 | 1 | 2;
  preferredDir: CompassDir;
  sectorMidDeg: number;
  edgeMap: Partial<Record<HexNormalDir, [Point, Point]>>;
  labelPos: Point;
  labelAngle: number;
  labelAnchor: 'start' | 'middle' | 'end';
  headerWidth: number;
  headerHeight: number;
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
  headerLabel: string;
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
  edgeBundles: HexEdgeBundleLabel[];
  zones: HexZone[];
  hopRings: number[];
  activePatterns: HexPatternSummary[];
  activeFamilies: HexFamilySummary[];
  labelBoxes: PlacedLabelBox[];
  nonRtCount: number;
  bounds: { minX: number; minY: number; width: number; height: number };
}

interface PendingItem {
  id: string;
  sourceCanonical: string;
  sourceUri: string;
  targetCanonical: string;
  targetUri: string;
  rel: string;
  familyKey: LinkFamilyKey;
  patternKey: PatternGroupKey;
  style: EdgeStyleKey;
  isGhost: boolean;
  linkType?: string;
  profile?: string;
  sourceKind?: string;
}

const STYLE_PRIORITY: Record<EdgeStyleKey, number> = {
  declared: 0,
  transport: 1,
  deprecated: 2,
  inferred: 3
};

/** Format a URI into a concise display label using its final path segment or hostname. */
export function formatUriLabel(uri: string): string {
  return extractContextualLabel(uri);
}

function isPatternKey(id?: string): id is PatternGroupKey {
  return !!id && id !== 'OTHER' && id in PATTERN_GROUPS;
}

function convexPolygonsOverlap(polyA: Point[], polyB: Point[]): boolean {
  if (polyA.length < 3 || polyB.length < 3) return false;
  for (const poly of [polyA, polyB]) {
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[(i + 1) % poly.length];
      const nx = -(by - ay);
      const ny = bx - ax;
      const len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      const ux = nx / len;
      const uy = ny / len;

      let minA = Number.POSITIVE_INFINITY;
      let maxA = Number.NEGATIVE_INFINITY;
      for (const [px, py] of polyA) {
        const proj = px * ux + py * uy;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }
      let minB = Number.POSITIVE_INFINITY;
      let maxB = Number.NEGATIVE_INFINITY;
      for (const [px, py] of polyB) {
        const proj = px * ux + py * uy;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }
      if (maxA <= minB + 1e-6 || maxB <= minA + 1e-6) return false;
    }
  }
  return true;
}

function angleDegToCompass(deg: number): CompassDir {
  const norm = ((deg % 360) + 360) % 360;
  if (norm < 22.5 || norm >= 337.5) return 'E';
  if (norm < 67.5) return 'SE';
  if (norm < 112.5) return 'S';
  if (norm < 157.5) return 'SW';
  if (norm < 202.5) return 'W';
  if (norm < 247.5) return 'NW';
  if (norm < 292.5) return 'N';
  return 'NE';
}

function compassLabelOffset(dir: CompassDir, radius: number): { offset: Point; anchor: 'start' | 'middle' | 'end' } {
  const pad = radius + 24;
  switch (dir) {
    case 'E': return { offset: [pad, 4], anchor: 'start' };
    case 'W': return { offset: [-pad, 4], anchor: 'end' };
    case 'NE': return { offset: [pad * 0.78, -pad * 0.68], anchor: 'start' };
    case 'SE': return { offset: [pad * 0.78, pad * 0.88], anchor: 'start' };
    case 'NW': return { offset: [-pad * 0.78, -pad * 0.68], anchor: 'end' };
    case 'SW': return { offset: [-pad * 0.78, pad * 0.88], anchor: 'end' };
    case 'N': return { offset: [0, -pad - 2], anchor: 'middle' };
    case 'S': return { offset: [0, pad + 9], anchor: 'middle' };
  }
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

/** Build a stable RT-Pattern concentric hex-ring transit layout with deduplicated stations and horizontal pills. */
export function buildHexTopologyLayout(
  seedUri: string,
  links: DiscoveredLink[],
  options: HexTopologyOptions = {}
): HexTopologyLayout {
  const gridR = HEX_GRID_TOKENS.r;
  const rootRaw = seedUri || 'https://example.org/resource';
  const rootCanon = canonicalizeStationUri(rootRaw);
  const seedStem = extractSeedStem(rootRaw);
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

  // 2. Resolve relevant RT-Patterns & missing gap entries (ignoring activePatternId)
  const relevantPatterns = resolveRelevantPatterns(visibleLinks, options.report, options.deducedPatternId);
  const visibleRelSet = new Set(visibleLinks.map(l => l.rel.toLowerCase().trim()));
  const missingEntries: Array<{ rel: string; patternKey: PatternGroupKey }> = [];
  const seenMissing = new Set<string>();

  if (showMissing && options.report) {
    for (const patKey of PATTERN_GROUP_ORDER) {
      if (patKey === 'OTHER' || !relevantPatterns.has(patKey)) continue;
      const patReport = options.report.patterns.find(p => p.patternId === patKey);
      if (!patReport) continue;
      for (const rel of [...patReport.missingRequired, ...patReport.missingRecommended]) {
        const norm = rel.toLowerCase().trim();
        if (seenMissing.has(norm) || visibleRelSet.has(norm)) continue;
        seenMissing.add(norm);
        const owner = resolvePrimaryPatternGroup(rel);
        const targetPatternKey: PatternGroupKey =
          owner !== 'OTHER' && relevantPatterns.has(owner) ? owner : patKey;
        missingEntries.push({ rel, patternKey: targetPatternKey });
      }
    }
  }

  // 3. Canonicalize targets & build pending items + station records
  interface StationAcc {
    canonicalKey: string;
    preferredUri: string;
    allUris: Set<string>;
    incomingItems: PendingItem[];
    isGhost: boolean;
    ghostRel?: string;
  }

  const stations = new Map<string, StationAcc>();
  const touchStation = (canonKey: string, rawUri: string, isGhost: boolean, ghostRel?: string): StationAcc => {
    const existing = stations.get(canonKey);
    if (existing) {
      existing.allUris.add(rawUri);
      // Prefer https URI over http URI when both exist
      if (rawUri.toLowerCase().startsWith('https://') && existing.preferredUri.toLowerCase().startsWith('http://')) {
        existing.preferredUri = rawUri;
      }
      return existing;
    }
    const acc: StationAcc = {
      canonicalKey: canonKey,
      preferredUri: rawUri,
      allUris: new Set([rawUri]),
      incomingItems: [],
      isGhost,
      ghostRel
    };
    stations.set(canonKey, acc);
    return acc;
  };

  // Filter out direct self-loops before registering targets so self-loop-only URIs never become phantom anchors
  const filteredLinks = visibleLinks.filter(l => {
    const t = canonicalizeStationUri(l.target).key;
    const a = l.anchor ? canonicalizeStationUri(l.anchor).key : rootCanon.key;
    return a !== t;
  });

  // Pre-register known target canonical keys so anchor resolution matches merged targets reliably
  const knownTargetCanon = new Set<string>();
  for (const l of filteredLinks) {
    const c = canonicalizeStationUri(l.target);
    if (c.key !== rootCanon.key) {
      knownTargetCanon.add(c.key);
      touchStation(c.key, l.target, false);
    }
  }

  const pending: PendingItem[] = [];
  filteredLinks.forEach((l, idx) => {
    const tgtC = canonicalizeStationUri(l.target);
    const ancC = l.anchor ? canonicalizeStationUri(l.anchor) : null;
    const srcKey = ancC && ancC.key !== rootCanon.key && knownTargetCanon.has(ancC.key) ? ancC.key : rootCanon.key;
    if (srcKey === tgtC.key) return; // skip self-loop

    const { familyKey } = resolveLinkFamily(l.rel);
    const patternKey = resolvePrimaryPatternGroup(l.rel);
    const isTransport = familyKey === 'transport' || l.source === 'sitemap-xml';
    const item: PendingItem = {
      id: `edge-${idx}-${l.rel}`,
      sourceCanonical: srcKey,
      sourceUri: srcKey === rootCanon.key ? rootRaw : (stations.get(srcKey)?.preferredUri || l.anchor || rootRaw),
      targetCanonical: tgtC.key,
      targetUri: stations.get(tgtC.key)?.preferredUri || l.target,
      rel: l.rel,
      familyKey,
      patternKey,
      style: familyKey === 'deprecated' ? 'deprecated' : isTransport ? 'transport' : 'declared',
      isGhost: false,
      linkType: l.type,
      profile: l.profile,
      sourceKind: l.source
    };
    pending.push(item);
    if (tgtC.key !== rootCanon.key) {
      touchStation(tgtC.key, l.target, false).incomingItems.push(item);
    }
  });

  missingEntries.forEach((entry, idx) => {
    const { familyKey } = resolveLinkFamily(entry.rel);
    const ghostKey = `ghost-${entry.rel}`;
    const item: PendingItem = {
      id: `ghost-edge-${idx}-${entry.rel}`,
      sourceCanonical: rootCanon.key,
      sourceUri: rootRaw,
      targetCanonical: ghostKey,
      targetUri: ghostKey,
      rel: entry.rel,
      familyKey,
      patternKey: entry.patternKey,
      style: 'inferred',
      isGhost: true
    };
    pending.push(item);
    touchStation(ghostKey, ghostKey, true, entry.rel).incomingItems.push(item);
  });

  // 4. BFS hop depth from root (promoting unreachable anchor cycles to hop 1; maxDepth = 3)
  const adj = new Map<string, string[]>();
  for (const it of pending) {
    const list = adj.get(it.sourceCanonical) || [];
    if (!list.includes(it.targetCanonical)) list.push(it.targetCanonical);
    adj.set(it.sourceCanonical, list);
  }

  // Track full unbounded reachability so depth-4+ nodes in root-connected chains are NOT re-promoted
  const unboundedReachable = new Set<string>();
  const markUnbounded = (start: string) => {
    if (unboundedReachable.has(start)) return;
    unboundedReachable.add(start);
    const q: string[] = [start];
    while (q.length > 0) {
      const c = q.shift()!;
      for (const nxt of adj.get(c) || []) {
        if (!unboundedReachable.has(nxt)) {
          unboundedReachable.add(nxt);
          q.push(nxt);
        }
      }
    }
  };
  markUnbounded(rootCanon.key);

  const hopDepthMap = new Map<string, 0 | 1 | 2 | 3>([[rootCanon.key, 0]]);
  const primaryParent = new Map<string, string>();
  const bfsQueue: string[] = [rootCanon.key];
  while (bfsQueue.length > 0) {
    const cur = bfsQueue.shift()!;
    const curDepth = hopDepthMap.get(cur) ?? 0;
    if (curDepth >= 3) continue;
    for (const nxt of adj.get(cur) || []) {
      if (nxt === rootCanon.key || hopDepthMap.has(nxt)) continue;
      hopDepthMap.set(nxt, (curDepth + 1) as 1 | 2 | 3);
      primaryParent.set(nxt, cur);
      bfsQueue.push(nxt);
    }
  }

  // Promote genuinely disconnected anchor cycles (unreachable from root at any depth)
  for (const key of stations.keys()) {
    if (!unboundedReachable.has(key)) {
      markUnbounded(key);
      hopDepthMap.set(key, 1);
      primaryParent.set(key, rootCanon.key);
      const subQueue = [key];
      while (subQueue.length > 0) {
        const cur = subQueue.shift()!;
        const d = hopDepthMap.get(cur) ?? 1;
        if (d >= 3) continue;
        for (const nxt of adj.get(cur) || []) {
          if (nxt === rootCanon.key || hopDepthMap.has(nxt)) continue;
          hopDepthMap.set(nxt, (d + 1) as 2 | 3);
          primaryParent.set(nxt, cur);
          subQueue.push(nxt);
        }
      }
    }
  }

  // 5. Choose primary pattern & primary rel for each station
  const stationMeta = new Map<
    string,
    { patternKey: PatternGroupKey; primaryRel: string; primaryStyle: EdgeStyleKey; familyKey: LinkFamilyKey; provenance?: string; sourceKind?: string }
  >();

  for (const [key, acc] of stations.entries()) {
    if (!hopDepthMap.has(key)) continue;
    const sortedIncoming = [...acc.incomingItems].sort(
      (a, b) =>
        STYLE_PRIORITY[a.style] - STYLE_PRIORITY[b.style] ||
        PATTERN_GROUP_ORDER.indexOf(a.patternKey) - PATTERN_GROUP_ORDER.indexOf(b.patternKey) ||
        a.rel.localeCompare(b.rel)
    );
    const best = sortedIncoming[0];
    if (!best) continue;
    const parentKey = primaryParent.get(key);
    const parentMeta = parentKey && parentKey !== rootCanon.key ? stationMeta.get(parentKey) : undefined;
    // Keep Hop-2 / Hop-3 stations grouped inside their parent's sector
    const ownerPattern =
      (hopDepthMap.get(key) ?? 1) > 1 && parentMeta ? parentMeta.patternKey : best.patternKey;
    const prov = options.provenanceHistory?.find(
      p => acc.allUris.has(p.targetUri) || p.rel.toLowerCase() === best.rel.toLowerCase()
    );
    stationMeta.set(key, {
      patternKey: ownerPattern,
      primaryRel: best.rel.toLowerCase().trim(),
      primaryStyle: best.style,
      familyKey: best.familyKey,
      provenance: prov?.source,
      sourceKind: best.sourceKind
    });
  }

  // Re-ensure Hop-2 and Hop-3 resolve parent's sector cleanly even if Map iteration wasn't BFS-ordered
  for (const depth of [2, 3] as const) {
    for (const [key, d] of hopDepthMap.entries()) {
      if (d !== depth) continue;
      const pKey = primaryParent.get(key);
      const pMeta = pKey ? stationMeta.get(pKey) : undefined;
      const cur = stationMeta.get(key);
      if (pMeta && cur) cur.patternKey = pMeta.patternKey;
    }
  }

  // Filter out edges whose endpoints exceeded maxDepth=3 or lack materialized station metadata
  const reachablePending = pending.filter(
    it =>
      hopDepthMap.has(it.sourceCanonical) &&
      hopDepthMap.has(it.targetCanonical) &&
      (it.sourceCanonical === rootCanon.key || stationMeta.has(it.sourceCanonical)) &&
      (it.targetCanonical === rootCanon.key || stationMeta.has(it.targetCanonical))
  );

  // 6. Smart non-truncated labels + same-basename disambiguation
  const primaryLabelsByKey = new Map<string, string>();
  const nonGhostItems = Array.from(stations.values())
    .filter(acc => hopDepthMap.has(acc.canonicalKey) && !acc.isGhost)
    .map(acc => {
      const meta = stationMeta.get(acc.canonicalKey);
      const rawLabel = extractContextualLabel(acc.preferredUri, meta?.primaryRel);
      const primaryLabel = elideSeedPrefix(rawLabel, seedStem);
      primaryLabelsByKey.set(acc.canonicalKey, primaryLabel);
      return { id: acc.canonicalKey, preferredUri: acc.preferredUri, primaryLabel };
    });
  const sublabels = disambiguateStationLabels(nonGhostItems);

  // 7. Compute proportional RT-Pattern sectors & per-rel sub-wedges on concentric hexagonal hop rings
  const populatedPatterns = PATTERN_GROUP_ORDER.filter(pk =>
    Array.from(stationMeta.values()).some(m => m.patternKey === pk)
  );
  const hop1Keys = Array.from(stations.keys()).filter(k => hopDepthMap.get(k) === 1);
  const hop2Keys = Array.from(stations.keys()).filter(k => hopDepthMap.get(k) === 2);
  const hop3Keys = Array.from(stations.keys()).filter(k => hopDepthMap.get(k) === 3);

  const sectorSpans = new Map<PatternGroupKey, { startDeg: number; endDeg: number; midDeg: number }>();
  if (populatedPatterns.length === 1) {
    const pk = populatedPatterns[0];
    sectorSpans.set(pk, { startDeg: -65, endDeg: 65, midDeg: 0 });
  } else if (populatedPatterns.length >= 2) {
    const nPat = populatedPatterns.length;
    const weights = populatedPatterns.map(pk => {
      let w = 0;
      for (const [k, d] of hopDepthMap.entries()) {
        if (d === 0 || stationMeta.get(k)?.patternKey !== pk) continue;
        w += d === 1 ? 1 : 0.55;
      }
      return Math.max(1, w);
    });

    if (nPat === 2) {
      const totalW = weights[0] + weights[1];
      const s0 = Math.max(48, Math.min(136, (weights[0] / totalW) * 272));
      const s1 = Math.max(48, Math.min(136, (weights[1] / totalW) * 272));
      sectorSpans.set(populatedPatterns[0], { startDeg: -s0 * 0.5, endDeg: s0 * 0.5, midDeg: 0 });
      sectorSpans.set(populatedPatterns[1], { startDeg: 180 - s1 * 0.5, endDeg: 180 + s1 * 0.5, midDeg: 180 });
    } else {
      const gutterDeg = Math.max(11, Math.min(18, Math.floor(120 / nPat)));
      const usableDeg = Math.max(60, 360 - nPat * gutterDeg);
      const minSweep = Math.max(12, Math.min(18, Math.floor((usableDeg * 0.5) / nPat)));
      const maxSweep = 136;

      const sweeps = new Array<number>(nPat).fill(minSweep);
      let remDeg = Math.max(0, usableDeg - minSweep * nPat);
      const capped = new Array<boolean>(nPat).fill(false);
      while (remDeg > 1e-4) {
        let uncappedW = 0;
        for (let i = 0; i < nPat; i++) {
          if (!capped[i]) uncappedW += weights[i];
        }
        if (uncappedW <= 0) break;
        let distributed = 0;
        for (let i = 0; i < nPat; i++) {
          if (capped[i]) continue;
          const share = (weights[i] / uncappedW) * remDeg;
          const room = maxSweep - sweeps[i];
          if (share >= room) {
            sweeps[i] = maxSweep;
            capped[i] = true;
            distributed += room;
          } else {
            sweeps[i] += share;
            distributed += share;
          }
        }
        if (distributed < 1e-4) break;
        remDeg -= distributed;
      }

      const extraGutter = remDeg / nPat;
      let cursorDeg = -75;
      populatedPatterns.forEach((pk, idx) => {
        const startDeg = cursorDeg;
        const endDeg = cursorDeg + sweeps[idx];
        sectorSpans.set(pk, { startDeg, endDeg, midDeg: 0.5 * (startDeg + endDeg) });
        cursorDeg = endDeg + gutterDeg + extraGutter;
      });
    }
  }

  // Assign angles monotonically along each pattern's per-rel sub-wedges (Hop 1), then spread Hop 2 & Hop 3 children
  const stationAnglesDeg = new Map<string, number>();
  let minIntraStepDeg = Number.POSITIVE_INFINITY;
  for (const pk of populatedPatterns) {
    const span = sectorSpans.get(pk)!;
    const patHop1 = hop1Keys
      .filter(k => stationMeta.get(k)?.patternKey === pk)
      .sort((a, b) => {
        const ma = stationMeta.get(a)!;
        const mb = stationMeta.get(b)!;
        const gA = stations.get(a)?.isGhost ? 1 : 0;
        const gB = stations.get(b)?.isGhost ? 1 : 0;
        return gA - gB || ma.primaryRel.localeCompare(mb.primaryRel) || a.localeCompare(b);
      });

    if (patHop1.length === 0) continue;
    const innerPad = Math.min(8, Math.max(3, (span.endDeg - span.startDeg) * 0.12));
    const usableStart = span.startDeg + innerPad;
    const usableEnd = span.endDeg - innerPad;

    if (patHop1.length === 1) {
      stationAnglesDeg.set(patHop1[0], span.midDeg);
    } else {
      // Reserve small visual sub-gaps between distinct rel groups
      let relSwitches = 0;
      for (let i = 1; i < patHop1.length; i++) {
        if (stationMeta.get(patHop1[i])?.primaryRel !== stationMeta.get(patHop1[i - 1])?.primaryRel) {
          relSwitches++;
        }
      }
      const gapDeg = relSwitches > 0 ? Math.min(4, (usableEnd - usableStart) / (relSwitches * 3 + patHop1.length)) : 0;
      const slotSpan = usableEnd - usableStart - relSwitches * gapDeg;
      let cursor = usableStart;
      let prevAng: number | null = null;
      patHop1.forEach((k, idx) => {
        if (idx > 0 && stationMeta.get(k)?.primaryRel !== stationMeta.get(patHop1[idx - 1])?.primaryRel) {
          cursor += gapDeg;
        }
        const frac = idx / Math.max(patHop1.length - 1, 1);
        const ang = cursor + frac * slotSpan;
        stationAnglesDeg.set(k, ang);
        if (prevAng !== null && ang - prevAng < minIntraStepDeg) {
          minIntraStepDeg = ang - prevAng;
        }
        prevAng = ang;
      });
    }
  }

  for (const depth of [2, 3] as const) {
    const parentGroups = new Map<string, string[]>();
    const tierKeys = depth === 2 ? hop2Keys : hop3Keys;
    for (const k of tierKeys) {
      const p = primaryParent.get(k) || rootCanon.key;
      const arr = parentGroups.get(p) || [];
      arr.push(k);
      parentGroups.set(p, arr);
    }
    for (const [p, children] of parentGroups.entries()) {
      children.sort();
      const baseAngle = stationAnglesDeg.get(p) ?? 0;
      const pk = stationMeta.get(children[0])?.patternKey;
      const sector = pk ? sectorSpans.get(pk) : undefined;
      const minWall = sector ? sector.startDeg + 3 : -180;
      const maxWall = sector ? sector.endDeg - 3 : 180;
      const usableSweep = Math.max(0.5, maxWall - minWall);

      if (children.length === 1) {
        const ang = sector ? Math.max(minWall, Math.min(maxWall, baseAngle)) : baseAngle;
        stationAnglesDeg.set(children[0], ang);
      } else {
        const rawHalfSpread = Math.min(18, Math.max(8, children.length * 4.5));
        const halfSpread = sector ? Math.min(rawHalfSpread, usableSweep * 0.5) : rawHalfSpread;
        let spanStart = baseAngle - halfSpread;
        let spanEnd = baseAngle + halfSpread;
        if (sector) {
          if (spanStart < minWall) {
            const shift = minWall - spanStart;
            spanStart += shift;
            spanEnd += shift;
          }
          if (spanEnd > maxWall) {
            const shift = spanEnd - maxWall;
            spanStart -= shift;
            spanEnd -= shift;
          }
          spanStart = Math.max(minWall, spanStart);
          spanEnd = Math.min(maxWall, spanEnd);
        }
        children.forEach((child, idx) => {
          const frac = idx / (children.length - 1);
          stationAnglesDeg.set(child, spanStart + frac * (spanEnd - spanStart));
        });
      }
    }

    // Deterministic per-sector forward+backward relaxation pass so same-ring siblings never overlap
    for (const pk of populatedPatterns) {
      const sector = sectorSpans.get(pk);
      if (!sector) continue;
      const sectorChildren = tierKeys
        .filter(k => stationMeta.get(k)?.patternKey === pk)
        .sort((a, b) => (stationAnglesDeg.get(a)! - stationAnglesDeg.get(b)!) || a.localeCompare(b));
      if (sectorChildren.length <= 1) continue;

      const sectorSweep = sector.endDeg - sector.startDeg;
      const minWall = sector.startDeg + 3;
      const maxWall = sector.endDeg - 3;
      const usableSweep = Math.max(0.5, maxWall - minWall);
      const rawMinSep = Math.max(4, (sectorSweep - 6) / (sectorChildren.length + 1));
      const minSep = Math.min(rawMinSep, usableSweep / Math.max(1, sectorChildren.length - 1));

      const angles = sectorChildren.map(k => Math.max(minWall, Math.min(maxWall, stationAnglesDeg.get(k)!)));
      for (let i = 1; i < angles.length; i++) {
        angles[i] = Math.max(angles[i], angles[i - 1] + minSep);
      }
      angles[angles.length - 1] = Math.min(maxWall, Math.max(minWall, angles[angles.length - 1]));
      for (let i = angles.length - 2; i >= 0; i--) {
        angles[i] = Math.min(angles[i], angles[i + 1] - minSep);
      }
      sectorChildren.forEach((k, idx) => {
        stationAnglesDeg.set(k, angles[idx]);
      });
    }
  }

  // Size concentric hexagonal hop rings so both sibling hexes and L0 pattern zone hulls stay disjoint
  const effHop1Count = Math.max(hop1Keys.length + populatedPatterns.length * 0.75, 4);
  const minSiblingR1 =
    Number.isFinite(minIntraStepDeg) && minIntraStepDeg > 0
      ? Math.min(950, Math.ceil(46 / Math.max(1e-6, 0.866 * 2 * Math.sin((minIntraStepDeg * Math.PI) / 360))))
      : 0;
  let r1 = Math.max(225, Math.ceil((effHop1Count * 94) / (2 * Math.PI)), minSiblingR1);
  const baseGap12 = Math.max(170, Math.ceil((hop2Keys.length * 90) / (2 * Math.PI)) * 0.45);
  const baseGap23 = Math.max(160, Math.ceil((hop3Keys.length * 88) / (2 * Math.PI)) * 0.40);
  const computeR2 = (ring1: number) => ring1 + Math.max(Math.ceil(ring1 * 0.22) + 45, baseGap12);
  const computeR3 = (ring2: number) => ring2 + Math.max(Math.ceil(ring2 * 0.22) + 45, baseGap23);

  if (populatedPatterns.length > 1) {
    for (let iter = 0; iter < 20; iter++) {
      const candR2 = computeR2(r1);
      const candR3 = computeR3(candR2);
      const testPolys: Point[][] = [];
      for (const pk of populatedPatterns) {
        const pts: Point[] = [];
        for (const [k, d] of hopDepthMap.entries()) {
          if (!d || stationMeta.get(k)?.patternKey !== pk) continue;
          const ringR = d === 1 ? r1 : d === 2 ? candR2 : candR3;
          const ang = stationAnglesDeg.get(k) ?? (sectorSpans.get(pk)?.midDeg ?? 0);
          pts.push(hexRingPoint((ang * Math.PI) / 180, ringR));
        }
        if (pts.length > 0) {
          testPolys.push(computeHexHullZone(pts, gridR, 0.85).points);
        }
      }
      let hit = false;
      for (let i = 0; i < testPolys.length && !hit; i++) {
        for (let j = i + 1; j < testPolys.length; j++) {
          if (convexPolygonsOverlap(testPolys[i], testPolys[j])) {
            hit = true;
            break;
          }
        }
      }
      if (!hit) break;
      r1 += 36;
    }
  }

  const r2 = computeR2(r1);
  const r3 = computeR3(r2);
  const hopRings = hop3Keys.length > 0 ? [r1, r2, r3] : hop2Keys.length > 0 ? [r1, r2] : [r1];

  // 8. Build HexStationNodes on concentric hexagonal perimeters
  const nodes: HexStationNode[] = [];
  const nodeByCanonical = new Map<string, HexStationNode>();
  const zoneMembers = new Map<PatternGroupKey, Point[]>();

  const seedDisplay = seedStem || rootRaw;
  const seedNode: HexStationNode = {
    id: rootRaw,
    canonicalKey: rootCanon.key,
    allTargetUris: [rootRaw],
    incomingRels: [],
    hopDepth: 0,
    label: seedDisplay,
    labelLines: [seedDisplay],
    fullUri: rootRaw,
    col: 0,
    row: 0,
    x: 0,
    y: 0,
    stationType: inferStationType('', rootRaw, true),
    style: 'hub',
    familyKey: 'hub',
    patternKey: 'hub',
    preferredDir: 'S',
    preferredAngleDeg: 90,
    isSeed: true,
    labelOffset: [0, HEX_GRID_TOKENS.hub_outer_r + 22],
    labelAnchor: 'middle'
  };
  nodes.push(seedNode);
  nodeByCanonical.set(rootCanon.key, seedNode);

  for (const key of Array.from(stations.keys())) {
    const depth = hopDepthMap.get(key);
    const meta = stationMeta.get(key);
    const acc = stations.get(key);
    if (!depth || !meta || !acc) continue;

    const ringR = depth === 1 ? r1 : depth === 2 ? r2 : r3;
    const angleDeg = stationAnglesDeg.get(key) ?? (sectorSpans.get(meta.patternKey)?.midDeg ?? 0);
    const [x, y] = hexRingPoint((angleDeg * Math.PI) / 180, ringR);
    const dir = angleDegToCompass(angleDeg);
    const { offset, anchor } = compassLabelOffset(dir, HEX_GRID_TOKENS.node_r);

    const rawLabel = acc.isGhost
      ? `Missing: rel="${acc.ghostRel || meta.primaryRel}"`
      : (primaryLabelsByKey.get(key) ?? elideSeedPrefix(extractContextualLabel(acc.preferredUri, meta.primaryRel), seedStem));
    const labelLines = acc.isGhost
      ? [`Missing:`, `rel="${acc.ghostRel || meta.primaryRel}"`]
      : formatStationLabelLines(rawLabel, sublabels.get(key), 22);

    const relList = Array.from(new Set(acc.incomingItems.map(i => i.rel))).sort();
    const node: HexStationNode = {
      id: acc.preferredUri,
      canonicalKey: key,
      allTargetUris: Array.from(acc.allUris),
      incomingRels: relList,
      hopDepth: depth,
      label: labelLines.join(' '),
      labelLines,
      fullUri: acc.isGhost ? `Missing relation rel="${acc.ghostRel || meta.primaryRel}"` : acc.preferredUri,
      col: Math.round(x / (Math.sqrt(3) * gridR)),
      row: Math.round(y / (1.5 * gridR)),
      x,
      y,
      stationType: inferStationType(meta.primaryRel, acc.preferredUri, false),
      style: acc.isGhost ? 'missing' : meta.primaryStyle === 'deprecated' ? 'deprecated' : 'normal',
      familyKey: meta.familyKey,
      patternKey: meta.patternKey,
      preferredDir: dir,
      preferredAngleDeg: angleDeg,
      isGhost: acc.isGhost,
      rel: meta.primaryRel,
      badge: acc.isGhost ? '?' : undefined,
      source: meta.sourceKind,
      provenance: meta.provenance,
      labelOffset: offset,
      labelAnchor: anchor
    };
    nodes.push(node);
    nodeByCanonical.set(key, node);

    const pts = zoneMembers.get(meta.patternKey) || [];
    pts.push([x, y]);
    zoneMembers.set(meta.patternKey, pts);
  }

  // 9. Bundle edges by (sourceCanonical, patternKey, rel, isGhost) & route snapped 60/45 tracks
  const bundleGroups = new Map<string, PendingItem[]>();
  for (const it of reachablePending) {
    const bKey = `${it.sourceCanonical}|${it.patternKey}|${it.rel.toLowerCase().trim()}|${it.isGhost ? '1' : '0'}`;
    const arr = bundleGroups.get(bKey) || [];
    arr.push(it);
    bundleGroups.set(bKey, arr);
  }

  // Assign monotonic stagger distances to hub trunks so adjacent bundles turn cleanly at distinct radii
  const hubBundleKeys = Array.from(bundleGroups.keys())
    .filter(k => k.startsWith(`${rootCanon.key}|`))
    .sort((a, b) => {
      const midAngle = (k: string) => {
        const items = bundleGroups.get(k)!;
        const angs = items.map(it => stationAnglesDeg.get(it.targetCanonical) ?? 0);
        return angs.reduce((s, v) => s + v, 0) / Math.max(angs.length, 1);
      };
      return midAngle(a) - midAngle(b);
    });
  const hubStagger = new Map<string, number>();
  hubBundleKeys.forEach((bk, idx) => {
    hubStagger.set(bk, 0.44 * r1 + (idx % 3) * 20);
  });

  // Also ensure bidirectional/parallel source<->target pairs keep distinct lane offsets
  const pairGroups = new Map<string, PendingItem[]>();
  for (const it of reachablePending) {
    const [a, b] = [it.sourceCanonical, it.targetCanonical].sort();
    const pk = `${a}<->${b}`;
    const arr = pairGroups.get(pk) || [];
    arr.push(it);
    pairGroups.set(pk, arr);
  }
  const pairSlotMap = new Map<string, number>();
  for (const grp of pairGroups.values()) {
    if (grp.length <= 1) continue;
    const slots = slotOffsets(grp.length);
    grp.forEach((it, idx) => {
      const sign = it.sourceCanonical <= it.targetCanonical ? 1 : -1;
      pairSlotMap.set(it.id, (slots[idx] ?? 0) * sign * HEX_GRID_TOKENS.lane_step);
    });
  }

  const edges: HexTransitEdge[] = [];
  const edgeBundles: HexEdgeBundleLabel[] = [];
  let bypassLaneIdx = 0;

  for (const [bKey, group] of bundleGroups.entries()) {
    group.sort(
      (a, b) => (stationAnglesDeg.get(a.targetCanonical) ?? 0) - (stationAnglesDeg.get(b.targetCanonical) ?? 0)
    );
    const first = group[0];
    const srcNode = nodeByCanonical.get(first.sourceCanonical)!;
    const angs = group.map(it => stationAnglesDeg.get(it.targetCanonical) ?? 0);
    const meanAng = angs.reduce((s, v) => s + v, 0) / Math.max(angs.length, 1);
    const trunkDeg = snapMetroBearing(meanAng);
    const branchDist = hubStagger.get(bKey) ?? Math.max(75, Math.min(130, r1 * 0.45));
    const slots = slotOffsets(group.length);

    let pillTrunkMid: Point = [0, 0];
    let pillTrunkDir: Point = [1, 0];
    const bundleEdgeIds: string[] = [];

    group.forEach((it, idx) => {
      const tgtNode = nodeByCanonical.get(it.targetCanonical)!;
      const srcR = srcNode.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
      const tgtR = tgtNode.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
      const bundleOffset = (slots[idx] ?? 0) * HEX_GRID_TOKENS.lane_step;
      const laneOffset = pairSlotMap.has(it.id) ? pairSlotMap.get(it.id)! : bundleOffset;

      // Cross-sector edges or chords near origin take a concentric hex bypass corridor
      const crossesSectors =
        srcNode.isSeed
          ? tgtNode.patternKey !== it.patternKey
          : tgtNode.isSeed
            ? false
            : srcNode.patternKey !== tgtNode.patternKey ||
              Math.abs(((srcNode.preferredAngleDeg - tgtNode.preferredAngleDeg + 540) % 360) - 180) > 65;

      const routed = crossesSectors
        ? routeHexBypassPath(
            [srcNode.x, srcNode.y],
            [tgtNode.x, tgtNode.y],
            0.66 * r1,
            laneOffset + (bypassLaneIdx++ % 3) * 10,
            srcR,
            tgtR,
            HEX_GRID_TOKENS.fillet_r
          )
        : routeTrunkBranchPath(
            [srcNode.x, srcNode.y],
            [tgtNode.x, tgtNode.y],
            srcNode.isSeed ? trunkDeg : snapMetroBearing((Math.atan2(tgtNode.y - srcNode.y, tgtNode.x - srcNode.x) * 180) / Math.PI),
            branchDist,
            laneOffset,
            srcR,
            tgtR,
            HEX_GRID_TOKENS.fillet_r
          );

      if (idx === Math.floor(group.length / 2)) {
        pillTrunkMid = routed.trunkMid;
        pillTrunkDir = routed.trunkDir;
      }

      const relDisplay = it.rel.startsWith('http') ? formatUriLabel(it.rel) : it.rel;
      const singleLabelText = `rel=${relDisplay}`;
      bundleEdgeIds.push(it.id);

      edges.push({
        id: it.id,
        source: srcNode.id,
        target: tgtNode.id,
        rel: it.rel,
        familyKey: it.familyKey,
        patternKey: it.patternKey,
        style: it.style,
        dashed: it.style === 'inferred' || it.style === 'deprecated',
        laneOffset,
        perpSign: laneOffset !== 0 ? Math.sign(laneOffset) : 1,
        pathD: routed.d,
        spans: routed.spans,
        dockPoint: routed.dockPoint,
        labelText: singleLabelText,
        labelPos: [...routed.trunkMid],
        labelAngle: 0,
        bundleId: `bundle-${bKey}`,
        linkType: it.linkType,
        profile: it.profile,
        sourceKind: it.sourceKind
      });
    });

    const relDisplay = first.rel.startsWith('http') ? formatUriLabel(first.rel) : first.rel;
    const bundleText = group.length > 1 ? `rel=${relDisplay} ×${group.length}` : `rel=${relDisplay}`;
    const pillDims = measureBundlePillSize(bundleText);

    edgeBundles.push({
      id: `bundle-${bKey}`,
      source: srcNode.id,
      patternKey: first.patternKey,
      rel: first.rel,
      count: group.length,
      style: first.style,
      isGhost: first.isGhost,
      edgeIds: bundleEdgeIds,
      labelText: bundleText,
      trunkMid: pillTrunkMid,
      trunkDir: pillTrunkDir,
      labelPos: [...pillTrunkMid],
      pillWidth: pillDims.width,
      pillHeight: pillDims.height
    });
  }

  // 10. Compute L0 Honeycomb Zones & two-part horizontal RT-Pxx header dims
  const zones: HexZone[] = [];
  zoneMembers.forEach((pts, pk) => {
    if (pts.length === 0) return;
    const { points, edgeMap } = computeHexHullZone(pts, gridR, 0.85);
    const sectorMidDeg = sectorSpans.get(pk)?.midDeg ?? 0;
    const dir = angleDegToCompass(sectorMidDeg);
    const pDef = PATTERN_GROUPS[pk];
    const headerDims = measureZoneHeaderSize(pDef.rtCode, pDef.headerLabel);
    const centroidPt: Point = [
      points.reduce((s, p) => s + p[0], 0) / Math.max(points.length, 1),
      points.reduce((s, p) => s + p[1], 0) / Math.max(points.length, 1)
    ];

    zones.push({
      id: `zone-${pk}`,
      familyKey: pDef.accentFamily,
      patternKey: pk,
      rtCode: pDef.rtCode,
      headerLabel: pDef.headerLabel,
      label: pDef.shortLabel,
      points,
      shade: 0,
      preferredDir: dir,
      sectorMidDeg,
      edgeMap,
      labelPos: [centroidPt[0], centroidPt[1] - 28],
      labelAngle: 0,
      labelAnchor: 'middle',
      headerWidth: headerDims.width,
      headerHeight: headerDims.height
    });
  });

  // 11. Resolve collision-free horizontal bundle pills, 2-line station labels, and RT-Pxx headers
  const { labelBoxes } = resolveNonOverlappingLabels(nodes, edgeBundles, zones);

  // Sync bundle labelPos back onto member edges for compatibility callers
  const bundleById = new Map(edgeBundles.map(b => [b.id, b]));
  for (const edge of edges) {
    const b = bundleById.get(edge.bundleId);
    if (b) {
      edge.labelPos = [...b.labelPos];
      edge.labelAngle = 0;
    }
  }

  // 12. Summaries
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
      headerLabel: def.headerLabel,
      accentFamily: def.accentFamily,
      count: patEdges.length - missingCount,
      missingCount
    };
  });

  const activeFamilies: HexFamilySummary[] = [];
  (Object.keys(LINK_FAMILIES) as LinkFamilyKey[]).forEach(fk => {
    const famEdges = edges.filter(e => e.familyKey === fk);
    if (famEdges.length === 0) return;
    const missingCount = famEdges.filter(e => e.style === 'inferred').length;
    activeFamilies.push({
      familyKey: fk,
      label: LINK_FAMILIES[fk].label,
      count: famEdges.length - missingCount,
      missingCount
    });
  });

  // 13. Bounds enclosing all hexes, zones, concentric rings, and resolved SAT OBBs
  let minX = -r1;
  let maxX = r1;
  let minY = -r1;
  let maxY = r1;
  const expand = (x: number, y: number, pad: number) => {
    if (x - pad < minX) minX = x - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (y - pad < minY) minY = y - pad;
    if (y + pad > maxY) maxY = y + pad;
  };
  for (const ringR of hopRings) {
    for (const [vx, vy] of pointyHexRingVertices(ringR)) expand(vx, vy, 12);
  }
  for (const n of nodes) expand(n.x, n.y, n.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r + 12 : HEX_GRID_TOKENS.node_r + 12);
  for (const z of zones) for (const [zx, zy] of z.points) expand(zx, zy, 12);
  for (const lb of labelBoxes) for (const [cx, cy] of obbCorners(lb.box)) expand(cx, cy, 12);

  return {
    seedUri: rootRaw,
    nodes,
    edges,
    edgeBundles,
    zones,
    hopRings,
    activePatterns,
    activeFamilies,
    labelBoxes,
    nonRtCount,
    bounds: {
      minX: Math.floor(minX - 28),
      minY: Math.floor(minY - 28),
      width: Math.ceil(maxX - minX + 56),
      height: Math.ceil(maxY - minY + 56)
    }
  };
}
