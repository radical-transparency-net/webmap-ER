# Hex-Metro Readability Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate hub edge crossings, duplicate/truncated/cryptic node labels, rotated diagonal text clutter, and cramped parallel tracks in the Hex-Lace graph topology by introducing canonical URI merging, smart multi-line labels, concentric pointy-top hexagonal hop rings (`Hop 1`–`Hop 3`), `60°` + `45°` snapped trunk-and-branch/bypass routing, unified RT-Pattern metro colors, horizontal `rel=...` bundle pills, horizontal `RT-Pxx` headers, and an enlarged Interchange Hub.

**Architecture:** The 6-stage pipeline extends [tokens.ts](src/ui/graph/hex-lace/tokens.ts) and [lattice.ts](src/ui/graph/hex-lace/lattice.ts) with WCAG-AA+ pattern palettes, concentric hex perimeter projection, and `60°/45°` trunk/bypass routing; extracts canonical URI normalization and smart multi-line formatting into [uri-labels.ts](src/ui/graph/hex-lace/uri-labels.ts); upgrades [label-placer.ts](src/ui/graph/hex-lace/label-placer.ts) into an all-horizontal 4-pass SAT OBB solver; rebuilds [topology-layout.ts](src/ui/graph/hex-lace/topology-layout.ts) around BFS hop rings, proportional pattern sectors, and per-`rel` sub-wedges; and renders the metro hierarchy cleanly in [renderer.ts](src/ui/graph/hex-lace/renderer.ts) and [graph-panel.ts](src/ui/components/graph-panel.ts).

**Tech Stack:** TypeScript (`strict: true`), SVG DOM, CSS custom properties, Vite 6, Vitest + `happy-dom`. Zero external runtime dependencies.

**Spec:** [docs/superpowers/specs/2026-12-09-hex-metro-readability-overhaul-design.md](docs/superpowers/specs/2026-12-09-hex-metro-readability-overhaul-design.md)

## Global Constraints

- **Zero Emojis:** Never add Unicode emoji characters in UI strings, badges, pills, tooltips, or source files.
- **Zero External Runtime Dependencies:** `package.json` `dependencies` must remain empty.
- **Layout Invariance & Persistence:** Changing `activePatternId` (both in memory and across URL fragment reloads via `deducedPatternId`) MUST NOT change any node coordinates, edges, bundles, or L0 zones in `buildHexTopologyLayout`.
- **Non-Overlap & Disjoint Zones:** Every placed horizontal pill, 2-line station label, seed hub pill, and two-part zone header MUST have `obbIntersects(..., 0) === false` pairwise and against station hexes (`r + 6`), and all L0 zone polygons MUST be pairwise disjoint.
- **Accessibility & Theme Parity:** Pattern colors must meet WCAG AA (`>= 4.5:1` on `#ffffff` light and `#0b1c30` dark backgrounds; cap text `onAccent` `>= 4.5:1` on pattern cap fill), retain `aria-pressed`, `:focus-visible`, and keyboard focus restoration.
- **PowerShell 5.1 Shell Hygiene:** Run commands using `;` (never `&&` or `||`) and execute tests inside the active isolated worktree.

---

### Task 1: RT-Pattern Metro-Line Palette & Visual Rhythm Tokens

**Files:**
- Modify: `src/ui/graph/hex-lace/tokens.ts:19-28,247-392`
- Test: `tests/hex-tokens.test.ts`

**Interfaces:**
- Consumes: `getPatternById` (`../../../core/rt/patterns`), `LinkFamilyKey` (`./tokens`)
- Produces in `src/ui/graph/hex-lace/tokens.ts`:
  - Updated `HEX_GRID_TOKENS`: `{ r: 26.0, node_r: 18.5, hub_r: 26.0, hub_outer_r: 34.0, lane_step: 13.5, fillet_r: 16.0, chevron_step: 45.0 }`
  - `PatternGroupDef` extended with `headerLabel: string`, `color: { light: string; dark: string }`, `onAccent: { light: string; dark: string }`
  - `getPatternColor(key: PatternGroupKey, theme: HexTheme): string`
  - `getPatternOnAccent(key: PatternGroupKey, theme: HexTheme): string`

- [ ] **Step 1: Write the failing test in `tests/hex-tokens.test.ts`**

Update [tests/hex-tokens.test.ts](tests/hex-tokens.test.ts) lines 17–31 and append WCAG metro-line palette checks at the end:

```ts
  it('matches upgraded metro-rhythm grid and surface tokens', () => {
    expect(HEX_GRID_TOKENS.r).toBe(26.0);
    expect(HEX_GRID_TOKENS.node_r).toBe(18.5);
    expect(HEX_GRID_TOKENS.hub_r).toBe(26.0);
    expect(HEX_GRID_TOKENS.hub_outer_r).toBe(34.0);
    expect(HEX_GRID_TOKENS.lane_step).toBe(13.5);
    expect(HEX_GRID_TOKENS.fillet_r).toBe(16.0);
    expect(HEX_GRID_TOKENS.chevron_step).toBe(45.0);
    expect(SURFACE_TOKENS.light.bg).toBe('#ffffff');
    expect(SURFACE_TOKENS.light.ink).toBe('#0b1c30');
    expect(SURFACE_TOKENS.dark.bg).toBe('#0b1c30');
    expect(SURFACE_TOKENS.dark.ink).toBe('#eef4ff');
    expect(Object.keys(EDGE_STYLES)).toEqual(['declared', 'inferred', 'transport', 'deprecated']);
  });
```

And append this test inside `describe(...)`:

```ts
  it('assigns distinct WCAG-AA+ metro-line colors and inverse cap text per RT-Pattern', async () => {
    const { getPatternColor, getPatternOnAccent } = await import('../src/ui/graph/hex-lace/tokens');
    const relLum = (hex: string): number => {
      const nums = [1, 3, 5].map(i => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * nums[0] + 0.7152 * nums[1] + 0.0722 * nums[2];
    };
    const contrast = (a: string, b: string): number => {
      const l1 = Math.max(relLum(a), relLum(b));
      const l2 = Math.min(relLum(a), relLum(b));
      return (l1 + 0.05) / (l2 + 0.05);
    };

    const lightColors = PATTERN_GROUP_ORDER.map(k => getPatternColor(k, 'light'));
    const darkColors = PATTERN_GROUP_ORDER.map(k => getPatternColor(k, 'dark'));
    expect(new Set(lightColors).size).toBe(10);
    expect(new Set(darkColors).size).toBe(10);

    for (const k of PATTERN_GROUP_ORDER) {
      expect(PATTERN_GROUPS[k].headerLabel.length).toBeGreaterThan(2);
      const cLight = getPatternColor(k, 'light');
      const onLight = getPatternOnAccent(k, 'light');
      expect(contrast(cLight, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(cLight, onLight)).toBeGreaterThanOrEqual(4.5);

      const cDark = getPatternColor(k, 'dark');
      const onDark = getPatternOnAccent(k, 'dark');
      expect(contrast(cDark, '#0b1c30')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(cDark, onDark)).toBeGreaterThanOrEqual(4.5);
    }
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/hex-tokens.test.ts`
Expected: FAIL (`expected 21.5 to be 26` and `getPatternColor is not a function`).

- [ ] **Step 3: Implement tokens in `src/ui/graph/hex-lace/tokens.ts`**

Update `HEX_GRID_TOKENS`, `PatternGroupDef`, `PATTERN_GROUPS`, and add `getPatternColor` / `getPatternOnAccent`:

```ts
export const HEX_GRID_TOKENS = {
  r: 26.0,
  node_r: 18.5,
  hub_r: 26.0,
  hub_outer_r: 34.0,
  lane_step: 13.5,
  fillet_r: 16.0,
  chevron_step: 45.0
} as const;
```

And update `PatternGroupDef` + `PATTERN_GROUPS`:

```ts
export interface PatternGroupDef {
  key: PatternGroupKey;
  rtCode: string;
  label: string;
  headerLabel: string;
  shortLabel: string;
  accentFamily: LinkFamilyKey;
  color: { light: string; dark: string };
  onAccent: { light: string; dark: string };
}

export const PATTERN_GROUPS: Record<PatternGroupKey, PatternGroupDef> = {
  'PT-01': {
    key: 'PT-01',
    rtCode: 'RT-P01',
    label: 'Profile Conformity',
    headerLabel: 'Profiles',
    shortLabel: 'RT-P01 · PROFILE CONFORMITY',
    accentFamily: 'conformity',
    color: { light: '#1d4ed8', dark: '#60a5fa' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-02': {
    key: 'PT-02',
    rtCode: 'RT-P02',
    label: 'Profile Composition',
    headerLabel: 'Composition',
    shortLabel: 'RT-P02 · PROFILE COMPOSITION',
    accentFamily: 'conformity',
    color: { light: '#6d28d9', dark: '#a78bfa' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-03': {
    key: 'PT-03',
    rtCode: 'RT-P03',
    label: 'Content Negotiation',
    headerLabel: 'Content Neg.',
    shortLabel: 'RT-P03 · CONTENT NEGOTIATION',
    accentFamily: 'conneg',
    color: { light: '#0e7490', dark: '#22d3ee' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-04': {
    key: 'PT-04',
    rtCode: 'RT-P04',
    label: 'Direct Metadata',
    headerLabel: 'Metadata',
    shortLabel: 'RT-P04 · DIRECT METADATA',
    accentFamily: 'description',
    color: { light: '#047857', dark: '#34d399' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-05': {
    key: 'PT-05',
    rtCode: 'RT-P05',
    label: 'Subsetting API',
    headerLabel: 'Subsetting API',
    shortLabel: 'RT-P05 · SUBSETTING API',
    accentFamily: 'description',
    color: { light: '#b45309', dark: '#fbbf24' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-06': {
    key: 'PT-06',
    rtCode: 'RT-P06',
    label: 'Hostwide Discovery',
    headerLabel: 'Discovery',
    shortLabel: 'RT-P06 · HOSTWIDE DISCOVERY',
    accentFamily: 'transport',
    color: { light: '#a21caf', dark: '#e879f9' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-07': {
    key: 'PT-07',
    rtCode: 'RT-P07',
    label: 'Catalog Assistance',
    headerLabel: 'Catalog',
    shortLabel: 'RT-P07 · CATALOG ASSISTANCE',
    accentFamily: 'structure',
    color: { light: '#c2410c', dark: '#fb923c' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-08': {
    key: 'PT-08',
    rtCode: 'RT-P08',
    label: 'Large Linksets',
    headerLabel: 'Linksets',
    shortLabel: 'RT-P08 · LARGE LINKSETS',
    accentFamily: 'discovery',
    color: { light: '#0f766e', dark: '#2dd4bf' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-09': {
    key: 'PT-09',
    rtCode: 'RT-P09',
    label: 'Release Linking',
    headerLabel: 'Releases',
    shortLabel: 'RT-P09 · RELEASE LINKING',
    accentFamily: 'lifecycle',
    color: { light: '#be123c', dark: '#fb7185' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  OTHER: {
    key: 'OTHER',
    rtCode: 'OTHER',
    label: 'Other Relations',
    headerLabel: 'Other Links',
    shortLabel: 'OTHER RELATIONS',
    accentFamily: 'other',
    color: { light: '#475569', dark: '#94a3b8' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  }
};
```

And append at bottom of `src/ui/graph/hex-lace/tokens.ts`:

