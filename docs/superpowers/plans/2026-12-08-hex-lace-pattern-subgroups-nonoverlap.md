# Stable RT-Pattern Hex-Lace Subgroups & Collision-Free Label Placement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the hex-lace topology to group link relations into stable relevant RT-Pattern (`RT-P01`–`RT-P09`) honeycomb zones independent of triage pattern selection, and guarantee zero overlapping text labels via a deterministic 2D SAT Oriented Bounding Box (OBB) solver.

**Architecture:** Keep PR #1's semantic `rel=` colors on transit threads while introducing canonical primary RT-Pattern ownership (`PatternGroupKey`) in `tokens.ts`, 4-axis SAT OBB primitives in `lattice.ts`, and a 4-pass collision-free `label-placer.ts` consumed by `topology-layout.ts`. Decouple `activePatternId` from `buildHexTopologyLayout` so triage pattern clicks only gently highlight matching zones and shared relations in `renderer.ts` and `graph-panel.ts`.

**Tech Stack:** TypeScript 5.7, Vite 6, Vitest 3 (`happy-dom`), native DOM/SVG APIs, zero external runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-hex-lace-pattern-subgroups-nonoverlap-design.md`

## Global Constraints

- Zero external runtime dependencies — pure TypeScript + DOM/SVG APIs only.
- Zero-Emoji Mandate — no Unicode emojis in UI, SVG, or tests.
- Preserve PR #1 `LINK_FAMILIES` transit thread stroke colors (`tokens.ts`), dual-polarity `SURFACE_TOKENS`, and all 13 `STATION_ICONS`.
- **Layout stability invariant:** `buildHexTopologyLayout` MUST ignore `activePatternId` so selecting or deselecting an RT-pattern in the left triage panel never changes stations, edges, coordinates, or L0 honeycomb zones.
- **Zero-Overlap Invariant:** No placed label OBB (seed URI, edge `rel=`, station URI, zone title) may intersect another placed label OBB or a station hex obstacle (`obbIntersects === false`).
- Shell environment is Windows PowerShell 5.1 — use `;` (not `&&`) to chain commands.

---

## File Structure Map

| Action | File | Responsibility |
| :--- | :--- | :--- |
| **Modify** | `src/ui/graph/hex-lace/tokens.ts` | Add `PatternGroupKey`, `PatternGroupDef`, `PATTERN_GROUP_ORDER`, `PATTERN_GROUPS`, `resolvePrimaryPatternGroup`, `getRelationsForPattern`. |
| **Modify** | `src/ui/graph/hex-lace/lattice.ts` | Add `OrientedBox`, `obbCorners`, `obbIntersects` (4-axis SAT), and `measureLabelObb`. |
| **Create** | `src/ui/graph/hex-lace/label-placer.ts` | Deterministic 4-pass SAT OBB collision solver (`resolveNonOverlappingLabels`) for seed hub, edge `rel=`, station URI, and outward L0 zone headers. |
| **Modify** | `src/ui/graph/hex-lace/topology-layout.ts` | Group by canonical relevant RT-Patterns (`resolveRelevantPatterns`), ignore `activePatternId`, widen lattice spacing, run `resolveNonOverlappingLabels`, expand label-aware bounds. |
| **Modify** | `src/ui/graph/hex-lace/renderer.ts` | Support `highlightedPatternKey` with shared-relation illumination (`data-zone-pattern`, `.zone-highlighted`). |
| **Modify** | `src/ui/graph/renderer.ts` | Forward `deducedPatternId` and expose `patternKey` on compatibility facade `GraphEdge`. |
| **Modify** | `src/ui/components/graph-panel.ts` | Pass `deducedPatternId` (not `activePatternId`) to layout, pass `highlightedPatternKey` to renderer, render RT-Pattern legend pills (`data-legend-pattern`). |
| **Create** | `tests/hex-label-placer.test.ts` | Unit tests for SAT OBB collision resolution + exhaustive zero-overlap invariant across 6 dense/edge-case graphs. |
| **Modify** | `tests/hex-tokens.test.ts`, `tests/hex-lattice.test.ts`, `tests/hex-topology-layout.test.ts`, `tests/hex-renderer.test.ts`, `tests/graph.test.ts`, `tests/graph-ghost-links.test.ts` | Verify RT-pattern ownership, OBB SAT math, layout immutability on pattern clicks, decoupled highlighting, and pattern legend pills. |

---

### Task 1: Canonical RT-Pattern Subgroup Registry & Helpers (`src/ui/graph/hex-lace/tokens.ts`)

**Files:**
- Modify: `src/ui/graph/hex-lace/tokens.ts:1-231`
- Test: `tests/hex-tokens.test.ts:1-80`

**Interfaces:**
- Consumes: `getPatternById` from `../../../core/rt/patterns`
- Produces in `src/ui/graph/hex-lace/tokens.ts`:
  - `PatternGroupKey = 'PT-01' | 'PT-02' | 'PT-03' | 'PT-04' | 'PT-05' | 'PT-06' | 'PT-07' | 'PT-08' | 'PT-09' | 'OTHER'`
  - `PatternGroupDef { key: PatternGroupKey; rtCode: string; label: string; shortLabel: string; accentFamily: LinkFamilyKey }`
  - `PATTERN_GROUP_ORDER: PatternGroupKey[]`
  - `PATTERN_GROUPS: Record<PatternGroupKey, PatternGroupDef>`
  - `resolvePrimaryPatternGroup(rel: string): PatternGroupKey`
  - `getRelationsForPattern(patternId: string): Set<string>`

- [ ] **Step 1: Write failing test in `tests/hex-tokens.test.ts`**

Add import and test block to `tests/hex-tokens.test.ts`:
```ts
import {
  HEX_GRID_TOKENS,
  SURFACE_TOKENS,
  EDGE_STYLES,
  LINK_FAMILIES,
  RT_RELS,
  resolveLinkFamily,
  PATTERN_GROUP_ORDER,
  PATTERN_GROUPS,
  resolvePrimaryPatternGroup,
  getRelationsForPattern
} from '../src/ui/graph/hex-lace/tokens';
```
Append inside `describe('60-deg Hex-Lace Tokens & Icons', ...)`:
```ts
  it('maps relations to canonical primary RT-Pattern subgroups and resolves shared pattern relations', () => {
    expect(PATTERN_GROUP_ORDER).toEqual([
      'PT-01', 'PT-02', 'PT-03', 'PT-04', 'PT-05', 'PT-06', 'PT-07', 'PT-08', 'PT-09', 'OTHER'
    ]);
    expect(PATTERN_GROUPS['PT-01'].shortLabel).toBe('RT-P01 · PROFILE CONFORMITY');
    expect(resolvePrimaryPatternGroup('profile')).toBe('PT-01');
    expect(resolvePrimaryPatternGroup('http://schema.org/hasPart')).toBe('PT-02');
    expect(resolvePrimaryPatternGroup('alternate')).toBe('PT-03');
    expect(resolvePrimaryPatternGroup('self')).toBe('PT-03');
    expect(resolvePrimaryPatternGroup('describedby')).toBe('PT-04');
    expect(resolvePrimaryPatternGroup('cite-as')).toBe('PT-04');
    expect(resolvePrimaryPatternGroup('service-desc')).toBe('PT-05');
    expect(resolvePrimaryPatternGroup('sitemap')).toBe('PT-06');
    expect(resolvePrimaryPatternGroup('item')).toBe('PT-07');
    expect(resolvePrimaryPatternGroup('linkset')).toBe('PT-08');
    expect(resolvePrimaryPatternGroup('latest-version')).toBe('PT-09');
    expect(resolvePrimaryPatternGroup('stylesheet')).toBe('OTHER');
    expect(resolvePrimaryPatternGroup('deprecated')).toBe('OTHER');

    const pt01Rels = getRelationsForPattern('PT-01');
    expect(pt01Rels.has('profile')).toBe(true);
    expect(pt01Rels.has('describedby')).toBe(true);
    expect(pt01Rels.has('type')).toBe(true);
    expect(getRelationsForPattern('ALL').size).toBe(0);
  });
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/hex-tokens.test.ts`
Expected: FAIL (`PATTERN_GROUP_ORDER`, `resolvePrimaryPatternGroup`, `getRelationsForPattern` not exported).

- [ ] **Step 3: Implement RT-Pattern subgroup registry and helpers in `src/ui/graph/hex-lace/tokens.ts`**

Add at top of `src/ui/graph/hex-lace/tokens.ts`:
```ts
import { getPatternById } from '../../../core/rt/patterns';
```
Append at bottom of `src/ui/graph/hex-lace/tokens.ts`:
```ts
export type PatternGroupKey =
  | 'PT-01'
  | 'PT-02'
  | 'PT-03'
  | 'PT-04'
  | 'PT-05'
  | 'PT-06'
  | 'PT-07'
  | 'PT-08'
  | 'PT-09'
  | 'OTHER';

