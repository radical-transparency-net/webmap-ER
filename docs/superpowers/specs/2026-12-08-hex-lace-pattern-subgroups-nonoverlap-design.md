# Stable RT-Pattern Hex-Lace Subgroups & Collision-Free Label Placement

**Date:** 2026-12-08
**Status:** Proposed (Awaiting User Spec Review)
**Target Repo:** `webmap-ER`
**Builds On:** [2026-12-08-hex-lace-topology-pattern-docs-design.md](file:///c:/Users/cedricd/Documents/Github/webmap-ER/docs/superpowers/specs/2026-12-08-hex-lace-topology-pattern-docs-design.md)

## Problem Statement

1. **Wrong Subgroup Axis:** The current hex-lace layout groups links into L0 honeycomb zones by generic semantic families (`CONFORMITY & TYPING`, `DESCRIPTION & SERVICE`, etc.) instead of the **Radical Transparency Patterns (`RT-P01`–`RT-P09`)** relevant to the seed URI.
2. **Unstable Layout on Pattern Selection:** `buildHexTopologyLayout` currently consumes `state.activePatternId` to decide which missing links and zones are generated. Every time a user clicks or deselects an RT-pattern badge in the left triage panel, nodes and honeycomb zones appear, disappear, and jump between sectors.
3. **Overlapping Text Labels:** Station URI labels, rotated edge `rel=` labels, and L0 zone headers currently use fixed offsets without collision checking, causing text-on-text and text-on-hex overlaps (especially `ey - 6` zone titles overlapping borders/nodes and adjacent edge/station labels colliding).

---

## 1. Canonical RT-Pattern Subgroups & Decoupled Highlighting

### 1.1 Canonical Relation → Primary RT-Pattern Ownership (`src/ui/graph/hex-lace/tokens.ts`)

Preserve PR #1 `LINK_FAMILIES` (`conformity`, `conneg`, `identity`, `description`, `structure`, `lifecycle`, `discovery`, `transport`, `deprecated`, `other`) for **transit thread stroke colors** so every `rel=` thread retains its canonical `visuals-branding-design#1` color semantics.

Add canonical RT-Pattern subgroup metadata:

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
```

#### `PATTERN_GROUPS` Registry

| Key | `rtCode` | `label` | `shortLabel` | `accentFamily` |
| :--- | :--- | :--- | :--- | :--- |
| `PT-01` | `RT-P01` | `Profile Conformity` | `RT-P01 · PROFILE CONFORMITY` | `conformity` |
| `PT-02` | `RT-P02` | `Profile Composition` | `RT-P02 · PROFILE COMPOSITION` | `conformity` |
| `PT-03` | `RT-P03` | `Content Negotiation` | `RT-P03 · CONTENT NEGOTIATION` | `conneg` |
| `PT-04` | `RT-P04` | `Direct Metadata` | `RT-P04 · DIRECT METADATA` | `description` |
| `PT-05` | `RT-P05` | `Subsetting API` | `RT-P05 · SUBSETTING API` | `description` |
| `PT-06` | `RT-P06` | `Hostwide Discovery` | `RT-P06 · HOSTWIDE DISCOVERY` | `transport` |
| `PT-07` | `RT-P07` | `Catalog Assistance` | `RT-P07 · CATALOG ASSISTANCE` | `structure` |
| `PT-08` | `RT-P08` | `Large Linksets` | `RT-P08 · LARGE LINKSETS` | `discovery` |
| `PT-09` | `RT-P09` | `Release Linking` | `RT-P09 · RELEASE LINKING` | `lifecycle` |
| `OTHER` | `OTHER` | `Other Relations` | `OTHER RELATIONS` | `other` |

#### `resolvePrimaryPatternGroup(rel: string): PatternGroupKey`
Every link relation maps unambiguously to a single primary RT-Pattern home (no duplicate stations, no overlapping zones):
- `PT-01`: `profile`, `type`
- `PT-02`: `http://schema.org/haspart`, `schema:haspart`, `haspart`, `http://schema.org/ispartof`, `ispartof`
- `PT-03`: `alternate`, `self`, `canonical`
- `PT-04`: `describedby`, `describes`, `cite-as`, `author`, `license`
- `PT-05`: `service-desc`, `service-doc`, `service-meta`, `status`
- `PT-06`: `robots`, `sitemap`, `loc`, `rs:ln`, `redirect`
- `PT-07`: `item`, `collection`, `api-catalog`, `index`, `search`
- `PT-08`: `linkset`
- `PT-09`: `latest-version`, `predecessor-version`, `successor-version`, `version-history`
- `OTHER`: `deprecated` and all non-RT relations

#### `getRelationsForPattern(patternId: string): Set<string>`
Returns the normalized lowercase set of all required and recommended relations defined in `RT_PATTERNS` for `patternId` (via `getPatternById`), so highlighting a pattern in the renderer illuminates both its primary subgroup and any shared relations it depends on in other subgroups (e.g., `RT-P01` illuminating `describedby` in `RT-P04`, or `RT-P06` illuminating `profile`/`cite-as`).

---

### 1.2 Relevant Pattern Resolution & Layout Stability (`src/ui/graph/hex-lace/topology-layout.ts`)

**Core Invariant:** `buildHexTopologyLayout(seedUri, links, options)` **does NOT inspect `activePatternId`**. Changing or clearing `activePatternId` in the triage UI produces zero differences in nodes, edges, coordinates, or L0 honeycomb zones.

#### Updated `HexTopologyOptions` & Output Types
- Replace `activePatternId` layout dependency with optional `deducedPatternId?: string` (populated from `state.intakeSummary?.recommendedPatternId`).
- Add `patternKey: PatternGroupKey | 'hub'` to `HexStationNode`, `patternKey: PatternGroupKey` to `HexTransitEdge`, and `patternKey: PatternGroupKey` to `HexZone` (keeping `familyKey: LinkFamilyKey` on edges/nodes for PR #1 thread/node color semantics).
- Add `HexPatternSummary` and `activePatterns: HexPatternSummary[]` to `HexTopologyLayout`:
```ts
export interface HexPatternSummary {
  patternKey: PatternGroupKey;
  rtCode: string;
  label: string;
  accentFamily: LinkFamilyKey;
  count: number;
  missingCount: number;
}
```
(Retain `activeFamilies: HexFamilySummary[]` on `HexTopologyLayout` for compatibility with any caller inspecting semantic link family totals.)

#### `resolveRelevantPatterns(visibleLinks, report, deducedPatternId)`
1. Include every `'PT-01'`–`'PT-09'` that owns at least one visible RT link via `resolvePrimaryPatternGroup(l.rel)`.
2. Include every `'PT-01'`–`'PT-09'` whose `report.patterns` status is `'SATISFIED'` or `'PARTIAL'`.
3. Include `deducedPatternId` if it matches `'PT-01'`–`'PT-09'`.
4. **Fresh URI fallback:** If the seed URI has `0` visible RT links and no `deducedPatternId`, default to `['PT-01', 'PT-04']` so core profile conformity and direct metadata/PID gaps are shown immediately without requiring pattern selection.

#### Missing Gap Projection Under Relevant Subgroups
When `showMissingLinks !== false` and `report` is provided:
- Iterate the resolved relevant patterns (`PT-01`–`PT-09`). For each relevant pattern, collect its `missingRequired` and `missingRecommended` relations that are not already satisfied by `visibleLinks`.
- Deduplicate missing relations globally (`ghost-<rel>`). Assign each missing relation to its canonical primary pattern home `targetGroup = resolvePrimaryPatternGroup(rel)` (falling back to the requesting pattern only if `resolvePrimaryPatternGroup(rel) === 'OTHER'`), and ensure `targetGroup` is included in the active subgroup set.
- Sort active subgroup keys deterministically in canonical order:
  `['PT-01', 'PT-02', 'PT-03', 'PT-04', 'PT-05', 'PT-06', 'PT-07', 'PT-08', 'PT-09', 'OTHER']`.

---

### 1.3 Decoupled Visual Highlighting & Graph Panel (`renderer.ts` & `graph-panel.ts`)

#### Renderer Highlighting (`src/ui/graph/hex-lace/renderer.ts`)
- Replace `activeFamilyFilter` with `highlightedPatternKey?: PatternGroupKey | null` in `HexRenderOptions`.
- Determine whether highlighting applies: `hasActiveHighlight = !!highlightedPatternKey && highlightedPatternKey !== 'ALL' && layout.zones.some(z => z.patternKey === highlightedPatternKey)`.
- When `hasActiveHighlight` is `false` (either `'ALL'`, `null`, or the user selected a pattern in the left panel that isn't present in this URI's relevant topology), **every zone, edge, and station renders at full `opacity: 1`**.
- When `hasActiveHighlight` is `true`:
  - `sharedRels = getRelationsForPattern(highlightedPatternKey)`
  - A zone is highlighted if `z.patternKey === highlightedPatternKey` (gets `opacity: 1` and accent rim `.zone-box.zone-highlighted`: `stroke-opacity: 0.55; stroke-width: 1.85`), else dims to `opacity: 0.30`.
  - An edge is highlighted if `edge.patternKey === highlightedPatternKey || sharedRels.has(edge.rel.toLowerCase())` (`opacity: 1`), else dims to `opacity: 0.22`.
  - A station is highlighted if `node.isSeed || node.patternKey === highlightedPatternKey || layout.edges.some(e => (e.source === node.id || e.target === node.id) && (e.patternKey === highlightedPatternKey || sharedRels.has(e.rel.toLowerCase())))` (`opacity: 1`), else dims to `opacity: 0.28`.

#### Graph Panel (`src/ui/components/graph-panel.ts`)
- Pass `deducedPatternId: state.intakeSummary?.recommendedPatternId` to `buildHexTopologyLayout` — **never pass `state.activePatternId` to layout**.
- Compute `effectiveHighlight`: local legend pill selection (`manualPatternFilter`) if active, else `state.activePatternId !== 'ALL' ? (state.activePatternId as PatternGroupKey) : null`.
- Reset `manualPatternFilter = null` when `state.seedUri` changes.
- Toolbar stats pill displays `${totalDeclared} links · ${layout.activePatterns.length} patterns`.
- Legend bar (`#graph-legend-bar`) renders **RT-Pattern subgroup pills** (`data-legend-pattern="${pat.patternKey}"`, `aria-pressed="${isActive}"`) with swatch `LINK_FAMILIES[pat.accentFamily][theme]`, `${pat.rtCode} · ${pat.label}`, and count `${pat.count}${pat.missingCount > 0 ? '+' + pat.missingCount + '?' : ''}`.

---

## 2. Collision-Free Text Placement (SAT OBB Solver) & Structural Spacing

### 2.1 Structural Spacing (`src/ui/graph/hex-lace/topology-layout.ts`)

- **Base corridor distance from `(0, 0)`:** Increase from `3` to **`4` lattice steps** (`~180px` center-to-center) for primary subgroups `1..6`.
- **Overflow subgroups (`7..10`):** Place at outer radial step `7` along `[N, S, NE, SE, SW, NW]` so outer zones never intersect primary inner zones.
- **High-fanout sibling separation:** Within each subgroup, allocate targets at lateral spacing steps of `3` (`[0, 3, -3, 6, -6, ...]`) across staggered radial rings (`4, 6, 8, ...`) rather than adjacent cells (`±2`), guaranteeing clean room for stations, `rel=` labels, and URI labels.
- **Zone padding:** `computeHexHullZone(pts, gridR, 0.95)`.

### 2.2 2D Oriented Bounding Box & SAT Intersection (`src/ui/graph/hex-lace/lattice.ts`)

Add deterministic OBB geometry primitives:
```ts
export interface OrientedBox {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  angleDeg: number;
}
```
- `obbCorners(box: OrientedBox): [Point, Point, Point, Point]`: Computes the 4 rotated world-space corners.
- `obbIntersects(a: OrientedBox, b: OrientedBox, pad = 2): boolean`: Exact 4-axis Separating Axis Theorem projection across both boxes' local X/Y axes; returns `true` iff projections overlap on all 4 axes (with `pad` margin).
- `measureLabelObb(text: string, x: number, y: number, anchor: 'start' | 'middle' | 'end', fontSize: number, angleDeg = 0): OrientedBox`:
  - Uses conservative width `text.length * fontSize * 0.66 + 10` (covering monospace/sans halo stroke width) and height `fontSize + 8`.
  - Computes local horizontal shift from `anchor` (`start` → `+halfW - 4`, `end` → `-halfW + 4`, `middle` → `0`) and vertical baseline offset (`-fontSize * 0.30`), rotates into world space `(cx, cy)`, and returns the exact `OrientedBox`.

### 2.3 Deterministic Collision-Free Label Placer (`src/ui/graph/hex-lace/label-placer.ts`)

Create `src/ui/graph/hex-lace/label-placer.ts` exporting `resolveNonOverlappingLabels(...)`:

1. **Fixed Station Obstacles:** Every station & hub hex body is seeded as an obstacle `{ cx: n.x, cy: n.y, halfW: hexR + 6, halfH: hexR + 6, angleDeg: 0 }`.
2. **Greedy Deterministic Placement Order** (each placed label appends its `OrientedBox` to `obstacles`):
   - **Pass 1 — Seed Hub URI Label:** Evaluates compass candidates `['S', 'N', 'SW', 'SE', 'NW', 'NE']` at `hub_outer_r + 16` (plus extended ring `+34px`), selecting the first collision-free candidate.
   - **Pass 2 — Edge `rel=` Labels:** For each edge, iterates candidate spans & fractional positions `t ∈ [0.50, 0.38, 0.62, 0.30, 0.70, 0.22, 0.78]` crossed with perpendicular offsets `[13, -13, 22, -22, 32, -32, 42, -42]` (ordered to prefer the edge's `perpSign` side first). Selects the first candidate with zero collisions against all hex bodies and placed labels; falls back to the candidate with minimum overlap count if a pathological density occurs.
   - **Pass 3 — Station URI Labels:** For each non-seed station, evaluates outward sector compass `dir` first, then `['N', 'S', 'E', 'W', 'NE', 'SE', 'NW', 'SW']` at radial offset `node_r + 13`, followed by stepped offsets (`node_r + 28`, `node_r + 44`, `node_r + 60`) along `dir`, `N`, `S`, `E`, `W`. Updates `node.labelOffset` and `node.labelAnchor` to the first collision-free slot.
   - **Pass 4 — L0 Pattern Zone Headers:** For each `hex_hull` zone, computes `zoneCentroid` and evaluates candidate hull edges (sector outward edge first, then remaining edges in `edgeMap`). For each edge `(p0, p1)`, computes the true **outward unit normal** `(nx, ny)` verified by `(pMid - zoneCentroid) · (nx, ny) > 0`, and tests normal offsets `[14, 24, 34, 46, 58]` crossed with tangent shifts `[0, 26, -26, 52, -52]`. Places `zone.labelPos` completely outside the hull and collision-free against all hexes, edge labels, station labels, and prior zone headers.
3. **Label-Aware Viewport Bounds:** Return `labelBoxes: OrientedBox[]` from `resolveNonOverlappingLabels` so `buildHexTopologyLayout` expands `bounds` (`minX`, `minY`, `width`, `height`) around every node, zone vertex, AND every corner of every placed `OrientedBox` plus `24px` margin.

---

## 3. Edge Cases, Compatibility & Verification Plan

### 3.1 Edge Cases

| Scenario | Expected Behavior |
| :--- | :--- |
| **Fresh URI with 0 links and no `deducedPatternId`** | Instantiates `PT-01` and `PT-04` subgroups (or `0` zones if `showMissingLinks = false`). |
| **User clicks `RT-P01`..`RT-P09` or `ALL` in left panel** | Zero changes to `layout.nodes`, `layout.edges`, `layout.zones`, or coordinates; only highlights matching zone + shared relations if present in the graph. |
| **User selects a pattern in left panel not present on the URI** | All relevant zones remain at `opacity: 1` (never blanking or dimming the whole topology). |
| **All 9 RT-Patterns + Non-RT active simultaneously (10 subgroups)** | Subgroups 1–6 take primary 60° rays; subgroups 7–10 take outer radial corridors; SAT label placer resolves all URI, `rel=`, and zone labels with 0 overlaps. |
| **High fanout (8–20 targets in one pattern subgroup)** | Targets tile cleanly in staggered lattice columns with `>= 3` lateral steps; labels stagger across outer compass offsets with 0 overlaps. |
| **Bidirectional symmetric pair (`describedby` + `describes` in `RT-P04`)** | Canonical undirected lane bundling separates the two threads and their `rel=` labels cleanly on opposite sides. |

### 3.2 Testing Plan
- **New `tests/hex-label-placer.test.ts`:**
  - Verify `obbIntersects` SAT projection (aligned, rotated 60°, separated, touching/padded).
  - Assert **Zero-Overlap Invariant** (`obbIntersects === false` for every label-vs-label pair and label-vs-hex obstacle) across:
    1. 0-link baseline (`PT-01` + `PT-04` missing)
    2. 2-pattern bidirectional (`RT-P04` + `RT-P01`)
    3. 6-pattern active graph
    4. All-9-patterns + Non-RT dense graph (10 subgroups simultaneously)
    5. 8-item high-fanout `RT-P07` graph
    6. Multi-hop `RT-P02` (`profile` + `hasPart`) graph
- **Updated tests:**
  - `tests/hex-tokens.test.ts`: Test `PATTERN_GROUPS`, `resolvePrimaryPatternGroup`, and `getRelationsForPattern`.
  - `tests/hex-lattice.test.ts`: Test `obbCorners`, `obbIntersects`, and `measureLabelObb`.
  - `tests/hex-topology-layout.test.ts`: Test RT-Pattern L0 subgroups (`PT-01`..`PT-09` + `OTHER`), 0-link fallback (`PT-01`, `PT-04`), `deducedPatternId` inclusion, and **complete layout immutability when `activePatternId` changes**.
  - `tests/hex-renderer.test.ts`: Test `data-zone-pattern`, `highlightedPatternKey` cross-zone shared-relation illumination, and non-dimming when highlighted pattern is absent.
  - `tests/graph.test.ts`: Test RT-Pattern legend pills (`[data-legend-pattern="PT-01"]`), `aria-pressed`, and decoupled triage pattern switching leaving graph node coordinates unchanged.
  - `tests/graph-ghost-links.test.ts`: Update `PT-05` missing-link test to pass `deducedPatternId: 'PT-05'` (since `activePatternId` no longer mutates layout content) and verify stable `PT-01`/`PT-04` gap projection.
- **Verification Gates:** Both `npm test` and `npm run build` (`tsc && vite build`) pass with exit code 0.