```ts
/** Return the WCAG-checked stroke/fill color for an RT-Pattern metro line. */
export function getPatternColor(key: PatternGroupKey, theme: HexTheme): string {
  return (PATTERN_GROUPS[key] || PATTERN_GROUPS.OTHER).color[theme];
}

/** Return the accessible foreground text color rendered inside a solid RT-Pattern badge cap. */
export function getPatternOnAccent(key: PatternGroupKey, theme: HexTheme): string {
  return (PATTERN_GROUPS[key] || PATTERN_GROUPS.OTHER).onAccent[theme];
}
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/hex-tokens.test.ts`
Expected: PASS (5 tests in `tests/hex-tokens.test.ts`). Note: if `tests/hex-label-placer.test.ts` or `tests/hex-topology-layout.test.ts` stay untouched in this task, verify `npx vitest run tests/hex-tokens.test.ts tests/hex-lattice.test.ts` passes cleanly.

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/tokens.ts tests/hex-tokens.test.ts; git commit -m "feat(hex-lace): add RT-pattern metro-line colors and wider rhythm tokens"
```

---

### Task 2: Concentric Hex Ring Geometry, 60°/45° Metro Routing & Pill/Multi-Line OBB Primitives

**Files:**
- Modify: `src/ui/graph/hex-lace/lattice.ts:450-491`
- Test: `tests/hex-lattice.test.ts`

**Interfaces:**
- Consumes: Existing `Point`, `OrientedBox`, `trimPolylineToHexes`, `buildFilletedPath`, `pointyHexVertices` (`src/ui/graph/hex-lace/lattice.ts`)
- Produces in `src/ui/graph/hex-lace/lattice.ts`:
  - `ALLOWED_METRO_BEARINGS_DEG: readonly number[]`
  - `hexRingPoint(angleRad: number, hexRadius: number): Point`
  - `pointyHexRingVertices(hexRadius: number): Point[]`
  - `snapMetroBearing(angleDeg: number): number`
  - `routeTrunkBranchPath(src: Point, tgt: Point, trunkDeg: number, branchDist: number, laneOffset: number, srcR: number, tgtR: number, filletR?: number): { d: string; spans: Array<[Point, Point]>; dockPoint: Point; trunkMid: Point; trunkDir: Point }`
  - `routeHexBypassPath(src: Point, tgt: Point, bypassRadius: number, laneOffset: number, srcR: number, tgtR: number, filletR?: number): { d: string; spans: Array<[Point, Point]>; dockPoint: Point; trunkMid: Point; trunkDir: Point }`
  - `measurePillObb(text: string, cx: number, cy: number, fontSize?: number, height?: number, padX?: number): OrientedBox`
  - `measureMultiLineObb(lines: string[], x: number, y: number, anchor: 'start' | 'middle' | 'end', fontSize?: number, lineHeight?: number): OrientedBox`
  - `obbIntersectsConvexPolygon(box: OrientedBox, poly: Point[], pad?: number): boolean`

- [ ] **Step 1: Write the failing test in `tests/hex-lattice.test.ts`**

Append the new test at the bottom of `describe(...)` in [tests/hex-lattice.test.ts](tests/hex-lattice.test.ts):

```ts
  it('computes pointy-top hex ring points, 60/45 snapped trunk/bypass routes, pill OBBs, and polygon SAT checks', async () => {
    const mod = await import('../src/ui/graph/hex-lace/lattice');

    // Pointy-top hex perimeter: horizontal rays (0 deg) land at flat vertical facet apothem = cos(30 deg) * R
    const pEast = mod.hexRingPoint(0, 200);
    expect(pEast[0]).toBeCloseTo(200 * Math.cos(Math.PI / 6), 4);
    expect(pEast[1]).toBeCloseTo(0, 4);

    // Vertex rays (30 deg) land at full circumradius = 200
    const pVertex = mod.hexRingPoint(Math.PI / 6, 200);
    expect(Math.hypot(pVertex[0], pVertex[1])).toBeCloseTo(200, 4);

    expect(mod.pointyHexRingVertices(200)).toHaveLength(6);

    // 60-deg and 45-deg skewed-X snapping
    expect(mod.snapMetroBearing(43)).toBe(45);
    expect(mod.snapMetroBearing(-58)).toBe(-60);
    expect(mod.snapMetroBearing(133)).toBe(135);

    // Trunk-and-branch routing preserves parallel lane separation & produces valid SVG path + trunk vectors
    const tgt: [number, number] = [240, 90];
    const laneA = mod.routeTrunkBranchPath([0, 0], tgt, 30, 110, -13.5, 34, 18.5, 16);
    const laneB = mod.routeTrunkBranchPath([0, 0], tgt, 30, 110, 13.5, 34, 18.5, 16);
    expect(laneA.d.startsWith('M ')).toBe(true);
    expect(laneA.spans.length).toBeGreaterThanOrEqual(1);
    expect(Math.hypot(laneA.trunkMid[0] - laneB.trunkMid[0], laneA.trunkMid[1] - laneB.trunkMid[1])).toBeGreaterThan(20);

    // Bypass routing routes around origin without slicing through center hub
    const bypass = mod.routeHexBypassPath([200, 40], [-200, -40], 140, 0, 18.5, 18.5, 16);
    expect(bypass.d.startsWith('M ')).toBe(true);
    for (const [s0, s1] of bypass.spans) {
      const mx = 0.5 * (s0[0] + s1[0]);
      const my = 0.5 * (s0[1] + s1[1]);
      expect(Math.hypot(mx, my)).toBeGreaterThan(60);
    }

    // Pill and multi-line OBB extents + convex polygon intersection
    const pill = mod.measurePillObb('rel=alternate x4', 100, 50, 10, 19, 16);
    expect(pill.halfW).toBeGreaterThan(35);
    expect(pill.halfH).toBeCloseTo(9.5, 4);

    const multi = mod.measureMultiLineObb(['·provenance', 'linkset.json'], 0, 0, 'start', 11, 14);
    expect(multi.halfH).toBeGreaterThan(12);
    expect(multi.cx).toBeGreaterThan(20);

    const tri: [number, number][] = [[0, 0], [60, 0], [30, 50]];
    expect(mod.obbIntersectsConvexPolygon({ cx: 30, cy: 20, halfW: 10, halfH: 10, angleDeg: 0 }, tri, 0)).toBe(true);
    expect(mod.obbIntersectsConvexPolygon({ cx: 120, cy: 20, halfW: 10, halfH: 10, angleDeg: 0 }, tri, 0)).toBe(false);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/hex-lattice.test.ts`
Expected: FAIL (`mod.hexRingPoint is not a function`).

- [ ] **Step 3: Implement primitives in `src/ui/graph/hex-lace/lattice.ts`**

Append these exports at the end of [src/ui/graph/hex-lace/lattice.ts](src/ui/graph/hex-lace/lattice.ts):

```ts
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
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-lattice.test.ts`
Expected: PASS (8 tests in `tests/hex-lattice.test.ts`).

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/lattice.ts tests/hex-lattice.test.ts; git commit -m "feat(hex-lace): add concentric hex ring, 60/45 routing, and pill OBB primitives"
```

---

### Task 3: Canonical URI Deduplication & Smart Contextual Multi-Line Labeling

**Files:**
- Create: `src/ui/graph/hex-lace/uri-labels.ts`
- Create: `tests/hex-uri-labels.test.ts`

**Interfaces:**
- Consumes: standard `URL` built-in (zero external deps)
- Produces in `src/ui/graph/hex-lace/uri-labels.ts`:
  - `CanonicalUriResult { key: string; preferredUri: string }`
  - `canonicalizeStationUri(uri: string): CanonicalUriResult`
  - `extractSeedStem(seedUri: string): string`
  - `extractContextualLabel(uri: string, rel?: string): string`
  - `elideSeedPrefix(label: string, seedStem: string): string`
  - `formatStationLabelLines(primary: string, sublabel?: string, maxLineChars?: number): string[]`
  - `disambiguateStationLabels(items: Array<{ id: string; preferredUri: string; primaryLabel: string }>): Map<string, string>`

- [ ] **Step 1: Write the failing test in `tests/hex-uri-labels.test.ts`**

Create [tests/hex-uri-labels.test.ts](tests/hex-uri-labels.test.ts):

```ts
import { describe, it, expect } from 'vitest';
import {
  canonicalizeStationUri,
  extractSeedStem,
  extractContextualLabel,
  elideSeedPrefix,
  formatStationLabelLines,
  disambiguateStationLabels
} from '../src/ui/graph/hex-lace/uri-labels';

describe('Canonical URI Deduplication & Smart Contextual Station Labels', () => {
  it('merges http/https, uppercase hosts, default ports, and trailing slashes into one canonical key', () => {
    const a = canonicalizeStationUri('http://VLIZ.BE:80/arms-mbon.jsonld/');
    const b = canonicalizeStationUri('https://vliz.be:443/arms-mbon.jsonld?b=2&a=1');
    const c = canonicalizeStationUri('https://vliz.be/arms-mbon.jsonld?a=1&b=2#');
    const aSameQuery = canonicalizeStationUri('http://VLIZ.BE/arms-mbon.jsonld/?a=1&b=2');

    expect(aSameQuery.key).toBe(b.key);
    expect(b.key).toBe(c.key);
    expect(a.key).not.toBe(b.key);
    expect(b.preferredUri).toBe('https://vliz.be:443/arms-mbon.jsonld?b=2&a=1');

    // Meaningful non-empty fragment remains distinct
    const frag = canonicalizeStationUri('https://vliz.be/arms-mbon.jsonld#dataset');
    expect(frag.key).not.toBe(canonicalizeStationUri('https://vliz.be/arms-mbon.jsonld').key);

    // Ghosts stay verbatim
    expect(canonicalizeStationUri('ghost-profile')).toEqual({ key: 'ghost-profile', preferredUri: 'ghost-profile' });
  });

  it('adds contextual prefixes to numeric IDs and profile codes', () => {
    expect(extractContextualLabel('https://marineinfo.org/id/dataset/578', 'cite-as')).toBe('dataset: 578');
    expect(extractContextualLabel('https://marineinfo.org/imis/38476', 'alternate')).toBe('imis: 38476');
    expect(extractContextualLabel('https://example.org/578', 'cite-as')).toBe('id: 578');
    expect(extractContextualLabel('https://w3id.org/rt/PT-07', 'profile')).toBe('profile: PT-07');
    expect(extractContextualLabel('https://w3id.org/ro/crate/1.1', 'profile')).toBe('profile: 1.1');
    expect(extractContextualLabel('https://marineinfo.org/', 'describedby')).toBe('marineinfo.org');
  });

  it('elides repeated seed prefixes on long filenames and disambiguates same-basename URIs', () => {
    const stem = extractSeedStem('https://example.org/data/arms-mbon');
    expect(stem).toBe('arms-mbon');
    expect(elideSeedPrefix('arms-mbon.provenance.linkset.json', stem)).toBe('·provenance.linkset.json');
    expect(elideSeedPrefix('arms-mbon.conneg.linkset.json', stem)).toBe('·conneg.linkset.json');
    expect(elideSeedPrefix('arms-mbon.rdf', stem)).toBe('arms-mbon.rdf');

    const subs = disambiguateStationLabels([
      { id: '//vliz.be/catalog', preferredUri: 'https://vliz.be/catalog', primaryLabel: 'catalog' },
      { id: '//marineinfo.org/catalog', preferredUri: 'https://marineinfo.org/catalog', primaryLabel: 'catalog' },
      { id: '//example.org/v1/meta.jsonld', preferredUri: 'https://example.org/v1/meta.jsonld', primaryLabel: 'meta.jsonld' },
      { id: '//example.org/v2/meta.jsonld', preferredUri: 'https://example.org/v2/meta.jsonld', primaryLabel: 'meta.jsonld' }
    ]);
    expect(subs.get('//vliz.be/catalog')).toBe('vliz.be');
    expect(subs.get('//marineinfo.org/catalog')).toBe('marineinfo.org');
    expect(subs.get('//example.org/v1/meta.jsonld')).toBe('v1');
    expect(subs.get('//example.org/v2/meta.jsonld')).toBe('v2');
  });

  it('wraps long labels cleanly onto 2 horizontal lines without cutting format extensions', () => {
    const lines = formatStationLabelLines('·provenance.linkset.json', undefined, 16);
    expect(lines.length).toBe(2);
    expect(lines.join('')).toBe('·provenance.linkset.json');
    expect(lines.join('')).not.toContain('…');

    const single = formatStationLabelLines('arms-mbon.rdf', undefined, 22);
    expect(single).toEqual(['arms-mbon.rdf']);

    const withSub = formatStationLabelLines('catalog', 'vliz.be', 22);
    expect(withSub).toEqual(['catalog', 'vliz.be']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/hex-uri-labels.test.ts`
Expected: FAIL (`Cannot find module '../src/ui/graph/hex-lace/uri-labels'`).

- [ ] **Step 3: Implement `src/ui/graph/hex-lace/uri-labels.ts`**

Create [src/ui/graph/hex-lace/uri-labels.ts](src/ui/graph/hex-lace/uri-labels.ts):

```ts
export interface CanonicalUriResult {
  key: string;
  preferredUri: string;
}

const GENERIC_PARENTS = new Set(['api', 'id', 'item', 'items', 'resource', 'resources', 'data', 'v1', 'v2']);

/**
 * Normalize a URI into a deterministic canonical key so equivalent http/https,
 * uppercase host, default port, trailing slash, and reordered-query targets merge into one station.
 */
export function canonicalizeStationUri(uri: string): CanonicalUriResult {
  const raw = (uri || '').trim();
  if (!raw || raw.startsWith('ghost-')) {
    return { key: raw, preferredUri: raw };
  }
  try {
    const parsed = new URL(raw);
    const proto = parsed.protocol.toLowerCase();
    const host = parsed.hostname.toLowerCase();
    const isDefaultPort =
      !parsed.port ||
      (proto === 'http:' && parsed.port === '80') ||
      (proto === 'https:' && parsed.port === '443');
    const portPart = isDefaultPort ? '' : `:${parsed.port}`;

    let path = parsed.pathname.replace(/\/{2,}/g, '/');
    if (path.length > 1 && path.endsWith('/')) {
      path = path.slice(0, -1);
    }

    const params = Array.from(parsed.searchParams.entries()).sort(
      (a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])
    );
    const query = params.length > 0 ? `?${new URLSearchParams(params).toString()}` : '';
    const hash = parsed.hash && parsed.hash !== '#' ? parsed.hash : '';

    const schemePrefix = proto === 'http:' || proto === 'https:' ? '//' : `${proto}//`;
    return {
      key: `${schemePrefix}${host}${portPart}${path}${query}${hash}`,
      preferredUri: raw
    };
  } catch {
    return { key: raw, preferredUri: raw };
  }
}