export interface PatternGroupDef {
  key: PatternGroupKey;
  rtCode: string;
  label: string;
  shortLabel: string;
  accentFamily: LinkFamilyKey;
}

export const PATTERN_GROUP_ORDER: PatternGroupKey[] = [
  'PT-01',
  'PT-02',
  'PT-03',
  'PT-04',
  'PT-05',
  'PT-06',
  'PT-07',
  'PT-08',
  'PT-09',
  'OTHER'
];

export const PATTERN_GROUPS: Record<PatternGroupKey, PatternGroupDef> = {
  'PT-01': {
    key: 'PT-01',
    rtCode: 'RT-P01',
    label: 'Profile Conformity',
    shortLabel: 'RT-P01 · PROFILE CONFORMITY',
    accentFamily: 'conformity'
  },
  'PT-02': {
    key: 'PT-02',
    rtCode: 'RT-P02',
    label: 'Profile Composition',
    shortLabel: 'RT-P02 · PROFILE COMPOSITION',
    accentFamily: 'conformity'
  },
  'PT-03': {
    key: 'PT-03',
    rtCode: 'RT-P03',
    label: 'Content Negotiation',
    shortLabel: 'RT-P03 · CONTENT NEGOTIATION',
    accentFamily: 'conneg'
  },
  'PT-04': {
    key: 'PT-04',
    rtCode: 'RT-P04',
    label: 'Direct Metadata',
    shortLabel: 'RT-P04 · DIRECT METADATA',
    accentFamily: 'description'
  },
  'PT-05': {
    key: 'PT-05',
    rtCode: 'RT-P05',
    label: 'Subsetting API',
    shortLabel: 'RT-P05 · SUBSETTING API',
    accentFamily: 'description'
  },
  'PT-06': {
    key: 'PT-06',
    rtCode: 'RT-P06',
    label: 'Hostwide Discovery',
    shortLabel: 'RT-P06 · HOSTWIDE DISCOVERY',
    accentFamily: 'transport'
  },
  'PT-07': {
    key: 'PT-07',
    rtCode: 'RT-P07',
    label: 'Catalog Assistance',
    shortLabel: 'RT-P07 · CATALOG ASSISTANCE',
    accentFamily: 'structure'
  },
  'PT-08': {
    key: 'PT-08',
    rtCode: 'RT-P08',
    label: 'Large Linksets',
    shortLabel: 'RT-P08 · LARGE LINKSETS',
    accentFamily: 'discovery'
  },
  'PT-09': {
    key: 'PT-09',
    rtCode: 'RT-P09',
    label: 'Release Linking',
    shortLabel: 'RT-P09 · RELEASE LINKING',
    accentFamily: 'lifecycle'
  },
  OTHER: {
    key: 'OTHER',
    rtCode: 'OTHER',
    label: 'Other Relations',
    shortLabel: 'OTHER RELATIONS',
    accentFamily: 'other'
  }
};