/** Extract the final slug or hostname stem from the Seed Hub URI for prefix elision. */
export function extractSeedStem(seedUri: string): string {
  try {
    const parsed = new URL(seedUri);
    const parts = parsed.pathname.split('/').filter(Boolean);
    return (parts[parts.length - 1] || parsed.hostname).toLowerCase();
  } catch {
    return '';
  }
}

/** Extract a concise, entity-aware primary label for a URI target. */
export function extractContextualLabel(uri: string, rel?: string): string {
  try {
    const u = new URL(uri);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length === 0) {
      return u.hostname;
    }
    const last = parts[parts.length - 1];
    const prev = parts.length >= 2 ? parts[parts.length - 2].toLowerCase() : '';

    if (/^\d+$/.test(last)) {
      const ctx = prev && !GENERIC_PARENTS.has(prev) ? prev : 'id';
      return `${ctx}: ${last}`;
    }

    const normRel = (rel || '').toLowerCase().trim();
    if (/^(rt-)?pt?-?0?\d+$/i.test(last) || normRel === 'profile') {
      return last.toLowerCase().startsWith('profile:') ? last : `profile: ${last}`;
    }

    return last;
  } catch {
    return uri.length > 28 ? `${uri.slice(0, 12)}…${uri.slice(-12)}` : uri;
  }
}

/** Strip a repeated `<seedStem>.` or `<seedStem>-` prefix from long filenames to preserve format suffixes. */
export function elideSeedPrefix(label: string, seedStem: string): string {
  if (!seedStem || label.length <= 20) return label;
  const lower = label.toLowerCase();
  if (lower.startsWith(`${seedStem}.`) || lower.startsWith(`${seedStem}-`)) {
    return `·${label.slice(seedStem.length + 1)}`;
  }
  return label;
}

/**
 * For distinct stations sharing the same primary label, attach a differentiating
 * parent segment or hostname sublabel so readers never confuse two resources.
 */
export function disambiguateStationLabels(
  items: Array<{ id: string; preferredUri: string; primaryLabel: string }>
): Map<string, string> {
  const byLabel = new Map<string, Array<{ id: string; preferredUri: string }>>();
  for (const item of items) {
    const key = item.primaryLabel.toLowerCase();
    const list = byLabel.get(key) || [];
    list.push({ id: item.id, preferredUri: item.preferredUri });
    byLabel.set(key, list);
  }

  const out = new Map<string, string>();
  for (const group of byLabel.values()) {
    if (group.length < 2) continue;
    const hosts = group.map(g => {
      try {
        return new URL(g.preferredUri).hostname.toLowerCase();
      } catch {
        return '';
      }
    });
    const uniqueHosts = new Set(hosts);
    group.forEach((g, idx) => {
      if (uniqueHosts.size === group.length && hosts[idx]) {
        out.set(g.id, hosts[idx]);
        return;
      }
      try {
        const u = new URL(g.preferredUri);
        const segs = u.pathname.split('/').filter(Boolean);
        const qualifier = segs.length >= 2 ? segs[segs.length - 2] : u.hostname;
        out.set(g.id, qualifier || u.hostname);
      } catch {
        // Skip non-URL identifiers
      }
    });
  }
  return out;
}

/** Wrap a label cleanly at delimiter boundaries onto at most 2 horizontal lines without cutting extensions. */
export function formatStationLabelLines(primary: string, sublabel?: string, maxLineChars = 22): string[] {
  const clean = (primary || '').trim();
  if (sublabel) {
    const head = clean.length > maxLineChars + 4 ? `${clean.slice(0, maxLineChars - 6)}…${clean.slice(-8)}` : clean;
    return [head, sublabel];
  }
  if (clean.length <= maxLineChars) {
    return [clean];
  }

  // Prefer delimiter break closest to midpoint where both halves stay balanced
  const mid = clean.length * 0.5;
  let bestIdx = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 4; i < clean.length - 3; i++) {
    const ch = clean[i];
    if (ch !== '.' && ch !== '-' && ch !== '_' && ch !== '/') continue;
    const leftLen = i;
    const rightLen = clean.length - i;
    if (leftLen <= maxLineChars && rightLen <= maxLineChars) {
      const score = Math.abs(i - mid);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
  }
  if (bestIdx > 0) {
    return [clean.slice(0, bestIdx), clean.slice(bestIdx)];
  }

  if (clean.length <= maxLineChars * 2) {
    const split = Math.ceil(clean.length / 2);
    return [clean.slice(0, split), clean.slice(split)];
  }

  const head = clean.slice(0, Math.min(18, maxLineChars));
  const tail = clean.slice(-Math.min(18, maxLineChars));
  return [`${head}…`, tail];
}
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-uri-labels.test.ts`
Expected: PASS (4 tests passed).

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/uri-labels.ts tests/hex-uri-labels.test.ts; git commit -m "feat(hex-lace): add canonical URI merging and smart multi-line label helpers"
```

---

### Task 4: Horizontal 4-Pass Pill, Multi-Line & Header SAT Label Placer

**Files:**
- Modify: `src/ui/graph/hex-lace/label-placer.ts:1-429`
- Test: `tests/hex-label-placer.test.ts:1-405`

**Interfaces:**
- Consumes: `HEX_GRID_TOKENS` (`./tokens`), `Point`, `CompassDir`, `HexNormalDir`, `OrientedBox`, `obbIntersects`, `obbIntersectsConvexPolygon`, `measurePillObb`, `measureMultiLineObb` (`./lattice`)
- Produces in `src/ui/graph/hex-lace/label-placer.ts`:
  - `PlacedLabelBox { kind: 'node' | 'bundle' | 'zone'; id: string; box: OrientedBox }`
  - `LabelPlacerNode { id: string; label: string; labelLines?: string[]; x: number; y: number; isSeed?: boolean; style: 'hub' | 'normal' | 'missing' | 'deprecated'; preferredDir: CompassDir; preferredAngleDeg?: number; labelOffset: Point; labelAnchor: 'start' | 'middle' | 'end' }`
  - `LabelPlacerBundle { id: string; labelText: string; trunkMid: Point; trunkDir: Point; labelPos: Point; pillWidth?: number; pillHeight?: number }`
  - `LabelPlacerZone { id: string; label: string; rtCode?: string; headerLabel?: string; points: Point[]; preferredDir: CompassDir; sectorMidDeg?: number; edgeMap: Partial<Record<HexNormalDir, [Point, Point]>>; labelPos: Point; labelAngle: number; labelAnchor: 'start' | 'middle' | 'end'; headerWidth?: number; headerHeight?: number }`
  - `measureBundlePillSize(labelText: string): { width: number; height: number }`
  - `measureZoneHeaderSize(rtCode: string, headerLabel: string): { width: number; height: number; capWidth: number }`
  - `resolveNonOverlappingLabels(nodes, bundles, zones, options?)`
  - Retained export: `displayNodeLabel(label: string): string`

- [ ] **Step 1: Update unit tests in `tests/hex-label-placer.test.ts`**

Replace the unit-test portion at the top of [tests/hex-label-placer.test.ts](tests/hex-label-placer.test.ts) (keeping the Task 5 stress tests at the bottom intact for now, OR rewrite lines 1–405 to test the new horizontal `LabelPlacerBundle`, multi-line nodes, and two-part zone headers, temporarily updating only the unit-test block before Task 5 updates `topology-layout.ts` and the stress block):

> **Important:** Because lines 406–607 of `tests/hex-label-placer.test.ts` call `buildHexTopologyLayout(...)` (which will still return old `labelBoxes` until Task 5), temporarily comment or keep `hex-label-placer.test.ts` unit tests aligned cleanly so `npx vitest run tests/hex-label-placer.test.ts` runs all unit tests for Task 4; wait — let's inspect lines 405–450 first or keep Task 4 unit tests passing alongside existing stress tests! Actually wait: in `topology-layout.ts`, `labelBoxes` are STILL `{ kind: 'node' | 'edge' | 'zone', box }` UNTIL Task 5 switches `topology-layout.ts`! If Task 4 replaces `resolveNonOverlappingLabels` signature to take `bundles` instead of `edges`, Task 4 would break `topology-layout.ts`'s `tsc` until Task 5 runs — UNLESS `LabelPlacerBundle` is either passed cleanly by Task 4 adapter OR Task 4 updates `topology-layout.ts`'s single call site? Wait: look at `LabelPlacerEdge` vs `LabelPlacerBundle`: `trunkMid` & `trunkDir` can be optional on a unified `LabelPlacerBundle` or `resolveNonOverlappingLabels` keeps backward-compatible fallback when `spans` is provided instead of `trunkMid`, AND Task 5 passes true `HexEdgeBundleLabel[]`! That way BOTH `tsc --noEmit` AND all existing tests keep compiling between Task 4 and Task 5!

Let's verify that! If `LabelPlacerBundle` accepts `{ id: string; labelText: string; trunkMid?: Point; trunkDir?: Point; spans?: Array<[Point, Point]>; perpSign?: number; labelPos: Point; labelAngle?: number; pillWidth?: number; pillHeight?: number }`, then:
- Existing `topology-layout.ts` (`HexTransitEdge` has `spans`, `labelPos`, `labelAngle`, `perpSign`) STILL type-checks cleanly between Task 4 and Task 5!
- When `trunkMid` / `trunkDir` are provided (by Task 5), Pass 2 uses trunk-centered placement with zero `labelAngle` rotation!
- When `labelLines` is provided on `LabelPlacerNode` (by Task 5), Pass 3 uses `measureMultiLineObb`!
- When `rtCode` + `headerLabel` are provided on `LabelPlacerZone` (by Task 5), Pass 4 uses `measureZoneHeaderSize` and checks adjacent zone polygons with `obbIntersectsConvexPolygon`!

Add the new horizontal SAT tests to `tests/hex-label-placer.test.ts`:

```ts
  it('places horizontal rel bundle pills, 2-line station labels, and two-part RT-Pxx headers with zero SAT collisions', () => {
    const nodes: LabelPlacerNode[] = [
      {
        id: 'seed',
        label: 'arms-mbon',
        labelLines: ['arms-mbon'],
        x: 0,
        y: 0,
        isSeed: true,
        style: 'hub',
        preferredDir: 'S',
        labelOffset: [0, 58],
        labelAnchor: 'middle'
      },
      {
        id: 'n1',
        label: 'arms-mbon.provenance.linkset.json',
        labelLines: ['·provenance', '.linkset.json'],
        x: 220,
        y: -80,
        style: 'normal',
        preferredDir: 'NE',
        preferredAngleDeg: -20,
        labelOffset: [40, -20],
        labelAnchor: 'start'
      },
      {
        id: 'n2',
        label: 'marineinfo.org/id/dataset/578',
        labelLines: ['dataset: 578'],
        x: -220,
        y: 90,
        style: 'normal',
        preferredDir: 'SW',
        preferredAngleDeg: 158,
        labelOffset: [-40, 20],
        labelAnchor: 'end'
      }
    ];

    const bundles: LabelPlacerBundle[] = [
      {
        id: 'b-alt',
        labelText: 'rel=alternate ×4',
        trunkMid: [110, -40],
        trunkDir: [0.94, -0.34],
        labelPos: [110, -40],
        pillWidth: 132,
        pillHeight: 19
      },
      {
        id: 'b-cite',
        labelText: 'rel=cite-as ×3',
        trunkMid: [-110, 45],
        trunkDir: [-0.92, 0.38],
        labelPos: [-110, 45],
        pillWidth: 118,
        pillHeight: 19
      }
    ];

    const zones: LabelPlacerZone[] = [
      {
        id: 'zone-PT-03',
        label: 'RT-P03 · Content Neg.',
        rtCode: 'RT-P03',
        headerLabel: 'Content Neg.',
        points: [[160, -140], [280, -140], [290, -20], [170, -20]],
        preferredDir: 'NE',
        sectorMidDeg: -20,
        edgeMap: { NE: [[160, -140], [280, -140]] },
        labelPos: [220, -165],
        labelAngle: 0,
        labelAnchor: 'middle',
        headerWidth: 148,
        headerHeight: 22
      }
    ];

    const res = resolveNonOverlappingLabels(nodes, bundles, zones);
    expect(res.labelBoxes).toHaveLength(6);
    assertZeroHardCollisions(nodes, res.labelBoxes);
    expect(zones[0].labelAngle).toBe(0);
    expect(zones[0].headerWidth).toBeGreaterThan(100);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/hex-label-placer.test.ts`
Expected: FAIL (`zones[0].headerWidth` / pill size / multi-line SAT handling fails or misses `zone` horizontal header angle `0`).

- [ ] **Step 3: Update `src/ui/graph/hex-lace/label-placer.ts`**

Replace [src/ui/graph/hex-lace/label-placer.ts](src/ui/graph/hex-lace/label-placer.ts) with the horizontal 4-pass solver preserving full backward compatibility while adding `measureBundlePillSize`, `measureZoneHeaderSize`, `measureMultiLineObb`, `measurePillObb`, `trunkMid` bundle placement, and convex-polygon non-owner zone avoidance:

```ts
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
    const da = Math.abs((((angleDeg - dirVec[a] + 540) % 360) - 180));
    const db = Math.abs((((angleDeg - dirVec[b] + 540) % 360) - 180));
    return da - db;
  });
}

function measureNodeBox(node: LabelPlacerNode, x: number, y: number, anchor: 'start' | 'middle' | 'end'): OrientedBox {
  if (node.labelLines && node.labelLines.length > 0) {
    const fontSize = node.isSeed ? 12 : 11;
    const base = measureMultiLineObb(node.labelLines, x, y, anchor, fontSize, 14);
    if (node.isSeed) {
      return { ...base, halfW: base.halfW + 10, halfH: base.halfH + 4 };
    }
    return base;
  }
  const text = displayNodeLabel(node.label);
  return measureLabelObb(text, x, y, anchor, node.isSeed ? 12 : 11, 0);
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
    if (bundle.trunkMid && bundle.trunkDir) {
      const [mx, my] = bundle.trunkMid;
      const [tx, ty] = bundle.trunkDir;
      const tLen = Math.hypot(tx, ty) || 1;
      const ux = tx / tLen;
      const uy = ty / tLen;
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
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-label-placer.test.ts`
Expected: PASS (all unit tests in `tests/hex-label-placer.test.ts` pass). Note: if any existing stress test assertion checks `box.kind === 'edge'`, keep it expecting `'edge'` until Task 5 updates those stress assertions to `'bundle'`, OR note that backward-compatibility callers using `spans` get `'bundle'` — update lines 406–607 in `tests/hex-label-placer.test.ts` ONLY for `'bundle'` if Task 4's new test replaces `kind: 'edge'`! Wait: look at `tests/hex-label-placer.test.ts` lines 405–430 — does `assertZeroOverlaps` check `kind === 'edge'`? If it only checks pairwise `obbIntersects(labelBoxes[i].box, labelBoxes[j].box, 0)` without filtering by `kind`, ALL existing stress tests ALSO pass right away in Task 4! Let's verify `npx vitest run tests/hex-label-placer.test.ts` passes cleanly!

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/label-placer.ts tests/hex-label-placer.test.ts; git commit -m "feat(hex-lace): upgrade label placer to all-horizontal pill, multi-line, and header SAT solver"
```

---

### Task 5: Concentric Hex Hop-Ring Topology Layout & Bundle Architecture

**Files:**
- Modify: `src/ui/graph/hex-lace/topology-layout.ts:1-877`
- Modify: `tests/hex-topology-layout.test.ts:1-341`
- Modify: `tests/hex-label-placer.test.ts` (append `arms-mbon` realistic 32-link benchmark)

**Interfaces:**
- Consumes: `HEX_GRID_TOKENS`, `PATTERN_GROUP_ORDER`, `PATTERN_GROUPS`, `PatternGroupKey`, `resolvePrimaryPatternGroup`, `resolveLinkFamily` (`./tokens`); `hexRingPoint`, `snapMetroBearing`, `routeTrunkBranchPath`, `routeHexBypassPath`, `trimPolylineToHexes`, `buildFilletedPath`, `slotOffsets`, `computeHexHullZone`, `obbCorners` (`./lattice`); `canonicalizeStationUri`, `extractSeedStem`, `extractContextualLabel`, `elideSeedPrefix`, `disambiguateStationLabels`, `formatStationLabelLines` (`./uri-labels`); `measureBundlePillSize`, `measureZoneHeaderSize`, `resolveNonOverlappingLabels` (`./label-placer`)
- Produces in `src/ui/graph/hex-lace/topology-layout.ts`:
  - `HexStationNode` extended with `canonicalKey: string`, `allTargetUris: string[]`, `incomingRels: string[]`, `hopDepth: 0 | 1 | 2 | 3`, `labelLines: string[]`, `preferredAngleDeg: number` (`id` stays `preferredUri` so `[data-node-id]` and inspector selectors match cleanly!)
  - `HexEdgeBundleLabel { id: string; source: string; patternKey: PatternGroupKey; rel: string; count: number; style: EdgeStyleKey; isGhost: boolean; edgeIds: string[]; labelText: string; trunkMid: Point; trunkDir: Point; labelPos: Point; pillWidth: number; pillHeight: number }`
  - `HexZone` extended with `rtCode: string`, `headerLabel: string`, `sectorMidDeg: number`, `headerWidth: number`, `headerHeight: number`
  - `HexPatternSummary` extended with `headerLabel: string`
  - `HexTopologyLayout` extended with `hopRings: number[]` and `edgeBundles: HexEdgeBundleLabel[]`

- [ ] **Step 1: Write the failing tests in `tests/hex-topology-layout.test.ts` & `tests/hex-label-placer.test.ts`**

Append these tests to `tests/hex-topology-layout.test.ts`:

```ts
  it('deduplicates http/https and trailing-slash target URIs onto one station with merged incomingRels and smart labels', () => {
    const links: DiscoveredLink[] = [
      { target: 'http://vliz.be:80/arms-mbon.provenance.linkset.json/', rel: 'linkset', source: 'link-header' },
      { target: 'https://VLIZ.BE/arms-mbon.provenance.linkset.json', rel: 'describedby', source: 'linkset' },
      { target: 'https://marineinfo.org/id/dataset/578', rel: 'cite-as', source: 'link-header' },
      { target: 'https://other.org/catalog', rel: 'item', source: 'link-header' },
      { target: 'https://marineinfo.org/catalog', rel: 'collection', source: 'link-header' }
    ];
    const layout = buildHexTopologyLayout('https://vliz.be/id/arms-mbon', links, { showMissingLinks: false });

    const provNodes = layout.nodes.filter(n => n.fullUri.includes('arms-mbon.provenance.linkset.json'));
    expect(provNodes).toHaveLength(1);
    expect(provNodes[0].id).toBe('https://VLIZ.BE/arms-mbon.provenance.linkset.json');
    expect(provNodes[0].allTargetUris).toHaveLength(2);
    expect(provNodes[0].incomingRels).toEqual(['describedby', 'linkset']);
    expect(provNodes[0].labelLines.join('')).toBe('·provenance.linkset.json');

    const numNode = layout.nodes.find(n => n.fullUri.includes('578'));
    expect(numNode?.labelLines).toEqual(['dataset: 578']);

    const catNodes = layout.nodes.filter(n => n.fullUri.endsWith('/catalog'));
    expect(catNodes).toHaveLength(2);
    expect(catNodes.every(n => n.labelLines.length === 2)).toBe(true);
  });

  it('places stations on strictly increasing concentric hexagonal hop rings and bundles sibling rels into single horizontal pills', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/alt-1', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/alt-2', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/alt-3', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/hop2', rel: 'http://schema.org/hasPart', anchor: 'https://example.org/alt-1', source: 'linkset' },
      { target: 'https://example.org/hop3', rel: 'http://schema.org/hasPart', anchor: 'https://example.org/hop2', source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    const r1Nodes = layout.nodes.filter(n => n.hopDepth === 1);
    const r2Nodes = layout.nodes.filter(n => n.hopDepth === 2);
    const r3Nodes = layout.nodes.filter(n => n.hopDepth === 3);
    const dist = (n: typeof r1Nodes[number]) => Math.hypot(n.x, n.y);

    expect(Math.max(...r1Nodes.map(dist))).toBeLessThan(Math.min(...r2Nodes.map(dist)));
    expect(Math.max(...r2Nodes.map(dist))).toBeLessThan(Math.min(...r3Nodes.map(dist)));

    const altBundle = layout.edgeBundles.find(b => b.rel === 'alternate');
    expect(altBundle).toBeDefined();
    expect(altBundle?.count).toBe(3);
    expect(altBundle?.labelText).toBe('rel=alternate ×3');
  });