const REL_TO_PRIMARY_PATTERN = new Map<string, PatternGroupKey>([
  ['profile', 'PT-01'],
  ['type', 'PT-01'],
  ['http://schema.org/haspart', 'PT-02'],
  ['schema:haspart', 'PT-02'],
  ['haspart', 'PT-02'],
  ['http://schema.org/ispartof', 'PT-02'],
  ['ispartof', 'PT-02'],
  ['alternate', 'PT-03'],
  ['self', 'PT-03'],
  ['canonical', 'PT-03'],
  ['describedby', 'PT-04'],
  ['describes', 'PT-04'],
  ['cite-as', 'PT-04'],
  ['author', 'PT-04'],
  ['license', 'PT-04'],
  ['service-desc', 'PT-05'],
  ['service-doc', 'PT-05'],
  ['service-meta', 'PT-05'],
  ['status', 'PT-05'],
  ['robots', 'PT-06'],
  ['sitemap', 'PT-06'],
  ['loc', 'PT-06'],
  ['rs:ln', 'PT-06'],
  ['redirect', 'PT-06'],
  ['item', 'PT-07'],
  ['collection', 'PT-07'],
  ['api-catalog', 'PT-07'],
  ['index', 'PT-07'],
  ['search', 'PT-07'],
  ['linkset', 'PT-08'],
  ['latest-version', 'PT-09'],
  ['predecessor-version', 'PT-09'],
  ['successor-version', 'PT-09'],
  ['version-history', 'PT-09']
]);

/** Maps any link relation token to its single canonical primary RT-Pattern subgroup key. */
export function resolvePrimaryPatternGroup(rel: string): PatternGroupKey {
  const norm = (rel || '').toLowerCase().trim();
  return REL_TO_PRIMARY_PATTERN.get(norm) || 'OTHER';
}