```

And append the **`arms-mbon` realistic 32-link stress benchmark** to `tests/hex-label-placer.test.ts`:

```ts
  it('renders an arms-mbon 32-link topology with zero SAT overlaps, disjoint L0 zones, zero hub-slicing chords, and no mid-word ellipsis', () => {
    const seed = 'https://vliz.be/id/arms-mbon';
    const links: DiscoveredLink[] = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://w3id.org/rt/PT-07', rel: 'profile', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.jsonld', rel: 'alternate', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.rdf', rel: 'alternate', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.ttl', rel: 'alternate', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.xml', rel: 'alternate', source: 'link-header' },
      { target: 'https://marineinfo.org/id/dataset/578', rel: 'cite-as', source: 'link-header' },
      { target: 'https://doi.org/10.14284/578', rel: 'cite-as', source: 'link-header' },
      { target: 'https://marineinfo.org/imis/38476', rel: 'cite-as', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.provenance.linkset.json', rel: 'linkset', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.conneg.linkset.json', rel: 'linkset', source: 'link-header' },
      // Intentional http/trailing-slash duplicate reaching an already-placed resource via another rel
      { target: 'http://vliz.be/arms-mbon.jsonld/', rel: 'describedby', source: 'linkset' },
      { target: 'https://vliz.be/marine-genomic-dataset-profile', rel: 'describedby', source: 'link-header' },
      { target: 'https://vliz.be/catalog', rel: 'item', source: 'link-header' },
      { target: 'https://marineinfo.org/catalog', rel: 'collection', source: 'link-header' },
      { target: 'https://vliz.be/api/openapi.json', rel: 'service-desc', source: 'link-header' },
      { target: 'https://vliz.be/sitemap.xml', rel: 'sitemap', source: 'sitemap-xml' },
      { target: 'https://vliz.be/v2/arms-mbon', rel: 'latest-version', source: 'link-header' },
      // Hop 2 & Hop 3 children
      { target: 'https://vliz.be/crate-part-a', rel: 'http://schema.org/hasPart', anchor: 'https://w3id.org/ro/crate/1.1', source: 'linkset' },
      { target: 'https://vliz.be/crate-part-b', rel: 'http://schema.org/hasPart', anchor: 'https://w3id.org/ro/crate/1.1', source: 'linkset' },
      { target: 'https://vliz.be/crate-leaf', rel: 'http://schema.org/hasPart', anchor: 'https://vliz.be/crate-part-a', source: 'linkset' },
      // Cross-sector link between Hop 1 stations
      { target: 'http://vliz.be/arms-mbon.rdf/', rel: 'describes', anchor: 'https://vliz.be/arms-mbon.provenance.linkset.json', source: 'linkset' }
    ];

    const report = evaluateHealthAndGaps(seed, links);
    const layout = buildHexTopologyLayout(seed, links, {
      showMissingLinks: true,
      report,
      deducedPatternId: 'PT-01'
    });

    assertLayoutZeroOverlaps(layout);
    assertLayoutZonesDisjoint(layout.zones);

    // No truncated '...' on provenance/conneg linksets
    const prov = layout.nodes.find(n => n.fullUri.includes('provenance.linkset.json'));
    const conneg = layout.nodes.find(n => n.fullUri.includes('conneg.linkset.json'));
    expect(prov?.labelLines.join('')).toBe('·provenance.linkset.json');
    expect(conneg?.labelLines.join('')).toBe('·conneg.linkset.json');
    expect(prov?.labelLines.join('')).not.toContain('…');

    // Bundle pills collapse repeated rel=alternate & rel=cite-as
    expect(layout.edgeBundles.find(b => b.rel === 'alternate')?.labelText).toBe('rel=alternate ×4');
    expect(layout.edgeBundles.find(b => b.rel === 'cite-as')?.labelText).toBe('rel=cite-as ×3');
  });
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/hex-topology-layout.test.ts tests/hex-label-placer.test.ts`
Expected: FAIL (`incomingRels`, `labelLines`, `edgeBundles`, `hopDepth` missing on current `topology-layout.ts`).

- [ ] **Step 3: Implement refactored `src/ui/graph/hex-lace/topology-layout.ts`**

Write the complete refactored [src/ui/graph/hex-lace/topology-layout.ts](src/ui/graph/hex-lace/topology-layout.ts):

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
  obbCorners,
  hexRingPoint,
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

  // Pre-register known target canonical keys so anchor resolution matches merged targets reliably
  const knownTargetCanon = new Set<string>();
  for (const l of visibleLinks) {
    const c = canonicalizeStationUri(l.target);
    if (c.key !== rootCanon.key) {
      knownTargetCanon.add(c.key);
      touchStation(c.key, l.target, false);
    }
  }

  const pending: PendingItem[] = [];
  visibleLinks.forEach((l, idx) => {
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

  // Promote any remaining cyclic disconnected components so nothing gets orphaned
  for (const key of stations.keys()) {
    if (!hopDepthMap.has(key)) {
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

  // Filter out edges whose source/target exceeded maxDepth=3
  const reachablePending = pending.filter(
    it => hopDepthMap.has(it.sourceCanonical) && hopDepthMap.has(it.targetCanonical)
  );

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

  // 6. Smart non-truncated labels + same-basename disambiguation
  const nonGhostItems = Array.from(stations.values())
    .filter(acc => hopDepthMap.has(acc.canonicalKey) && !acc.isGhost)
    .map(acc => {
      const meta = stationMeta.get(acc.canonicalKey);
      const rawLabel = extractContextualLabel(acc.preferredUri, meta?.primaryRel);
      const primaryLabel = elideSeedPrefix(rawLabel, seedStem);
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

  const effHop1Count = Math.max(hop1Keys.length + populatedPatterns.length * 0.75, 4);
  const r1 = Math.max(225, Math.ceil((effHop1Count * 94) / (2 * Math.PI)));
  const r2 = hop2Keys.length > 0 ? r1 + Math.max(170, Math.ceil((hop2Keys.length * 90) / (2 * Math.PI)) * 0.45) : r1 + 170;
  const r3 = hop3Keys.length > 0 ? r2 + Math.max(160, Math.ceil((hop3Keys.length * 88) / (2 * Math.PI)) * 0.40) : r2 + 160;
  const hopRings = hop3Keys.length > 0 ? [r1, r2, r3] : hop2Keys.length > 0 ? [r1, r2] : [r1];

  const sectorSpans = new Map<PatternGroupKey, { startDeg: number; endDeg: number; midDeg: number }>();
  if (populatedPatterns.length === 1) {
    const pk = populatedPatterns[0];
    sectorSpans.set(pk, { startDeg: -65, endDeg: 65, midDeg: 0 });
  } else if (populatedPatterns.length > 1) {
    const nPat = populatedPatterns.length;
    const gutterDeg = Math.max(10, Math.min(18, Math.floor(120 / nPat)));
    const usableDeg = Math.max(60, 360 - nPat * gutterDeg);
    const minSweep = Math.min(26, Math.floor(usableDeg / nPat));
    const weights = populatedPatterns.map(pk => {
      let w = 0;
      for (const [k, d] of hopDepthMap.entries()) {
        if (d === 0 || stationMeta.get(k)?.patternKey !== pk) continue;
        w += d === 1 ? 1 : 0.55;
      }
      return Math.max(1, w);
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    const remDeg = Math.max(0, usableDeg - minSweep * nPat);
    let cursorDeg = -75;
    populatedPatterns.forEach((pk, idx) => {
      const sweep = minSweep + (totalW > 0 ? (weights[idx] / totalW) * remDeg : 0);
      const startDeg = cursorDeg;
      const endDeg = cursorDeg + sweep;
      sectorSpans.set(pk, { startDeg, endDeg, midDeg: 0.5 * (startDeg + endDeg) });
      cursorDeg = endDeg + gutterDeg;
    });
  }

  // Assign angles monotonically along each pattern's per-rel sub-wedges (Hop 1), then spread Hop 2 & Hop 3 children
  const stationAnglesDeg = new Map<string, number>();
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
    const innerPad = Math.min(8, (span.endDeg - span.startDeg) * 0.12);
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
      patHop1.forEach((k, idx) => {
        if (idx > 0 && stationMeta.get(k)?.primaryRel !== stationMeta.get(patHop1[idx - 1])?.primaryRel) {
          cursor += gapDeg;
        }
        const frac = idx / Math.max(patHop1.length - 1, 1);
        stationAnglesDeg.set(k, cursor + frac * slotSpan);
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
      if (children.length === 1) {
        stationAnglesDeg.set(children[0], baseAngle);
      } else {
        const halfSpread = Math.min(18, Math.max(8, children.length * 4.5));
        children.forEach((child, idx) => {
          const offset = ((idx / (children.length - 1)) - 0.5) * 2 * halfSpread;
          let ang = baseAngle + offset;
          if (sector && populatedPatterns.length > 1) {
            ang = Math.max(sector.startDeg + 3, Math.min(sector.endDeg - 3, ang));
          }
          stationAnglesDeg.set(child, ang);
        });
      }
    }
  }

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
    if (!depth || depth === 0 || !meta || !acc) continue;

    const ringR = depth === 1 ? r1 : depth === 2 ? r2 : r3;
    const angleDeg = stationAnglesDeg.get(key) ?? (sectorSpans.get(meta.patternKey)?.midDeg ?? 0);
    const [x, y] = hexRingPoint((angleDeg * Math.PI) / 180, ringR);
    const dir = angleDegToCompass(angleDeg);
    const { offset, anchor } = compassLabelOffset(dir, HEX_GRID_TOKENS.node_r);

    const rawLabel = acc.isGhost
      ? `Missing: rel="${acc.ghostRel || meta.primaryRel}"`
      : elideSeedPrefix(extractContextualLabel(acc.preferredUri, meta.primaryRel), seedStem);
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
```

> **Note:** Also verify if any existing assertion in `tests/hex-topology-layout.test.ts` (specifically Test 7 bidirectional midpoints `> 10` or Test 10 `PT-06` missing) expects a detail — check `npx vitest run`! Remember `PT-06` (`Structural Navigation Links`) required `item`: in `routes`, if `hub` has two cross-direction links `seed -> meta` (`describedby`, `PT-04`) and `meta -> seed` (`describes`, `PT-04`), check whether `eForward` (`seed -> meta`) and `eReverse` (`meta -> seed`) have `crossesSectors === false`, `pairSlotMap` gives `-0.9 * 13.5` and `+0.9 * 13.5`, and their trunk spans sit ~`24px` apart (`> 10`), while `bundleById` puts two separate bundles (`source: seed` vs `source: meta`) `> 10px` apart!

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/hex-topology-layout.test.ts tests/hex-label-placer.test.ts`
Expected: PASS (all tests in both suites pass!).

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/topology-layout.ts tests/hex-topology-layout.test.ts tests/hex-label-placer.test.ts; git commit -m "feat(hex-lace): concentric hex hop-ring layout, canonical URI deduplication, and 60/45 bundling"
```

---

### Task 6: Metro-Line SVG Renderer, Enlarged Interchange Hub, Horizontal Badges & Track Style Key

**Files:**
- Modify: `src/ui/graph/hex-lace/renderer.ts:1-393`
- Modify: `src/ui/components/graph-panel.ts:80-190`
- Modify: `src/style.css:1360-1415`
- Test: `tests/hex-renderer.test.ts`
- Test: `tests/graph.test.ts`

**Interfaces:**
- Consumes: `HEX_GRID_TOKENS`, `SURFACE_TOKENS`, `EDGE_STYLES`, `LINK_FAMILIES`, `PATTERN_GROUPS`, `getPatternColor`, `getPatternOnAccent`, `getRelationsForPattern` (`./tokens`); `hexRingPoint`, `pointyHexRingVertices`, `pointyHexVertices`, `fmt` (`./lattice`); `measureZoneHeaderSize` (`./label-placer`); `buildHexTopologyLayout`, `HexTopologyLayout`, `HexStationNode`, `HexTransitEdge`, `HexEdgeBundleLabel` (`./topology-layout`)
- Produces in `src/ui/graph/hex-lace/renderer.ts`:
  - L0 pattern-tinted & bordered zones + horizontal two-part `g[data-zone-header]` badges
  - L1 concentric hex hop-tier guides (`polygon.hex-tier-ring`)
  - L2 pattern-colored transit threads, chevrons, and docking beads (`edge-patternColor` unified key)
  - L3 double-rim Interchange Hub (`hub_r: 26`, `hub_outer_r: 34`) + clickable stations
  - L4 horizontal `g[data-rel-bundle][data-rel-label]` pills, framed horizontal `g[data-seed-pill]` capsule, and multi-line `<tspan>` `g[data-node-label]` text
- Produces in `src/ui/components/graph-panel.ts` & `src/style.css`:
  - `[data-legend-pattern]` pills colored directly via `getPatternColor(pat.patternKey, theme)` showing `pat.rtCode · pat.headerLabel`
  - `.graph-track-key` inline CSS hairline swatches (`Solid: Declared`, `Dashed: Missing`, `Dotted: Transport`)
  - Multi-rel + multi-URI merged-station tooltips & alias matching on click

- [ ] **Step 1: Write failing tests in `tests/hex-renderer.test.ts` and `tests/graph.test.ts`**

Update [tests/hex-renderer.test.ts](tests/hex-renderer.test.ts):

```ts
    expect(svg.querySelector('.hex-layer-zones polygon.zone-box')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-zones [data-zone-header]')).not.toBeNull();
    expect(svg.querySelector('defs mask#hex-mesh-mask')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-mesh path.mesh-line')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-mesh polygon.hex-tier-ring')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges path.transit-thread')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges .transit-chevron')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges circle.dock-bead')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-nodes .hub-ring')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-nodes .node-selected-halo')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels [data-rel-bundle]')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels [data-seed-pill]')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels .uri-label-halo')).not.toBeNull();
```

And append to `tests/hex-renderer.test.ts` & `tests/graph.test.ts`:

```ts
    // Pattern header caps and bundles remain horizontal (zero rotate(...) on headers and edge pills)
    const headers = Array.from(svgPt01.querySelectorAll('[data-zone-header]'));
    expect(headers.length).toBeGreaterThan(0);
    for (const h of headers) {
      expect(h.getAttribute('transform')).not.toContain('rotate(');
    }
    const bundles = Array.from(svgPt01.querySelectorAll('[data-rel-bundle]'));
    expect(bundles.length).toBeGreaterThan(0);
    for (const b of bundles) {
      expect(b.getAttribute('transform')).not.toContain('rotate(');
    }
```

And append this test to `tests/graph.test.ts`:

```ts
  it('renders inline Track Status Key and merged station incoming rels in hover tooltip', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/arms-mbon');
    store.answerQuestionWithProvenance('q1', 'alternate', 'http://example.org/arms-mbon.jsonld/', 'HUMAN');
    store.answerQuestionWithProvenance('q2', 'describedby', 'https://example.org/arms-mbon.jsonld', 'HUMAN');

    const panel = createGraphPanel(store);
    const trackKey = panel.querySelector('.graph-track-key');
    expect(trackKey).not.toBeNull();
    expect(trackKey?.textContent).toContain('Declared');
    expect(trackKey?.textContent).toContain('Missing');
    expect(trackKey?.textContent).toContain('Transport');

    const mergedNode = panel.querySelector('[data-node-id="https://example.org/arms-mbon.jsonld"]') as SVGElement;
    expect(mergedNode).not.toBeNull();
    mergedNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false, clientX: 40, clientY: 50 }));
    const tooltip = panel.querySelector('.graph-tooltip') as HTMLElement;
    expect(tooltip.textContent).toContain('alternate');
    expect(tooltip.textContent).toContain('describedby');
  });
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/hex-renderer.test.ts tests/graph.test.ts`
Expected: FAIL (`[data-zone-header]`, `[data-rel-bundle]`, `[data-seed-pill]`, `.hex-tier-ring`, `.graph-track-key` missing).

- [ ] **Step 3: Implement `src/ui/graph/hex-lace/renderer.ts`, `src/ui/components/graph-panel.ts`, and `src/style.css`**

Replace [src/ui/graph/hex-lace/renderer.ts](src/ui/graph/hex-lace/renderer.ts) cleanly:

```ts
import {
  HEX_GRID_TOKENS,
  SURFACE_TOKENS,
  EDGE_STYLES,
  LINK_FAMILIES,
  HexTheme,
  PatternGroupKey,
  getPatternColor,
  getPatternOnAccent,
  getRelationsForPattern
} from './tokens';
import { STATION_ICONS } from './icons';
import { Point, fmt, hexToPx, pointyHexVertices, pointyHexRingVertices } from './lattice';
import { measureZoneHeaderSize } from './label-placer';
import { HexStationNode, HexTransitEdge, HexTopologyLayout } from './topology-layout';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface HexRenderCallbacks {
  onNodeClick?: (nodeId: string) => void;
  onNodeHover?: (node: HexStationNode | null, event?: MouseEvent) => void;
  onEdgeHover?: (edge: HexTransitEdge | null, event?: MouseEvent) => void;
}

export interface HexRenderOptions {
  theme?: HexTheme;
  selectedNodeId?: string | null;
  highlightedPatternKey?: PatternGroupKey | 'ALL' | null;
}

function el(tag: string, attrs: Record<string, string | number> = {}): SVGElement {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function detectTheme(explicit?: HexTheme): HexTheme {
  if (explicit) return explicit;
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light') {
    return 'light';
  }
  return 'dark';
}

function buildCss(theme: HexTheme): string {
  const surf = SURFACE_TOKENS[theme];
  const deprecatedCol = LINK_FAMILIES.deprecated[theme];
  const mono = "'JetBrains Mono', ui-monospace, monospace";
  const sans = "'Plus Jakarta Sans', system-ui, sans-serif";

  return [
    `.canvas-bg { fill: ${surf.bg}; }`,
    `.mesh-line { fill: none; stroke: ${surf.mesh_stroke}; stroke-opacity: ${surf.mesh_opacity}; stroke-width: 0.7; stroke-linecap: round; stroke-linejoin: round; }`,
    `.mesh-pin { fill: ${surf.mesh_stroke}; fill-opacity: ${surf.mesh_pin_opacity}; }`,
    `.hex-tier-ring { fill: none; stroke: ${surf.mesh_stroke}; stroke-opacity: ${theme === 'dark' ? '0.16' : '0.12'}; stroke-width: 1.05; stroke-dasharray: 4 6; }`,
    `.zone-box { fill-opacity: ${theme === 'dark' ? '0.07' : '0.045'}; stroke-opacity: 0.36; stroke-dasharray: 6 4; stroke-width: 1.25; stroke-linejoin: round; }`,
    `.zone-box.zone-highlighted { fill-opacity: ${theme === 'dark' ? '0.14' : '0.10'}; stroke-opacity: 0.88; stroke-dasharray: none; stroke-width: 2.1; }`,
    `.zone-tag-cap-text { font-family: ${mono}; font-size: 9.5px; font-weight: 700; letter-spacing: 0.04em; text-anchor: middle; }`,
    `.zone-tag { font-family: ${sans}; font-size: 10px; font-weight: 700; fill: ${surf.ink}; }`,
    `.node-hex { fill: ${surf.node_fill}; stroke: ${surf.node_rim}; stroke-width: 2.1; stroke-linejoin: round; }`,
    `.node-hex-missing { fill: ${surf.node_fill}; fill-opacity: 0.78; stroke-width: 2.1; stroke-dasharray: 4 3; stroke-linejoin: round; }`,
    `.node-hex-deprecated { fill: ${surf.node_fill}; stroke: ${deprecatedCol}; stroke-width: 2.1; stroke-dasharray: 4 3; stroke-linejoin: round; }`,
    `.hub-ring { fill: none; stroke: ${surf.node_rim}; stroke-width: 2.4; stroke-opacity: 0.92; stroke-linejoin: round; }`,
    `.hub-ring-halo { fill: none; stroke: ${surf.node_rim}; stroke-width: 1.1; stroke-opacity: 0.32; stroke-linejoin: round; }`,
    `.hub-pin { fill: ${surf.node_rim}; fill-opacity: 0.85; }`,
    `.icon-stroke { fill: none; stroke: ${surf.node_rim}; stroke-linecap: round; stroke-linejoin: round; }`,
    `.icon-fill { fill: ${surf.node_rim}; }`,
    `.uri-label-halo { font-family: ${mono}; font-size: 11px; font-weight: 600; fill: none; stroke: ${surf.halo}; stroke-width: 4.8px; stroke-linejoin: round; stroke-linecap: round; }`,
    `.uri-label { font-family: ${mono}; font-size: 11px; font-weight: 600; fill: ${surf.ink}; }`,
    `.seed-pill-bg { fill: ${surf.card_bg}; stroke: ${surf.node_rim}; stroke-width: 1.6; }`,
    `.seed-pill-text { font-family: ${mono}; font-size: 12px; font-weight: 700; fill: ${surf.ink}; text-anchor: middle; }`,
    `.rel-bundle-pill-bg { fill: ${surf.card_bg}; stroke-width: 1.25; }`,
    `.rel-bundle-pill-text { font-family: ${mono}; font-size: 10px; font-weight: 700; text-anchor: middle; }`,
    `.node-badge-bg { fill: ${surf.ink}; }`,
    `.node-badge-text { font-family: ${mono}; font-size: 9px; font-weight: 700; fill: ${surf.node_fill}; text-anchor: middle; }`
  ].join('\n');
}

function appendTullegrondMesh(meshLayer: SVGElement, bounds: HexTopologyLayout['bounds'], hopRings: number[]): void {
  const gridR = HEX_GRID_TOKENS.r;
  const dx = Math.sqrt(3) * gridR;
  const dy = 1.5 * gridR;
  const cMin = Math.floor((bounds.minX - dx) / dx) - 1;
  const cMax = Math.ceil((bounds.minX + bounds.width + dx) / dx) + 1;
  const rMin = Math.floor((bounds.minY - dy) / dy) - 1;
  const rMax = Math.ceil((bounds.minY + bounds.height + dy) / dy) + 1;

  const seen = new Set<string>();
  const cmds: string[] = [];
  const pins = new Map<string, Point>();
  const vKey = (p: Point) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;

  for (let r = rMin; r <= rMax; r++) {
    for (let c = cMin; c <= cMax; c++) {
      const [cx, cy] = hexToPx(c, r, gridR);
      const verts = pointyHexVertices(cx, cy, gridR);
      for (let k = 0; k < 6; k++) {
        const p1 = verts[k];
        const p2 = verts[(k + 1) % 6];
        const k1 = vKey(p1);
        const k2 = vKey(p2);
        const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
        if (!seen.has(ek)) {
          seen.add(ek);
          cmds.push(`M ${fmt(p1[0])} ${fmt(p1[1])} L ${fmt(p2[0])} ${fmt(p2[1])}`);
          pins.set(k1, p1);
          pins.set(k2, p2);
        }
      }
    }
  }

  meshLayer.appendChild(el('path', { class: 'mesh-line', d: cmds.join(' ') }));
  const pinGroup = el('g');
  pins.forEach(([vx, vy]) => {
    pinGroup.appendChild(el('circle', { class: 'mesh-pin', cx: fmt(vx), cy: fmt(vy), r: '1.05' }));
  });
  meshLayer.appendChild(pinGroup);

  for (const ringR of hopRings) {
    const pts = pointyHexRingVertices(ringR).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
    meshLayer.appendChild(el('polygon', { class: 'hex-tier-ring', points: pts }));
  }
}

function appendChevrons(
  parent: SVGElement,
  spans: Array<[Point, Point]>,
  color: string,
  halo: string,
  scale: number,
  opacity: number
): void {
  const step = HEX_GRID_TOKENS.chevron_step;
  const d = 'M -4.2 -3.3 L 3.4 0 L -4.2 3.3 L -1.8 0 Z';

  for (const [p0, p1] of spans) {
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    if (len < 24) continue;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const count = Math.max(1, Math.floor(len / step));
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const cx = p0[0] + t * dx;
      const cy = p0[1] + t * dy;
      const g = el('g', {
        class: 'transit-chevron',
        transform: `translate(${fmt(cx)}, ${fmt(cy)}) rotate(${fmt(ang)}) scale(${fmt(scale)})`
      });
      g.appendChild(el('path', { d, fill: halo, stroke: halo, 'stroke-width': '2.2', 'stroke-linejoin': 'round' }));
      g.appendChild(el('path', { d, fill: color, opacity: fmt(opacity) }));
      parent.appendChild(g);
    }
  }
}

export function renderHexLaceGraph(
  container: HTMLElement,
  layout: HexTopologyLayout,
  callbacks: HexRenderCallbacks = {},
  options: HexRenderOptions = {}
): SVGSVGElement {
  container.innerHTML = '';
  const theme = detectTheme(options.theme);
  const surf = SURFACE_TOKENS[theme];
  const rawHighlight = options.highlightedPatternKey || null;
  const hasActiveHighlight =
    !!rawHighlight &&
    rawHighlight !== 'ALL' &&
    (layout.zones.some(z => z.patternKey === rawHighlight) ||
      layout.activePatterns.some(p => p.patternKey === rawHighlight));
  const sharedRels = hasActiveHighlight ? getRelationsForPattern(rawHighlight!) : new Set<string>();
  const edgeHighlighted = (edge: HexTransitEdge) =>
    !hasActiveHighlight || edge.patternKey === rawHighlight || sharedRels.has(edge.rel.trim().toLowerCase());
  const isNodeHighlighted = (node: HexStationNode) =>
    !hasActiveHighlight ||
    !!node.isSeed ||
    node.patternKey === rawHighlight ||
    layout.edges.some(e => (e.source === node.id || e.target === node.id) && edgeHighlighted(e));
  const { minX, minY, width, height } = layout.bounds;

  const svg = el('svg', {
    width: '100%',
    height: '100%',
    viewBox: `${minX} ${minY} ${width} ${height}`,
    class: 'hex-lace-svg'
  }) as SVGSVGElement;
  svg.style.cursor = 'grab';

  const styleEl = el('style');
  styleEl.textContent = buildCss(theme);
  svg.appendChild(styleEl);

  const defs = el('defs');
  const grad = el('radialGradient', { id: 'hex-mesh-fade', cx: '50%', cy: '50%', r: '55%' });
  grad.appendChild(el('stop', { offset: '0%', 'stop-color': '#ffffff' }));
  grad.appendChild(el('stop', { offset: '70%', 'stop-color': '#b0b0b0' }));
  grad.appendChild(el('stop', { offset: '100%', 'stop-color': '#282828' }));
  defs.appendChild(grad);

  const mask = el('mask', { id: 'hex-mesh-mask' });
  mask.appendChild(el('rect', { x: minX - 200, y: minY - 200, width: width + 400, height: height + 400, fill: 'url(#hex-mesh-fade)' }));
  defs.appendChild(mask);
  svg.appendChild(defs);

  const viewport = el('g', { class: 'hex-viewport', id: 'hex-viewport' });
  viewport.appendChild(el('rect', { class: 'canvas-bg', x: minX - 400, y: minY - 400, width: width + 800, height: height + 800 }));

  // L0 — Pattern-Colored Honeycomb Zones & Horizontal Two-Part Headers
  const zoneLayer = el('g', { class: 'hex-layer-zones' });
  for (const z of layout.zones) {
    const isZoneHighlighted = hasActiveHighlight && z.patternKey === rawHighlight;
    const dimmed = hasActiveHighlight && !isZoneHighlighted;
    const patColor = getPatternColor(z.patternKey, theme);
    const onAccent = getPatternOnAccent(z.patternKey, theme);

    const zg = el('g', {
      'data-zone-pattern': z.patternKey,
      'data-zone-family': z.familyKey,
      opacity: dimmed ? '0.3' : '1'
    });
    const ptsStr = z.points.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
    zg.appendChild(
      el('polygon', {
        class: isZoneHighlighted ? 'zone-box zone-highlighted' : 'zone-box',
        points: ptsStr,
        fill: patColor,
        stroke: patColor
      })
    );

    const dims = measureZoneHeaderSize(z.rtCode, z.headerLabel);
    const w = z.headerWidth || dims.width;
    const h = z.headerHeight || dims.height;
    const capW = dims.capWidth;
    const hg = el('g', {
      'data-zone-header': z.patternKey,
      transform: `translate(${fmt(z.labelPos[0])}, ${fmt(z.labelPos[1])})`
    });
    hg.appendChild(el('rect', { x: fmt(-w * 0.5), y: fmt(-h * 0.5), width: fmt(w), height: fmt(h), rx: '5', fill: surf.card_bg, stroke: patColor, 'stroke-width': '1.25' }));
    hg.appendChild(el('rect', { x: fmt(-w * 0.5), y: fmt(-h * 0.5), width: fmt(capW), height: fmt(h), rx: '5', fill: patColor }));
    const capTxt = el('text', { class: 'zone-tag-cap-text', x: fmt(-w * 0.5 + capW * 0.5), y: '3.4', fill: onAccent });
    capTxt.textContent = z.rtCode;
    hg.appendChild(capTxt);
    const bodyTxt = el('text', { class: 'zone-tag', x: fmt(-w * 0.5 + capW + (w - capW) * 0.5), y: '3.5', 'text-anchor': 'middle' });
    bodyTxt.textContent = z.headerLabel;
    hg.appendChild(bodyTxt);
    zg.appendChild(hg);
    zoneLayer.appendChild(zg);
  }
  viewport.appendChild(zoneLayer);

  // L1 — Ghosted Tullegrond Backdrop & Concentric Hexagonal Hop Tiers
  const meshLayer = el('g', { class: 'hex-layer-mesh', mask: 'url(#hex-mesh-mask)', 'pointer-events': 'none' });
  appendTullegrondMesh(meshLayer, layout.bounds, layout.hopRings);
  viewport.appendChild(meshLayer);

  // L2 — Pattern-Colored Metro Tracks, Chevrons & Docking Beads
  const edgeLayer = el('g', { class: 'hex-layer-edges' });
  for (const edge of layout.edges) {
    const color =
      edge.style === 'deprecated'
        ? LINK_FAMILIES.deprecated[theme]
        : getPatternColor(edge.patternKey, theme);
    const st = EDGE_STYLES[edge.style];
    const dimmed = hasActiveHighlight && !edgeHighlighted(edge);

    const eg = el('g', {
      class: 'transit-edge-group',
      'data-edge-id': edge.id,
      'data-rel': edge.rel,
      opacity: dimmed ? '0.22' : '1'
    });
    const pathAttrs: Record<string, string | number> = {
      class: 'transit-thread',
      d: edge.pathD,
      fill: 'none',
      stroke: color,
      'stroke-width': st.stroke_width,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-opacity': st.opacity
    };
    if (st.dasharray) pathAttrs['stroke-dasharray'] = st.dasharray;
    const pathEl = el('path', pathAttrs);
    pathEl.style.cursor = 'pointer';
    eg.appendChild(pathEl);

    appendChevrons(eg, edge.spans, color, surf.halo, st.chevron_scale, st.opacity);

    eg.appendChild(
      el('circle', {
        class: 'dock-bead',
        cx: fmt(edge.dockPoint[0]),
        cy: fmt(edge.dockPoint[1]),
        r: '2.9',
        fill: color,
        opacity: fmt(st.opacity)
      })
    );

    if (callbacks.onEdgeHover) {
      eg.addEventListener('mouseenter', e => callbacks.onEdgeHover?.(edge, e as MouseEvent));
      eg.addEventListener('mouseleave', () => callbacks.onEdgeHover?.(null));
    }
    edgeLayer.appendChild(eg);
  }
  viewport.appendChild(edgeLayer);

  // L3 — Enlarged Interchange Hub & Pointy-Top Hex Stations
  const nodeLayer = el('g', { class: 'hex-layer-nodes' });
  for (const node of layout.nodes) {
    const isSelected = !!options.selectedNodeId && (
      options.selectedNodeId === node.id ||
      node.allTargetUris.includes(options.selectedNodeId) ||
      (!!node.rel && options.selectedNodeId === `ghost-${node.rel}`)
    );
    const dimmed = hasActiveHighlight && !isNodeHighlighted(node);
    const r = node.style === 'hub' ? HEX_GRID_TOKENS.hub_r : HEX_GRID_TOKENS.node_r;
    const pts = pointyHexVertices(0, 0, r).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');

    const ng = el('g', {
      class: `graph-node ${isSelected ? 'selected' : ''}`,
      'data-node-id': node.id,
      transform: `translate(${fmt(node.x)}, ${fmt(node.y)})`,
      opacity: dimmed ? '0.28' : '1'
    });
    ng.style.cursor = 'pointer';

    if (isSelected) {
      const haloR = (node.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : r) + 5.5;
      const haloPts = pointyHexVertices(0, 0, haloR).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
      ng.appendChild(
        el('polygon', {
          class: 'node-selected-halo',
          points: haloPts,
          fill: 'none',
          stroke: node.patternKey !== 'hub' ? getPatternColor(node.patternKey, theme) : surf.node_rim,
          'stroke-width': '2.4',
          'stroke-dasharray': '4 2'
        })
      );
    }

    if (node.style === 'hub') {
      const haloRingPts = pointyHexVertices(0, 0, HEX_GRID_TOKENS.hub_outer_r + 3.5).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
      ng.appendChild(el('polygon', { class: 'hub-ring-halo', points: haloRingPts }));
      const outerVerts = pointyHexVertices(0, 0, HEX_GRID_TOKENS.hub_outer_r);
      ng.appendChild(el('polygon', { class: 'hub-ring', points: outerVerts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ') }));
      outerVerts.forEach(([px, py]) => {
        ng.appendChild(el('circle', { class: 'hub-pin', cx: fmt(px), cy: fmt(py), r: '2.0' }));
      });
    }

    const hexAttrs: Record<string, string> = { points: pts };
    if (node.style === 'missing') {
      const patColor = node.patternKey !== 'hub' ? getPatternColor(node.patternKey, theme) : surf.node_rim;
      hexAttrs.class = 'node-hex-missing';
      hexAttrs.stroke = patColor;
    } else if (node.style === 'deprecated') {
      hexAttrs.class = 'node-hex-deprecated';
    } else {
      hexAttrs.class = 'node-hex';
    }
    ng.appendChild(el('polygon', hexAttrs));

    const iconGroup = el('g', { opacity: node.style === 'missing' ? '0.6' : node.style === 'deprecated' ? '0.46' : '1' });
    iconGroup.innerHTML = STATION_ICONS[node.stationType] || STATION_ICONS.resource;
    ng.appendChild(iconGroup);

    if (node.badge) {
      const bg = el('g', { transform: `translate(${fmt(r * 0.72)}, ${fmt(-r * 0.72)})` });
      bg.appendChild(el('rect', { class: 'node-badge-bg', x: '-6', y: '-6', width: '12', height: '12', rx: '6' }));
      const bt = el('text', { class: 'node-badge-text', x: '0', y: '3.2' });
      bt.textContent = node.badge;
      bg.appendChild(bt);
      ng.appendChild(bg);
    }

    ng.addEventListener('click', () => callbacks.onNodeClick?.(node.id));
    if (callbacks.onNodeHover) {
      ng.addEventListener('mouseenter', e => callbacks.onNodeHover?.(node, e as MouseEvent));
      ng.addEventListener('mouseleave', () => callbacks.onNodeHover?.(null));
    }
    nodeLayer.appendChild(ng);
  }
  viewport.appendChild(nodeLayer);

  // L4 — Horizontal Bundle Pills, Seed Hub Pill & Multi-Line Station Labels
  const labelLayer = el('g', { class: 'hex-layer-labels', 'pointer-events': 'none' });
  for (const bundle of layout.edgeBundles) {
    const color =
      bundle.style === 'deprecated'
        ? LINK_FAMILIES.deprecated[theme]
        : getPatternColor(bundle.patternKey, theme);
    const st = EDGE_STYLES[bundle.style];
    const relActive =
      !hasActiveHighlight ||
      bundle.patternKey === rawHighlight ||
      sharedRels.has(bundle.rel.trim().toLowerCase());

    const lg = el('g', {
      'data-rel-bundle': bundle.id,
      'data-rel-label': bundle.rel,
      transform: `translate(${fmt(bundle.labelPos[0])}, ${fmt(bundle.labelPos[1])})`,
      opacity: !relActive ? '0.22' : fmt(st.label_opacity)
    });
    const rectAttrs: Record<string, string | number> = {
      class: 'rel-bundle-pill-bg',
      x: fmt(-bundle.pillWidth * 0.5),
      y: fmt(-bundle.pillHeight * 0.5),
      width: fmt(bundle.pillWidth),
      height: fmt(bundle.pillHeight),
      rx: fmt(bundle.pillHeight * 0.5),
      stroke: color
    };
    if (bundle.isGhost) rectAttrs['stroke-dasharray'] = '4 3';
    lg.appendChild(el('rect', rectAttrs));
    const txt = el('text', { class: 'rel-bundle-pill-text', x: '0', y: '3.4', fill: color });
    txt.textContent = bundle.labelText;
    lg.appendChild(txt);
    labelLayer.appendChild(lg);
  }

  for (const node of layout.nodes) {
    const dimmed = hasActiveHighlight && !isNodeHighlighted(node);
    const lx = node.x + node.labelOffset[0];
    const ly = node.y + node.labelOffset[1];
    const lines = node.labelLines && node.labelLines.length > 0 ? node.labelLines : [node.label];

    if (node.isSeed) {
      const seedText = lines.join(' ');
      const pillW = Math.max(84, seedText.length * 7.8 + 24);
      const pillH = 24;
      const sg = el('g', {
        'data-seed-pill': node.id,
        'data-node-label': node.id,
        transform: `translate(${fmt(lx)}, ${fmt(ly)})`,
        opacity: '1'
      });
      sg.appendChild(el('rect', { class: 'seed-pill-bg', x: fmt(-pillW * 0.5), y: fmt(-pillH * 0.5), width: fmt(pillW), height: fmt(pillH), rx: '8' }));
      const stTxt = el('text', { class: 'seed-pill-text', x: '0', y: '4.2' });
      stTxt.textContent = seedText;
      sg.appendChild(stTxt);
      labelLayer.appendChild(sg);
      continue;
    }

    const lg = el('g', { 'data-node-label': node.id, opacity: dimmed ? '0.28' : '1' });
    const hTxt = el('text', { class: 'uri-label-halo', x: fmt(lx), y: fmt(ly), 'text-anchor': node.labelAnchor });
    const fTxt = el('text', { class: 'uri-label', x: fmt(lx), y: fmt(ly), 'text-anchor': node.labelAnchor });
    lines.forEach((line, idx) => {
      const hSpan = el('tspan', { x: fmt(lx), dy: idx === 0 ? '0' : '14' });
      hSpan.textContent = line;
      hTxt.appendChild(hSpan);
      const fSpan = el('tspan', { x: fmt(lx), dy: idx === 0 ? '0' : '14' });
      fSpan.textContent = line;
      fTxt.appendChild(fSpan);
    });
    lg.appendChild(hTxt);
    lg.appendChild(fTxt);
    labelLayer.appendChild(lg);
  }
  viewport.appendChild(labelLayer);

  svg.appendChild(viewport);
  container.appendChild(svg);
  return svg;
}
```