/** Returns all normalized lowercase required and recommended relations belonging to an RT pattern. */
export function getRelationsForPattern(patternId: string): Set<string> {
  if (!patternId || patternId === 'ALL' || patternId === 'OTHER') return new Set();
  const def = getPatternById(patternId);
  if (!def) return new Set();
  return new Set(
    [...def.requiredRelations, ...def.recommendedRelations].map(r => r.toLowerCase().trim())
  );
}
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-tokens.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/tokens.ts tests/hex-tokens.test.ts
git commit -m "feat(hex-lace): add canonical RT-pattern subgroup registry and relation ownership"
```

---

### Task 2: 2D Oriented Bounding Box (`OrientedBox`), SAT Intersection & Label Measurement (`src/ui/graph/hex-lace/lattice.ts`)

**Files:**
- Modify: `src/ui/graph/hex-lace/lattice.ts:374-390`
- Test: `tests/hex-lattice.test.ts:1-108`

**Interfaces:**
- Produces in `src/ui/graph/hex-lace/lattice.ts`:
  - `OrientedBox { cx: number; cy: number; halfW: number; halfH: number; angleDeg: number }`
  - `obbCorners(box: OrientedBox): [Point, Point, Point, Point]`
  - `obbIntersects(a: OrientedBox, b: OrientedBox, pad?: number): boolean`
  - `measureLabelObb(text: string, x: number, y: number, anchor: 'start' | 'middle' | 'end', fontSize: number, angleDeg?: number): OrientedBox`

- [ ] **Step 1: Write failing test in `tests/hex-lattice.test.ts`**

Add imports to `tests/hex-lattice.test.ts`:
```ts
import {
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
```
Append test inside `describe('60-deg Tullegrond Lattice Geometry', ...)`:
```ts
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
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/hex-lattice.test.ts`
Expected: FAIL (`obbCorners`, `obbIntersects`, `measureLabelObb` not exported).

- [ ] **Step 3: Implement `OrientedBox`, `obbCorners`, `obbIntersects`, and `measureLabelObb` in `src/ui/graph/hex-lace/lattice.ts`**

Append to `src/ui/graph/hex-lace/lattice.ts`:
```ts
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
  const aPadded: OrientedBox = { ...a, halfW: a.halfW + pad * 0.5, halfH: a.halfH + pad * 0.5 };
  const bPadded: OrientedBox = { ...b, halfW: b.halfW + pad * 0.5, halfH: b.halfH + pad * 0.5 };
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
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-lattice.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/lattice.ts tests/hex-lattice.test.ts
git commit -m "feat(hex-lace): add 2D SAT OBB intersection and label measurement primitives"
```

---

### Task 3: Deterministic Collision-Free Label Placer (`src/ui/graph/hex-lace/label-placer.ts`)

**Files:**
- Create: `src/ui/graph/hex-lace/label-placer.ts`
- Create: `tests/hex-label-placer.test.ts`

**Interfaces:**
- Consumes: `HEX_GRID_TOKENS` (`./tokens`), `Point`, `CompassDir`, `HexNormalDir`, `OrientedBox`, `obbIntersects`, `measureLabelObb` (`./lattice`)
- Produces in `src/ui/graph/hex-lace/label-placer.ts`:
  - `PlacedLabelBox { kind: 'node' | 'edge' | 'zone'; id: string; box: OrientedBox }`
  - `LabelPlacerNode`, `LabelPlacerEdge`, `LabelPlacerZone`
  - `resolveNonOverlappingLabels(nodes, edges, zones, options): { labelBoxes: PlacedLabelBox[] }`

- [ ] **Step 1: Write failing test `tests/hex-label-placer.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { resolveNonOverlappingLabels } from '../src/ui/graph/hex-lace/label-placer';
import { obbIntersects } from '../src/ui/graph/hex-lace/lattice';

describe('Hex-Lace Collision-Free Label Placer', () => {
  it('resolves overlapping candidate labels for hub, edge, station, and zone without OBB collisions', () => {
    const nodes = [
      {
        id: 'https://example.org/seed',
        label: 'seed-dataset',
        x: 0,
        y: 0,
        isSeed: true,
        style: 'hub' as const,
        preferredDir: 'S' as const,
        labelOffset: [0, 41] as [number, number],
        labelAnchor: 'middle' as const
      },
      {
        id: 'https://example.org/a',
        label: 'profile-spec',
        x: 180,
        y: 0,
        isSeed: false,
        style: 'normal' as const,
        preferredDir: 'E' as const,
        labelOffset: [30, 4] as [number, number],
        labelAnchor: 'start' as const
      },
      {
        id: 'https://example.org/b',
        label: 'profile-desc',
        x: 180,
        y: 39,
        isSeed: false,
        style: 'normal' as const,
        preferredDir: 'E' as const,
        labelOffset: [30, 4] as [number, number],
        labelAnchor: 'start' as const
      }
    ];

    const edges = [
      {
        id: 'e1',
        labelText: 'rel=profile',
        spans: [[[26, 0], [161.5, 0]] as [[number, number], [number, number]]],
        perpSign: 1,
        labelPos: [95, 10] as [number, number],
        labelAngle: 0
      },
      {
        id: 'e2',
        labelText: 'rel=type',
        spans: [[[26, 5], [161.5, 36]] as [[number, number], [number, number]]],
        perpSign: -1,
        labelPos: [95, 10] as [number, number],
        labelAngle: 15
      }
    ];

    const zones = [
      {
        id: 'zone-PT-01',
        label: 'RT-P01 · PROFILE CONFORMITY',
        points: [[140, -35], [220, -35], [240, 20], [220, 75], [140, 75], [120, 20]] as Array<[number, number]>,
        preferredDir: 'E' as const,
        edgeMap: {
          E: [[220, -35], [240, 20]] as [[number, number], [number, number]],
          NE: [[140, -35], [220, -35]] as [[number, number], [number, number]],
          SE: [[220, 75], [140, 75]] as [[number, number], [number, number]]
        },
        labelPos: [230, 0] as [number, number],
        labelAngle: 0,
        labelAnchor: 'middle' as const
      }
    ];

    const { labelBoxes } = resolveNonOverlappingLabels(nodes, edges, zones);
    expect(labelBoxes).toHaveLength(6);

    for (let i = 0; i < labelBoxes.length; i++) {
      for (let j = i + 1; j < labelBoxes.length; j++) {
        expect(obbIntersects(labelBoxes[i].box, labelBoxes[j].box, 0)).toBe(false);
      }
    }
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/hex-label-placer.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/ui/graph/hex-lace/label-placer.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-label-placer.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/label-placer.ts tests/hex-label-placer.test.ts
git commit -m "feat(hex-lace): add deterministic 4-pass SAT OBB collision-free label placer"
```

---

### Task 4: Stable RT-Pattern Subgroup Layout Planner (`src/ui/graph/hex-lace/topology-layout.ts`)

**Files:**
- Modify: `src/ui/graph/hex-lace/topology-layout.ts:1-622`
- Modify: `tests/hex-topology-layout.test.ts:1-213`
- Modify: `tests/hex-label-placer.test.ts`

**Interfaces:**
- Consumes: `PATTERN_GROUP_ORDER`, `PATTERN_GROUPS`, `PatternGroupKey`, `resolvePrimaryPatternGroup`, `resolveLinkFamily`, `HEX_GRID_TOKENS`, `LINK_FAMILIES`, `LinkFamilyKey`, `EdgeStyleKey` (`./tokens`); `StationType`, `inferStationType` (`./icons`); `Point`, `CompassDir`, `HexNormalDir`, `OrientedBox`, `obbCorners`, `obbIntersects`, `hexToPx`, `stepCompass`, `slotOffsets`, `offsetPolyline`, `trimPolylineToHexes`, `buildFilletedPath`, `computeHexHullZone` (`./lattice`); `PlacedLabelBox`, `resolveNonOverlappingLabels` (`./label-placer`).
- Produces in `src/ui/graph/hex-lace/topology-layout.ts`:
  - `HexStationNode` (adds `patternKey: PatternGroupKey | 'hub'`, `preferredDir: CompassDir`)
  - `HexTransitEdge` (adds `patternKey: PatternGroupKey`, `perpSign: number`)
  - `HexZone` (adds `patternKey: PatternGroupKey`)
  - `HexPatternSummary { patternKey: PatternGroupKey; rtCode: string; label: string; accentFamily: LinkFamilyKey; count: number; missingCount: number }`
  - `HexTopologyOptions { showMissingLinks?: boolean; showNonRtLinks?: boolean; report?: DiagnosticReport; deducedPatternId?: string; activePatternId?: string; activeFamilyFilter?: string | null; provenanceHistory?: RelationProvenance[] }` (`activePatternId` accepted for caller signature compatibility and explicitly ignored!)
  - `HexTopologyLayout` (adds `activePatterns: HexPatternSummary[]`, `labelBoxes: PlacedLabelBox[]`)

- [ ] **Step 1: Write failing tests in `tests/hex-topology-layout.test.ts` and `tests/hex-label-placer.test.ts`**

Update `tests/hex-topology-layout.test.ts`:
- Replace the old family-zone assertions in Test 1 with RT-pattern subgroup assertions (`PT-01` and `PT-04`, `activePatterns`).
- Update Test 2 (`showNonRtLinks`) to assert `zone.patternKey === 'OTHER'`.
- Update Test 4 (`high-fanout` + `missing gaps`) to pass `deducedPatternId: 'PT-01'` and check `ghostProfile?.patternKey === 'PT-01'` and `layout.zones.some(z => z.patternKey === 'PT-01')`.
- Update Test 8 (`activeFamilies`) to also check `layout.activePatterns.map(p => p.patternKey)` contains `'PT-04'`.
- Add two new tests at the bottom of `tests/hex-topology-layout.test.ts`:
  1. `defaults 0-link fresh URIs to PT-01 and PT-04 subgroups and includes deducedPatternId when provided`
  2. `keeps nodes, edges, zones, and coordinates 100% immutable when activePatternId changes`

```ts
  it('defaults 0-link fresh URIs to PT-01 and PT-04 subgroups and includes deducedPatternId', () => {
    const emptyReport = evaluateHealthAndGaps('https://example.org/fresh', []);
    const baseline = buildHexTopologyLayout('https://example.org/fresh', [], {
      showMissingLinks: true,
      report: emptyReport
    });
    expect(baseline.activePatterns.map(p => p.patternKey)).toEqual(['PT-01', 'PT-04']);
    expect(baseline.zones.map(z => z.patternKey)).toEqual(['PT-01', 'PT-04']);

    const withDeduced = buildHexTopologyLayout('https://example.org/api', [], {
      showMissingLinks: true,
      report: evaluateHealthAndGaps('https://example.org/api', []),
      deducedPatternId: 'PT-05'
    });
    expect(withDeduced.activePatterns.map(p => p.patternKey)).toContain('PT-05');
  });

  it('produces identical geometry regardless of activePatternId changes', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' }
    ];
    const report = evaluateHealthAndGaps('https://example.org/dataset', links);

    const layoutAll = buildHexTopologyLayout('https://example.org/dataset', links, {
      showMissingLinks: true,
      report,
      activePatternId: 'ALL'
    });
    const layoutPt01 = buildHexTopologyLayout('https://example.org/dataset', links, {
      showMissingLinks: true,
      report,
      activePatternId: 'PT-01'
    });
    const layoutPt09 = buildHexTopologyLayout('https://example.org/dataset', links, {
      showMissingLinks: true,
      report,
      activePatternId: 'PT-09'
    });

    expect(layoutPt01.nodes).toEqual(layoutAll.nodes);
    expect(layoutPt09.nodes).toEqual(layoutAll.nodes);
    expect(layoutPt01.edges).toEqual(layoutAll.edges);
    expect(layoutPt09.edges).toEqual(layoutAll.edges);
    expect(layoutPt01.zones).toEqual(layoutAll.zones);
    expect(layoutPt09.zones).toEqual(layoutAll.zones);
  });
```

Append the **Zero-Overlap Invariant** suite to `tests/hex-label-placer.test.ts`:
```ts
import { buildHexTopologyLayout } from '../src/ui/graph/hex-lace/topology-layout';
import { evaluateHealthAndGaps } from '../src/core/triage/diagnostics';
import { DiscoveredLink } from '../src/core/wrx/types';
import { HEX_GRID_TOKENS } from '../src/ui/graph/hex-lace/tokens';

function assertZeroOverlaps(seedUri: string, links: DiscoveredLink[], showMissingLinks = true, showNonRtLinks = false) {
  const report = evaluateHealthAndGaps(seedUri, links);
  const layout = buildHexTopologyLayout(seedUri, links, {
    showMissingLinks,
    showNonRtLinks,
    report
  });

  const boxes = layout.labelBoxes.map(b => b.box);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(obbIntersects(boxes[i], boxes[j], 0)).toBe(false);
    }
    for (const node of layout.nodes) {
      const r = node.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
      const hexObs = { cx: node.x, cy: node.y, halfW: r + 4, halfH: r + 4, angleDeg: 0 };
      expect(obbIntersects(boxes[i], hexObs, 0)).toBe(false);
    }
  }
}

describe('Hex-Lace Zero-Overlap Invariant Across Real Scenarios', () => {
  it('enforces zero label-vs-label and label-vs-hex overlaps across dense and multi-pattern graphs', () => {
    // 1. 0-link fresh URI baseline
    assertZeroOverlaps('https://example.org/fresh-resource', [], true, false);

    // 2. 2-pattern bidirectional RT-P01 + RT-P04
    assertZeroOverlaps('https://example.org/ds', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/ds', rel: 'describes', anchor: 'https://example.org/meta.jsonld', source: 'linkset' },
      { target: 'https://doi.org/10.14284/123', rel: 'cite-as', source: 'link-header' }
    ]);

    // 3. All-9-patterns + Non-RT (10 subgroups simultaneously)
    assertZeroOverlaps('https://example.org/all-patterns', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/part-prof', rel: 'http://schema.org/hasPart', anchor: 'https://w3id.org/ro/crate/1.1', source: 'linkset' },
      { target: 'https://example.org/all.ttl', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/openapi.json', rel: 'service-desc', source: 'link-header' },
      { target: 'https://example.org/sitemap.xml', rel: 'sitemap', source: 'sitemap-xml' },
      { target: 'https://example.org/item/1', rel: 'item', source: 'linkset' },
      { target: 'https://example.org/linkset.json', rel: 'linkset', source: 'link-header' },
      { target: 'https://example.org/v2', rel: 'latest-version', source: 'link-header' },
      { target: 'https://example.org/app.css', rel: 'stylesheet', source: 'html-link' }
    ], false, true);

    // 4. High-fanout 8-item RT-P07 graph
    assertZeroOverlaps(
      'https://example.org/catalog',
      Array.from({ length: 8 }, (_, i) => ({
        target: `https://example.org/dataset/item-${i + 1}`,
        rel: 'item',
        source: 'linkset' as const
      })),
      false,
      false
    );
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/hex-topology-layout.test.ts tests/hex-label-placer.test.ts`
Expected: FAIL (`activePatterns`, `patternKey`, `labelBoxes` not implemented yet; `activePatternId` still mutates layout).

- [ ] **Step 3: Refactor `src/ui/graph/hex-lace/topology-layout.ts`**

Write the complete refactored `src/ui/graph/hex-lace/topology-layout.ts`:
```ts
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
  OrientedBox,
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
        missingEntries.push({
          rel,
          patternKey: owner === 'OTHER' ? patKey : owner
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

  function reserveCell(startCol: number, startRow: number, dir: CompassDir, preferredRadius: number): [number, number] {
    const perp = perpCompassStep(dir);
    const lateralSteps = [0, 3, -3, 6, -6, 9, -9];
    for (let ring = 0; ring < 8; ring++) {
      const dist = preferredRadius + ring * 2;
      for (const lat of lateralSteps) {
        let [c, r] = stepCompass(startCol, startRow, dir, dist);
        if (lat !== 0) {
          [c, r] = stepCompass(c, r, perp, lat);
        }
        const key = `${Math.round(c * 10)},${Math.round(r * 10)}`;
        if (!occupied.has(key)) {
          occupied.add(key);
          return [c, r];
        }
      }
    }
    const [fc, fr] = stepCompass(startCol, startRow, dir, preferredRadius + 16);
    occupied.add(`${Math.round(fc * 10)},${Math.round(fr * 10)}`);
    return [fc, fr];
  }

  // 6. Place direct target nodes per relevant RT-Pattern subgroup (base step 4, overflow step 7)
  populatedPatterns.forEach((pk, patIdx) => {
    const items = patternBuckets.get(pk) || [];
    const dir = patternSector.get(pk) || 'E';
    const baseDist = patIdx >= 6 ? 7 : 4;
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
      pts.push([x, y]);
    });

    zoneMembers.set(pk, pts);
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
        const targetPatternKey =
          it.patternKey !== 'OTHER'
            ? it.patternKey
            : parent.patternKey === 'hub'
              ? it.patternKey
              : parent.patternKey;
        const zoneKey = parent.patternKey === 'hub' ? it.patternKey : parent.patternKey;
        const dir = patternSector.get(zoneKey) || patternSector.get(it.patternKey) || 'E';
        const [col, row] = reserveCell(parent.col, parent.row, dir, 3);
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
          patternKey: targetPatternKey,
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
    const { points, edgeMap } = computeHexHullZone(pts, gridR, 0.95);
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
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/hex-topology-layout.test.ts tests/hex-label-placer.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/topology-layout.ts tests/hex-topology-layout.test.ts tests/hex-label-placer.test.ts
git commit -m "feat(hex-lace): switch to stable RT-pattern subgroups and integrate SAT label placer"
```

---

### Task 5: Decoupled Highlighting Renderer, RT-Pattern Legend Panel & Compatibility Facade

**Files:**
- Modify: `src/ui/graph/hex-lace/renderer.ts:1-280`
- Modify: `src/ui/graph/renderer.ts:1-85`
- Modify: `src/ui/components/graph-panel.ts:1-262`
- Modify: `tests/hex-renderer.test.ts`, `tests/graph.test.ts`, `tests/graph-ghost-links.test.ts`

**Interfaces:**
- Consumes: `PATTERN_GROUPS`, `PatternGroupKey`, `getRelationsForPattern`, `LINK_FAMILIES`, `SURFACE_TOKENS`, `EDGE_STYLES`, `HEX_GRID_TOKENS`, `HexTheme`, `resolveLinkFamily`, `RT_RELS` from `./tokens`; `buildHexTopologyLayout`, `HexTopologyLayout` from `./topology-layout`.
- Produces:
  - `HexRenderOptions.highlightedPatternKey?: PatternGroupKey | null` (in `hex-lace/renderer.ts`)
  - `GraphBuildOptions.deducedPatternId?: string`, `GraphEdge.patternKey: PatternGroupKey` (in `src/ui/graph/renderer.ts`)
  - RT-Pattern legend pills (`[data-legend-pattern]`) + decoupled pattern highlighting in `src/ui/components/graph-panel.ts`.

- [ ] **Step 1: Write failing tests in `tests/hex-renderer.test.ts`, `tests/graph.test.ts`, and `tests/graph-ghost-links.test.ts`**

Update `tests/hex-renderer.test.ts`:
- Replace `activePatternId: 'PT-01'` with `deducedPatternId: 'PT-01'` (or keep and also add a test for `highlightedPatternKey` shared-relation illumination + absent-pattern non-dimming):
```ts
  it('highlights matching pattern zone and shared relations without dimming when highlighted pattern is absent', () => {
    const container = document.createElement('div');
    const links = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' as const },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' as const },
      { target: 'https://example.org/api/openapi.json', rel: 'service-desc', source: 'link-header' as const }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    // Highlight PT-01: PT-01 zone + describedby (shared by PT-01) stay at opacity 1; PT-05 dims
    const svgPt01 = renderHexLaceGraph(container, layout, {}, { highlightedPatternKey: 'PT-01' });
    expect(svgPt01.querySelector('[data-zone-pattern="PT-01"]')?.getAttribute('opacity')).toBe('1');
    expect(svgPt01.querySelector('[data-zone-pattern="PT-01"] .zone-highlighted')).not.toBeNull();
    expect(svgPt01.querySelector('[data-zone-pattern="PT-05"]')?.getAttribute('opacity')).toBe('0.3');
    expect(svgPt01.querySelector('[data-rel="describedby"]')?.getAttribute('opacity')).toBe('1');
    expect(svgPt01.querySelector('[data-rel="service-desc"]')?.getAttribute('opacity')).toBe('0.22');

    // Absent pattern PT-09: nothing dims
    const svgAbsent = renderHexLaceGraph(container, layout, {}, { highlightedPatternKey: 'PT-09' });
    expect(svgAbsent.querySelector('[data-zone-pattern="PT-05"]')?.getAttribute('opacity')).toBe('1');
  });
```

Update `tests/graph.test.ts`:
- Update lines 69–83 from `[data-legend-family="..."]` to `[data-legend-pattern="OTHER"]` and `[data-legend-pattern="PT-01"]`.
- Add test confirming changing `store.setActivePatternId('PT-09')` does NOT move any `[data-node-id]` coordinates, while clicking `[data-legend-pattern="PT-01"]` toggles `aria-pressed`:
```ts
  it('keeps graph node coordinates identical when activePatternId changes in triage store', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'profile', 'https://w3id.org/ro/crate/1.1', 'HUMAN');
    store.answerQuestionWithProvenance('q2', 'describedby', 'https://example.org/meta.jsonld', 'HUMAN');

    const panel = createGraphPanel(store);
    const getPos = (id: string) =>
      panel.querySelector(`[data-node-id="${id}"]`)?.getAttribute('transform');

    const initialProfilePos = getPos('https://w3id.org/ro/crate/1.1');
    const initialMetaPos = getPos('https://example.org/meta.jsonld');

    store.setActivePatternId('PT-09');
    expect(getPos('https://w3id.org/ro/crate/1.1')).toBe(initialProfilePos);
    expect(getPos('https://example.org/meta.jsonld')).toBe(initialMetaPos);
  });
```

Update `tests/graph-ghost-links.test.ts`:
- In test 2 (line 29): note `PT-04` is active from `describedby`, and `PT-01` (`deducedPatternId: 'PT-01'`) projects `ghost-profile`.
- In test 3 (line 49): pass `deducedPatternId: 'PT-05'` alongside `activePatternId: 'PT-05'` (since `PT-05` has 0 discovered links on that URI, `deducedPatternId` tells the layout `PT-05` is relevant to this API URI!).

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/hex-renderer.test.ts tests/graph.test.ts tests/graph-ghost-links.test.ts`
Expected: FAIL (`data-zone-pattern`, `data-legend-pattern`, `deducedPatternId` not implemented yet).

- [ ] **Step 3: Update `src/ui/graph/hex-lace/renderer.ts`, `src/ui/graph/renderer.ts`, and `src/ui/components/graph-panel.ts`**

1. In `src/ui/graph/hex-lace/renderer.ts`:
   - Import `PatternGroupKey`, `getRelationsForPattern` from `./tokens`.
   - Update `HexRenderOptions`:
     ```ts
     export interface HexRenderOptions {
       theme?: HexTheme;
       selectedNodeId?: string | null;
       highlightedPatternKey?: PatternGroupKey | 'ALL' | null;
     }
     ```
   - In `buildCss`: add `.zone-box.zone-highlighted { stroke-opacity: 0.55; stroke-width: 1.85; }`.
   - Inside `renderHexLaceGraph`:
     ```ts
     const rawHighlight = options.highlightedPatternKey || null;
     const hasActiveHighlight =
       !!rawHighlight &&
       rawHighlight !== 'ALL' &&
       layout.zones.some(z => z.patternKey === rawHighlight);
     const sharedRels = hasActiveHighlight ? getRelationsForPattern(rawHighlight!) : new Set<string>();
     const edgeHighlighted = (edge: HexTransitEdge) =>
       !hasActiveHighlight || edge.patternKey === rawHighlight || sharedRels.has(edge.rel.toLowerCase());
     ```
   - On L0 zone groups:
     - `const isZoneHighlighted = hasActiveHighlight && z.patternKey === rawHighlight;`
     - `const dimmed = hasActiveHighlight && !isZoneHighlighted;`
     - Set `'data-zone-pattern': z.patternKey`, `'data-zone-family': z.familyKey`, `opacity: dimmed ? '0.3' : '1'`, and `class: isZoneHighlighted ? 'zone-box zone-highlighted' : 'zone-box'`.
   - On L2 edge groups & L4 edge labels:
     - `const dimmed = hasActiveHighlight && !edgeHighlighted(edge);`
     - `opacity: dimmed ? '0.22' : '1'` on edge group, `dimmed ? '0.22' : fmt(st.label_opacity)` on label.
   - On L3 station nodes & L4 node URI labels:
     - `const nodeHighlighted = !hasActiveHighlight || !!node.isSeed || node.patternKey === rawHighlight || layout.edges.some(e => (e.source === node.id || e.target === node.id) && edgeHighlighted(e));`
     - `const dimmed = hasActiveHighlight && !nodeHighlighted;`
     - `opacity: dimmed ? '0.28' : '1'`.

2. In `src/ui/graph/renderer.ts`:
   - Import `PatternGroupKey` from `./hex-lace/tokens`.
   - Add `patternKey: PatternGroupKey` to `GraphEdge`, `deducedPatternId?: string` to `GraphBuildOptions`, and forward `deducedPatternId: options?.deducedPatternId` in `buildHexTopologyLayout(...)`.

3. In `src/ui/components/graph-panel.ts`:
   - Import `LINK_FAMILIES`, `HexTheme`, `PatternGroupKey` from `../graph/hex-lace/tokens`.
   - Replace `let activeFamilyFilter: string | null = null;` with `let manualPatternFilter: PatternGroupKey | 'NONE' | null = null;` and `let lastActivePatternId = '';`.
   - Pass `deducedPatternId: state.intakeSummary?.recommendedPatternId` (and NOT `state.activePatternId`) into `buildHexTopologyLayout`.
   - Reset `manualPatternFilter = null` when `seedUri` changes OR when `state.activePatternId !== lastActivePatternId` (and update `lastActivePatternId = state.activePatternId`). Also reset `manualPatternFilter = null` if `manualPatternFilter && manualPatternFilter !== 'NONE' && !layout.activePatterns.some(p => p.patternKey === manualPatternFilter)`.
   - Compute `effectiveHighlight`:
     ```ts
     const storeHighlight =
       state.activePatternId && state.activePatternId !== 'ALL'
         ? (state.activePatternId as PatternGroupKey)
         : null;
     const effectiveHighlight: PatternGroupKey | null =
       manualPatternFilter === 'NONE' ? null : manualPatternFilter || storeHighlight;
     ```
   - Toolbar stats pill: `${totalDeclared} links · ${layout.activePatterns.length} patterns`.
   - Legend bar (`#graph-legend-bar`):
     ```ts
        ${layout.activePatterns.length > 0 ? layout.activePatterns.map(pat => {
          const color = LINK_FAMILIES[pat.accentFamily][theme];
          const isActive = effectiveHighlight === pat.patternKey;
          return `
            <button class="legend-family-pill ${isActive ? 'active' : ''}" data-legend-pattern="${pat.patternKey}" aria-pressed="${isActive}" title="Click to isolate ${escapeHtml(pat.rtCode)} (${escapeHtml(pat.label)})">
              <span class="legend-swatch" style="background: ${color};"></span>
              <span class="legend-name">${escapeHtml(pat.rtCode)} · ${escapeHtml(pat.label)}</span>
              <span class="legend-count tabular-numbers">${pat.count}${pat.missingCount > 0 ? `+${pat.missingCount}?` : ''}</span>
            </button>
          `;
        }).join('') : `<span class="legend-empty-hint">Enter a seed URI or prescribe relations to populate RT-Pattern zones.</span>`}
     ```
   - Legend pill click handler:
     ```ts
     panel.querySelectorAll('.legend-family-pill').forEach(pill => {
       pill.addEventListener('click', () => {
         const pk = pill.getAttribute('data-legend-pattern') as PatternGroupKey | null;
         if (!pk) return;
         manualPatternFilter = effectiveHighlight === pk ? (storeHighlight ? 'NONE' : null) : pk;
         render();
       });
     });
     ```
   - Pass `highlightedPatternKey: effectiveHighlight` to `renderHexLaceGraph`.

- [ ] **Step 4: Run full test suite and production build**

Run: `npm test; if ($LASTEXITCODE -eq 0) { npm run build }`
Expected: ALL Vitest suites PASS and `npm run build` exits with code 0.

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/renderer.ts src/ui/graph/renderer.ts src/ui/components/graph-panel.ts tests/hex-renderer.test.ts tests/graph.test.ts tests/graph-ghost-links.test.ts
git commit -m "feat(graph): render RT-pattern legend pills and decoupled zone highlighting"
```

---

## Self-Review Check

1. **Spec coverage:**
   - Canonical primary RT-Pattern ownership (`PATTERN_GROUPS`, `resolvePrimaryPatternGroup`, `getRelationsForPattern`) -> Task 1.
   - 2D SAT OBB primitives (`OrientedBox`, `obbCorners`, `obbIntersects`, `measureLabelObb`) -> Task 2.
   - Deterministic 4-pass collision-free label placer (`label-placer.ts`) + zero-overlap invariant suite -> Tasks 3 & 4.
   - Relevant RT-Pattern resolution (`resolveRelevantPatterns`), 0-link `PT-01`/`PT-04` baseline, `activePatternId` layout immutability, wider corridor/fanout spacing -> Task 4.
   - Decoupled renderer highlighting (`highlightedPatternKey`, shared relations, non-dimming when absent) + RT-Pattern legend pills -> Task 5.
2. **Placeholder scan:** No `TBD`, `TODO`, or omitted steps.
3. **Type consistency:** `PatternGroupKey`, `PATTERN_GROUPS`, `PATTERN_GROUP_ORDER`, `resolvePrimaryPatternGroup`, `getRelationsForPattern`, `OrientedBox`, `obbCorners`, `obbIntersects`, `measureLabelObb`, `resolveNonOverlappingLabels`, `HexPatternSummary`, `deducedPatternId`, `highlightedPatternKey` match across every task.