Update [src/ui/components/graph-panel.ts](src/ui/components/graph-panel.ts):
1. Import `getPatternColor` instead of `LINK_FAMILIES` from `../graph/hex-lace/tokens`.
2. Render `[data-legend-pattern]` swatch with `getPatternColor(pat.patternKey, theme)` and label `${pat.rtCode} · ${pat.headerLabel}`, plus `.graph-track-key` inline CSS hairline key inside `#graph-legend-bar`:

```ts
      <div class="graph-legend-bar" id="graph-legend-bar">
        ${layout.activePatterns.length > 0 ? layout.activePatterns.map(pat => {
          const color = getPatternColor(pat.patternKey, theme);
          const isActive = effectiveHighlight === pat.patternKey;
          return `
            <button class="legend-family-pill ${isActive ? 'active' : ''}" data-legend-pattern="${pat.patternKey}" aria-pressed="${isActive}" title="Click to isolate ${escapeHtml(pat.rtCode)} (${escapeHtml(pat.label)})">
              <span class="legend-swatch" style="background: ${color};"></span>
              <span class="legend-name">${escapeHtml(pat.rtCode)} · ${escapeHtml(pat.headerLabel)}</span>
              <span class="legend-count tabular-numbers">${pat.count}${pat.missingCount > 0 ? `+${pat.missingCount}?` : ''}</span>
            </button>
          `;
        }).join('') : `<span class="legend-empty-hint">Enter a seed URI or prescribe relations to populate RT-Pattern zones.</span>`}
        <div class="graph-track-key" aria-label="Track status key">
          <span class="track-key-item"><i class="track-sample declared"></i>Declared</span>
          <span class="track-key-item"><i class="track-sample inferred"></i>Missing</span>
          <span class="track-key-item"><i class="track-sample transport"></i>Transport</span>
        </div>
      </div>
```

3. Update `onNodeClick` and `onNodeHover` in `graph-panel.ts`:

```ts
          } else {
            const matchedNode = layout.nodes.find(n => n.id === nodeId);
            const relSummary = matchedNode?.incomingRels?.length
              ? matchedNode.incomingRels.join(', ')
              : state.links.find(l => l.target === nodeId || matchedNode?.allTargetUris.includes(l.target))?.rel || 'node';
            showToast('Node Inspected', `Inspecting rel="${relSummary}" in left panel.`, 'info');
          }
        },
        onNodeHover: (node, evt) => {
          if (!node) {
            tooltip.style.display = 'none';
            return;
          }
          const relHeading = node.isSeed
            ? 'SEED INTERCHANGE HUB'
            : node.incomingRels.length > 0
              ? `rel=${node.incomingRels.join(', ')}`
              : node.rel || node.stationType;
          const aliasNote = node.allTargetUris.length > 1 ? `+${node.allTargetUris.length - 1} merged alias URI(s)` : '';
          tooltip.innerHTML = `
            <div class="tooltip-rel">${escapeHtml(relHeading)}</div>
            <div class="tooltip-uri">${escapeHtml(node.fullUri)}</div>
            ${aliasNote ? `<div class="tooltip-meta">${escapeHtml(aliasNote)}</div>` : ''}
            ${node.provenance ? `<div class="tooltip-meta">Provenance: ${escapeHtml(node.provenance)}</div>` : ''}
          `;
          tooltip.style.display = 'block';
          updateTooltipPosition(evt);
        },
```

Append inline Track Key CSS rules to [src/style.css](src/style.css) right after `.legend-empty-hint`:

```css
.graph-track-key {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  font-size: 0.68rem;
  color: var(--text-secondary);
}

.track-key-item {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.track-sample {
  display: inline-block;
  width: 16px;
  height: 0;
  border-top-width: 2px;
  border-top-color: var(--text-secondary);
}

.track-sample.declared {
  border-top-style: solid;
}

.track-sample.inferred {
  border-top-style: dashed;
}

.track-sample.transport {
  border-top-style: dotted;
}
```

- [ ] **Step 4: Run full test suite & build**

Run: `npm test; if ($LASTEXITCODE -eq 0) { npm run build }`
Expected: ALL test files (45) pass with exit code `0`, and `npm run build` (`tsc && vite build`) exits `0`.

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/renderer.ts src/ui/components/graph-panel.ts src/style.css tests/hex-renderer.test.ts tests/graph.test.ts; git commit -m "feat(hex-lace): render metro colors, interchange hub, horizontal pills, multi-line labels, and track key"
```

---

## Self-Review Check
1. **Spec coverage:**
   - §3.1 Canonical URI normalization & station merging -> Task 3 (`uri-labels.ts`) + Task 5 (`topology-layout.ts`)
   - §3.2 Seed-prefix elision, numeric/profile prefixes, same-basename disambiguation, 2-line wrapping -> Task 3 + Task 5 + Task 6
   - §4.1–4.3 Concentric hex hop tiers, proportional pattern sectors, per-`rel` sub-wedges, `60°/45°` trunk-and-branch & hex bypass corridors -> Task 2 (`lattice.ts`) + Task 5 (`topology-layout.ts`)
   - §5.1–5.4 Unified WCAG-AA+ pattern colors, horizontal `rel=...` bundle pills, horizontal `RT-Pxx` headers, enlarged Interchange Hub -> Task 1 (`tokens.ts`) + Task 6 (`renderer.ts`)
   - §6.1–6.3 Horizontal 4-pass SAT placer, compact Track Key, `arms-mbon` 32-link benchmark -> Task 4 (`label-placer.ts`), Task 5 (`tests/hex-label-placer.test.ts`), Task 6 (`graph-panel.ts`, `style.css`)
2. **Placeholder scan:** Zero `TODO`/`TBD`/deferred placeholders; every helper signature, test block, and DOM hook is explicitly defined.
3. **Type consistency:** `HEX_GRID_TOKENS`, `getPatternColor`, `getPatternOnAccent`, `hexRingPoint`, `pointyHexRingVertices`, `snapMetroBearing`, `routeTrunkBranchPath`, `routeHexBypassPath`, `measurePillObb`, `measureMultiLineObb`, `obbIntersectsConvexPolygon`, `canonicalizeStationUri`, `measureBundlePillSize`, `measureZoneHeaderSize`, `resolveNonOverlappingLabels`, `HexEdgeBundleLabel`, and `[data-zone-header]` / `[data-rel-bundle]` / `[data-seed-pill]` align identically across all 6 tasks.
