# 60° Hex-Lace Topology Revamp, Preset Removal & Searchable Pattern Documentation

**Date:** 2026-12-08
**Status:** Proposed (Awaiting User Spec Review)
**Target Repo:** `webmap-ER`

## References

- **60° Hex-Lace Transit Cartography PR:** `https://github.com/radical-transparency-net/visuals-branding-design/pull/1` (`cartography/DESIGN.md`, `cartography/SCHEMA.md`, `cartography/tokens.json`, `cartography/icons.json`, `src/rt_plot/lattice.py`, `src/rt_plot/render_svg.py`)
- **Radical Transparency Portal (HashRouter SPA):** `https://radical-transparency.net/`
  - Pattern Catalog: `https://radical-transparency.net/#/patterns`
  - Individual Pattern Pages: `https://radical-transparency.net/#/patterns/rt-p01` through `https://radical-transparency.net/#/patterns/rt-p10`
  - Tools: `https://radical-transparency.net/#/tools`
  - Semantic Assets: `https://radical-transparency.net/#/semantic-assets`
  - Community: `https://radical-transparency.net/#/community`
- **Formal ReSpec Specification:** `https://radical-transparency-net.github.io/spec-linkset-usage-patterns/#rt-p01` through `#rt-p10`
- **Specification Source Markdown:** `https://github.com/radical-transparency-net/spec-linkset-usage-patterns/blob/main/rt-pXX-....md`

---

## Executive Summary

This specification defines three coordinated improvements to `webmap-ER`:

1. **60° Hex-Lace Network Topology Revamp:** Replace the flat radial circle graph in `src/ui/graph/renderer.ts` with a native TypeScript implementation of the Radical Transparency 60° Hex-Lace Transit Cartography (`rt-linkmap/v1`) from `visuals-branding-design#1`. The seed URI sits at the center as a double-rim Interchange Hub (`type+`), and link relations radiate along 60°/90° lattice corridors grouped into color-coded semantic families. Only families relevant to the seed URI are instantiated, each framed in an L0 monochrome honeycomb (`hex_hull`) background zone, with multi-hop support, parallel lane bundling, pan/zoom, interactive family legend filtering, and full light/dark polarity sync.
2. **Sample Preset Removal:** Delete `src/core/rt/presets.ts` and remove all hardcoded sample preset selectors, intake cards, and tour jumpstarts across the header, triage panel, layout, spotlight tour, tutorial modal, and tests.
3. **Enriched Searchable Pattern Documentation (`RT-P01`–`RT-P10`):** Expand `src/core/rt/patterns.ts` with full searchable documentation (goal, motivation, when-to-use guidance, copyable HTTP/Linkset/XML snippets, standards, related patterns, and `radical-transparency.net` links). Replace the empty-state preset grid with an Inline Searchable Pattern Guide, add a searchable Pattern Reference Modal accessible from the header and active HUD, display `RT-P01`–`RT-P09` across UI labels (preserving `PT-01`–`PT-09` internally for GRMP `rt-test.yaml` and session-fragment compatibility), and include `RT-P10` (*Detached Local Storage*) as a reference-only pattern in the guide.

---

## 1. 60° Hex-Lace Topology Engine & Interactive Graph Panel

### 1.1 Architecture & File Layout

Create a focused, modular cartography engine under `src/ui/graph/hex-lace/`:

| File | Responsibility |
| :--- | :--- |
| `src/ui/graph/hex-lace/tokens.ts` | 1:1 TypeScript port of PR #1 `tokens.json`: grid constants, light/dark surface palettes, edge styles, semantic link families, and `resolveLinkFamily(rel)` classifier. |
| `src/ui/graph/hex-lace/icons.ts` | 1:1 TypeScript port of PR #1 `icons.json`: 13 normalized vector station glyphs in `[-8.5, +8.5]` + `inferStationType(rel, uri, isSeed)`. |
| `src/ui/graph/hex-lace/lattice.ts` | Pure odd-r pointy-top lattice math, compass stepping, symmetric lane slot offsetting, hex-rim boundary trimming, corner filleting, and Sutherland-Hodgman 6-half-plane `hex_hull` zone computation. |
| `src/ui/graph/hex-lace/topology-layout.ts` | Deterministic URI-to-HexLayout planner (`buildHexTopologyLayout`): assigns dynamic semantic sectors, expands high-fanout clusters, chains multi-hop anchors, builds L0 `hex_hull` family zones, projects missing pattern gaps, and computes label-aware bounds. |
| `src/ui/graph/hex-lace/renderer.ts` | Deterministic 5-layer SVG serializer (`renderHexLaceGraph`): L0 honeycomb zones, L1 ghosted *tullegrond* backdrop with radial mask, L2 filleted transit threads + chevrons + docking beads, L3 hex stations + icons + selection halo, L4 two-pass haloed labels. |
| `src/ui/graph/renderer.ts` | Facade/compatibility adapter preserving `RT_RELS`, `isRtRelation`, `buildGraphModel`, and `renderSvgGraph` signatures where useful while delegating to `hex-lace`. |
| `src/ui/components/graph-panel.ts` | Interactive graph host: toolbar toggles (`Hide/Show Missing`, `Non-RT Links (N)`, `-`/`Fit`/`+` zoom, relation count), pointer pan/wheel zoom, interactive family legend strip, hover tooltip, and `subscribeTheme()` reactivity. |

### 1.2 Visual Tokens & Symbology (`tokens.ts` & `icons.ts`)

#### Grid Constants (`HEX_GRID_TOKENS`)
- `r`: `26.0` (outer lattice hex radius; `DX = Math.sqrt(3) * 26 ≈ 45.033px`, `DY = 1.5 * 26 = 39.0px`)
- `node_r`: `18.5` (standard station hex radius)
- `hub_r`: `21.5` (inner hub hex radius)
- `hub_outer_r`: `26.0` (outer hub lace rim radius + 6 corner pin dots)
- `lane_step`: `9.5` (perpendicular lane separation for parallel threads)
- `fillet_r`: `14.0` (quadratic Bézier corner fillet radius)
- `chevron_step`: `45.0` (spacing between directional chevrons along straight spans)

#### Dual-Polarity Surface Tokens (`SURFACE_TOKENS`)

| Token | Light (`light`) | Dark (`dark`) |
| :--- | :--- | :--- |
| `bg` | `#ffffff` | `#0b1c30` |
| `card_bg` | `#f8f9ff` | `#0b1c30` |
| `ink` | `#0b1c30` | `#eef4ff` |
| `muted` | `#455264` | `#9db0ca` |
| `mesh_stroke` | `#0b1c30` | `#dbe8ff` |
| `mesh_opacity` | `0.085` | `0.10` |
| `mesh_pin_opacity` | `0.135` | `0.155` |
| `node_fill` | `#ffffff` | `#0b1c30` |
| `node_rim` | `#0b1c30` | `#eaf1ff` |
| `zone_fill` | `#0b1c30` | `#dbe8ff` |
| `zone_opacities` | `[0.032, 0.062, 0.095]` | `[0.045, 0.082, 0.125]` |
| `zone_border_opacity` | `0.16` | `0.24` |
| `halo` | `#ffffff` | `#0b1c30` |

#### Edge Styles (`EDGE_STYLES`)
- `declared` (discovered RT & non-RT explicit links): `stroke_width: 2.9`, `dasharray: null`, `chevron_scale: 1.0`, `opacity: 1.0`, `label_opacity: 1.0`
- `inferred` (projected missing pattern relations / ghost gaps): `stroke_width: 2.5`, `dasharray: '7 5'`, `chevron_scale: 0.92`, `opacity: 0.58`, `label_opacity: 0.78`
- `transport` (HTTP redirects, `robots.txt`, `sitemap.xml` `loc`/crawl hops): `stroke_width: 1.85`, `dasharray: '2.5 4.5'`, `chevron_scale: 0.85`, `opacity: 1.0`, `label_opacity: 1.0`
- `deprecated` (deprecated anti-pattern relations): `stroke_width: 2.1`, `dasharray: '3 4'`, `chevron_scale: 0.9`, `opacity: 0.78`, `label_opacity: 0.85`

#### Semantic Link Families (`LINK_FAMILIES`)

| Family Key | Label | Mapped Relations (case-insensitive) | Light Color | Dark Color |
| :--- | :--- | :--- | :--- | :--- |
| `conformity` | Conformity & Typing | `profile`, `http://schema.org/haspart`, `schema:haspart`, `haspart`, `http://schema.org/ispartof`, `ispartof`, `type` | `#1c4ed8` | `#729eff` |
| `conneg` | Content Negotiation | `alternate` | `#037599` | `#4cc9f0` |
| `identity` | Identity & Citation | `cite-as`, `self`, `canonical` | `#0e7c61` | `#43d1a8` |
| `description` | Description & Service | `describedby`, `describes`, `service-desc`, `service-doc`, `service-meta`, `status` | `#527a26` | `#97c95c` |
| `structure` | Structure & Membership | `collection`, `item` | `#b85d19` | `#f09a4e` |
| `lifecycle` | Lifecycle & Versioning | `latest-version`, `predecessor-version`, `successor-version`, `version-history` | `#a62c4b` | `#f07896` |
| `discovery` | Linksets & Discovery | `linkset`, `api-catalog`, `rs:ln` | `#7a3b8c` | `#c98bdb` |
| `transport` | HTTP & Crawl Mechanics | `redirect`, `robots`, `loc`, `sitemap` | `#5c6778` | `#9aa6ba` |
| `deprecated` | Deprecated Anti-pattern | `deprecated` | `#b4232c` | `#f2747c` |
| `other` | Other Relations | Any non-RT link (rendered only when Non-RT toggle is enabled) | `#64748b` | `#94a3b8` |

Note: `resolveLinkFamily(rel)` normalizes `rel.toLowerCase().trim()` and returns `{ familyKey, isRt }` (`isRt` is `true` for the 9 PR #1 families and `false` for `other`). To preserve continuity with `RT_RELS` in `src/ui/graph/renderer.ts`, `author` and `license` also map to `description` (`isRt: true`), and `index` and `search` map to `discovery` (`isRt: true`).

#### 13 Station Icons (`STATION_ICONS` & `inferStationType`)
Port all 13 SVG path/shape fragments verbatim from `icons.json`:
`resource`, `concept`, `representation`, `pid`, `profile`, `metadata`, `linkset`, `api`, `subset`, `catalog`, `sitemap`, `robots`, `version`.

`inferStationType(rel, uri, isSeed)` rules:
- Seed node (`isSeed === true`): `'catalog'` if URI path includes `catalog` or `collection`; `'api'` if URI path includes `/api` or `openapi`; otherwise `'resource'` (rendered with `style: 'hub'`).
- `rel === 'profile'` or `hasPart`/`isPartOf` or `type`: `'profile'`
- `rel === 'alternate'`: `'representation'`
- `rel === 'cite-as'` or `canonical` or `self` (or `doi.org` / `handle.net` / `w3id.org` URI): `'pid'`
- `rel === 'describedby'` or `describes` or `license` or `author`: `'metadata'`
- `rel === 'service-desc'` or `service-doc` or `service-meta` or `status`: `'api'`
- `rel === 'linkset'` or `api-catalog`: `'linkset'` (or `'catalog'` for `api-catalog`)
- `rel === 'collection'` or `item` or `index` or `search`: `'catalog'` (or `'subset'` if URI contains query params `?` and `item`)
- `rel === 'latest-version'` or `predecessor-version` or `successor-version` or `version-history`: `'version'`
- `rel === 'sitemap'` or `loc` or URI ends with `sitemap.xml`: `'sitemap'`
- `rel === 'robots'` or URI ends with `robots.txt`: `'robots'`
- Fallback: `'resource'`

### 1.3 Lattice Geometry Primitives (`lattice.ts`)

All coordinates live on the odd-r pointy-top hexagonal lattice (`HEX_DIRS`: `E`, `SE`, `SW`, `W`, `NW`, `NE`):

- `hexToPx(col, row, gridR)`: Converts `(col, row)` with odd-row shift `+0.5 * DX`.
- `pointyHexVertices(cx, cy, r)`: Returns 6 vertices at angles `30° + 60° * k`.
- `stepCompass(col, row, dir, steps)`: Parity-aware stepping along `{E, W, NE, SE, NW, SW, N, S}` so every edge segment stays on `{0°, ±60°, ±90°, ±120°, 180°}`.
- `slotOffsets(n)` & `offsetPolyline(pts, offset)`: Symmetric perpendicular lane offsets (`lane_step = 9.5`) for parallel links sharing endpoints.
- `trimPolylineToHexes(pts, srcCenter, srcR, tgtCenter, tgtR)`: Binary-search (`sdPoly`) trimming so threads terminate flush on source and target hex boundaries.
- `buildFilletedPath(pts, filletR)`: Generates rounded `Q` corner fillets (`fillet_r = 14`) and returns straight `spans` for chevron placement and rotated relation labels.
- `computeHexHullZone(points, gridR, padDx, expand)`: Computes the minimal 6-half-plane convex honeycomb hull (`HEX_DIRS` normals) snapped upward to `DX / 2`, clipped via Sutherland-Hodgman, returning `{ points, edgeMap }` so zone labels align along clean outer hex edges (`NE`, `NW`, `E`, `W`, `SE`, `SW`).

### 1.4 Deterministic Dynamic Layout (`topology-layout.ts`)

Function signature:
```ts
export function buildHexTopologyLayout(
  seedUri: string,
  links: DiscoveredLink[],
  options?: HexTopologyOptions
): HexTopologyLayout
```
Where `HexTopologyOptions` includes:
- `showMissingLinks?: boolean` (default `true`)
- `showNonRtLinks?: boolean` (default `false`)
- `report?: DiagnosticReport`
- `activePatternId?: string`
- `activeFamilyFilter?: string | null`
- `provenanceHistory?: RelationProvenance[]`

Layout algorithm:
1. **Seed Interchange Hub:** Place `seedUri` (or `'https://example.org/resource'` fallback) at lattice cell `(0, 0)` with `style: 'hub'`, `stationType: inferStationType('', seedUri, true)`.
2. **Filter & Classify Relations:**
   - Partition `links` into RT links (`resolveLinkFamily(l.rel).isRt === true`) and Non-RT links (`isRt === false`). Track `nonRtCount` for the toolbar badge.
   - Include Non-RT links only if `showNonRtLinks === true`.
   - When `showMissingLinks && report` is enabled, collect unresolved relations (`missingRequired` + `missingRecommended` for `activePatternId`, or `report.gaps` when `'ALL'`) that are not already satisfied by `links`, creating ghost targets (`id: 'ghost-' + rel`, `isGhost: true`).
3. **Relevant Families Only:** Group edges (discovered + projected missing) by `familyKey`. Any family with `0` edges is **not instantiated** (neither nodes nor L0 zone are created).
4. **Dynamic Sector Assignment:**
   - Ordered canonical directions: `['NE', 'E', 'SE', 'SW', 'W', 'NW']` (6 primary 60° rays).
   - If ≤ 6 populated families exist, assign each populated family to one distinct primary ray in balanced radial order (e.g., 1 family → `E`; 2 → `E, W`; 3 → `NE, SE, W`; 4 → `NE, SE, SW, NW`; 5–6 → spread across the 6 rays).
   - If > 6 populated families exist simultaneously, assign the additional families to secondary outer corridors (`N` via `2N`, `S` via `2S`, or `NE+E` sub-lanes at step distance ≥ 5) so zones remain disjoint.
5. **Multi-Node & High-Fanout Placement per Sector:**
   - Let base step distance from `(0, 0)` be `3` lattice units along the sector's primary direction (leaving room for a clear transit corridor, chevrons, and `rel=` label).
   - When a family has `k` distinct direct target URIs:
     - `k = 1`: placed at step `3` along the sector ray.
     - `k > 1`: placed in a compact lattice fan/chevron cluster around step `3..5` (alternating lateral perpendicular hex offsets `±2` rows/cols) so every target node has ≥ 2 lattice steps of separation and never overlaps labels or sibling hubs.
   - **Multi-Hop Anchors:** For links whose `anchor` is a non-seed URI already placed in the layout (e.g. a `linkset` endpoint, secondary `describedby` record, `robots.txt` → `sitemap.xml` → `seed`, or `profile` → `hasPart` sub-profile), attach the hop to that anchor node and step `2–3` units further outward along the parent sector's ray. Guard against cycles using a `visited` set (`maxDepth = 3`).
   - **Parallel Edges:** Edges sharing the exact same `(sourceId, targetId)` pair receive `slotOffsets(n)` perpendicular lanes (`lane_step = 9.5`) and staggered `at` positions along the span so every `rel=` label stays readable.
6. **L0 Monochrome Honeycomb Zones:**
   - For each populated family, collect the pixel centers of all member stations (discovered + ghost stations belonging to that family, excluding the central seed hub `(0, 0)`).
   - Compute `computeHexHullZone(memberPoints, grid.r, 0.85)` so each relevant family is visually framed by its own dashed slate honeycomb polygon (`shade: 0`), with an upright uppercase family label (`conformity` → `CONFORMITY & TYPING`, etc.) positioned along the outward-facing hex edge (`edgeMap[sectorDir]`).
7. **Bounding Box:** Compute tight bounds across all zone polygons, node hulls, and label bounding boxes plus margin (`36px`) for `viewBox` and auto-fit.

### 1.5 Deterministic 5-Layer SVG Renderer (`hex-lace/renderer.ts`)

`renderHexLaceGraph(container, layout, callbacks, options)` emits static literal colors from `SURFACE_TOKENS[theme]` (`'light'` or `'dark'`, determined from `getCurrentTheme()`):

1. **L0 — Monochrome Honeycomb Zones:** `<g class="hex-layer-zones">` rendering each populated family's `hex_hull` polygon (`fill-opacity: zone_opacities[0]`, dashed `stroke-dasharray: 5 4`), plus rotated upright two-pass haloed zone tag (`zone-tag-halo` + `zone-tag`). When a family filter is active, non-matching zones dim to `opacity: 0.25`.
2. **L1 — Ghosted *Tullegrond* Backdrop:** `<g class="hex-layer-mesh">` rendering the pointy-top 60° hex grid aligned to `(0, 0)` (`0.7px` hairline + `1.05px` vertex pins) masked by an SVG `<radialGradient>` (`#ffffff` center → `#282828` edge).
3. **L2 — Transit Threads, Chevrons & Docking Beads:** `<g class="hex-layer-edges">` rendering:
   - Filleted SVG `<path>` trimmed flush to source/target hex rims (`node_r` or `hub_outer_r`), colored by `LINK_FAMILIES[edge.familyKey][theme]` and styled by `EDGE_STYLES[edge.style]`.
   - Haloed directional chevrons (`M -4.2 -3.3 L 3.4 0 L -4.2 3.3 L -1.8 0 Z`) spaced every `45px` along straight spans (`>= 26px`).
   - Docking bead `<circle r="2.7">` at the target hex boundary.
4. **L3 — Hexagonal Stations & Glyphs:** `<g class="hex-layer-nodes">` with `data-node-id` and `class="graph-node ..."` for click/hover interaction:
   - **Seed Hub (`style: 'hub'`):** Inner pointy-top hex (`r = 21.5`) + outer double lace rim (`r = 26.0`, `hub-ring`) + 6 corner pin dots (`hub-pin`).
   - **Normal Station (`style: 'normal'`):** Single-rim pointy-top hex (`r = 18.5`).
   - **Missing / Ghost Station (`style: 'missing'`):** Pointy-top hex (`r = 18.5`) with dashed amber/family rim (`stroke-dasharray: 4 3`), translucent fill, muted icon (`opacity: 0.55`), and corner `?` badge pill.
   - **Deprecated Station (`style: 'deprecated'`):** Dashed crimson rim (`#b4232c` / `#f2747c`) with muted icon (`opacity: 0.46`).
   - **Selection Halo:** Outer dashed cobalt/amber hex ring (`r + 5.5`) when `node.id === selectedNodeId`.
   - **Station Icon:** Centered `<g>` injecting the normalized SVG fragment from `STATION_ICONS[node.stationType]`.
5. **L4 — Haloed Labels:** `<g class="hex-layer-labels">` rendering:
   - `rel=` edge labels (`rel-label-halo` + `rel-label`) rotated upright along the span bearing (`(-90°, +90°]`) in monospace (`JetBrains Mono`), colored by link family.
   - Station URI/path labels (`uri-label-halo` + `uri-label`) placed at compass offsets outward from the station hex (`N`, `S`, `NE`, `SE`, `SW`, `NW`) to avoid intersecting incoming threads.

### 1.6 Interactive Graph Panel (`src/ui/components/graph-panel.ts`) & Store Updates (`src/core/state/store.ts`)

- **Toolbar:**
  - `#btn-toggle-ghost-links`: `Hide Missing` / `Show Missing`
  - `#btn-toggle-non-rt`: `Non-RT Links (${nonRtCount})` toggle (updates `store.setShowNonRtLinks`)
  - Zoom controls: `#btn-zoom-out`, `#btn-zoom-fit`, `#btn-zoom-in`
  - Link counter badge: e.g. `5 RT links · 2 families`
- **Pan & Zoom Viewport:**
  - Wrapper `<svg>` supports pointer drag panning (`pointerdown`/`pointermove`/`pointerup` with click threshold `< 4px` so node clicks still fire cleanly) and wheel zoom (`0.4x` – `3.0x`), plus `Fit` reset.
  - Preserves current pan/zoom transform when selecting nodes; resets to auto-fit only when `seedUri` changes or `Fit` is clicked.
- **Interactive Family Legend Strip:**
  - Displayed below/above the canvas inside `.graph-panel`, listing **only** the populated `familyKey`s for the active graph (color swatch + family label + link count).
  - Clicking a family pill toggles `activeFamilyFilter` (dimming other zones/edges/nodes to focus on that family's relations).
- **Hover Tooltip:** Floating `.graph-tooltip` inside `.graph-canvas-container` showing full URI, `rel`, `type`/`profile` attributes (if present), and provenance source.
- **Theme Subscription:** `createGraphPanel` subscribes to `subscribeTheme()` and re-renders the SVG immediately when the user switches Light ↔ Dark mode, preserving pan/zoom.
- **Store Multi-Link Preservation (`src/core/state/store.ts`):**
  - Update `AppState.ui` to add `showNonRtLinks: boolean` (default `false`) and `setShowNonRtLinks(show: boolean)`.
  - Update `answerQuestion` and `answerQuestionWithProvenance` to deduplicate links by `(l.rel.toLowerCase(), l.target, l.anchor || '')` instead of overwriting any existing link with the same `rel` (so multiple `alternate`, `profile`, `item`, or `describedby` links extracted for a URI are all preserved and visualized).
  - Add `updateLinkTarget(oldTarget: string, rel: string, newTarget: string)` for the Node Inspector edit action so editing a single node replaces that specific `(oldTarget, rel)` link in place.

---

## 2. Sample Preset Removal & Clean Intake / Tour Flow

All sample presets are removed across the application:

1. **Delete `src/core/rt/presets.ts`.**
2. **`src/ui/components/header.ts`:**
   - Remove `SAMPLE_PRESETS` import, `#preset-select` `<select>` element, and its `change` listener.
   - Add `#btn-pattern-docs` (`Pattern Docs`) button in `.header-actions` so users can open the searchable Pattern Reference modal from anywhere.
3. **`src/ui/components/triage-panel.ts`:**
   - Remove `SAMPLE_PRESETS` import and the preset auto-injection block in `runDiagnosisForUri`.
   - Update `#seed-uri-input` placeholder from `"https://example.org/dataset (enter URI or pick preset below)"` to `"https://example.org/dataset"`.
   - Remove `.intake-hero-presets` / `.preset-cards-grid` and replace it with the Inline Searchable Pattern Guide (`renderInlinePatternGuide`).
4. **`src/ui/layout.ts`:**
   - Remove `SAMPLE_PRESETS` import and the `onLaunchPreset` callbacks passed to `createSpotlightTour` and `createExportModal`/tour triggers.
   - Wire `onOpenPatternDocs(patternId?: string)` modal launcher shared by `createHeader` and `createTriagePanel`.
5. **`src/ui/components/spotlight-tour.ts` & `src/ui/components/tutorial-modal.ts`:**
   - Remove `onLaunchPreset` parameter and `#btn-spotlight-preset` / `#btn-launch-preset` buttons.
   - Update tour copy: remove `"or pick a marine preset from the header"`, replace `PT-01 to PT-09` display references with `RT-P01 to RT-P09`, and describe the 60° Hex-Lace Topology (semantic family zones, hex stations, missing ghost nodes) and Pattern Docs explorer.
6. **`src/core/triage/intake-model.ts`:**
   - Update line 131 fallback evidence text `'Preset default profile'` → `'Suggested default profile'`.
7. **`src/style.css`:**
   - Remove unused `.preset-dropdown`, `.intake-hero-presets`, `.preset-cards-grid`, `.btn-preset-card*`, `.preset-card-*`, and `.preset-target-tag` CSS rules.

---

## 3. Enriched Searchable Pattern Documentation (`RT-P01`–`RT-P10`) & `radical-transparency.net` Channels

### 3.1 Canonical Pattern Model (`src/core/rt/patterns.ts`)

Add `RT_CHANNELS` constant pointing to the live `radical-transparency.net` portal sections:
```ts
export const RT_CHANNELS = {
  home: 'https://radical-transparency.net/',
  patterns: 'https://radical-transparency.net/#/patterns',
  tools: 'https://radical-transparency.net/#/tools',
  semanticAssets: 'https://radical-transparency.net/#/semantic-assets',
  community: 'https://radical-transparency.net/#/community',
  respecSpec: 'https://radical-transparency-net.github.io/spec-linkset-usage-patterns/'
} as const;
```

Extend `RTPatternDef`:
```ts
export interface RTPatternDef {
  id: string; // Internal GRMP/state ID: "PT-01".."PT-09" (and "PT-10" for RT-P10)
  rtCode: string; // Canonical display code: "RT-P01".."RT-P10"
  slug: string; // URL slug: "rt-p01".."rt-p10"
  name: string;
  summary: string;
  goal: string;
  motivation: string;
  whenToUse: string[];
  roles: string[];
  requiredRelations: string[];
  recommendedRelations: string[];
  encodingTitle: string;
  encodingLanguage: 'http' | 'json' | 'xml';
  encodingSnippet: string;
  relatedPatterns: string[]; // rtCodes e.g. ['RT-P02', 'RT-P03']
  standards: Array<{ label: string; url: string }>;
  docUrl: string; // https://radical-transparency.net/#/patterns/rt-pXX
  respecUrl: string; // https://radical-transparency-net.github.io/spec-linkset-usage-patterns/#rt-pXX
  specSourceUrl: string; // https://github.com/radical-transparency-net/spec-linkset-usage-patterns/blob/main/...
  grmpTestType: string; // "PT-01".."PT-09"
  referenceOnly?: boolean; // true for RT-P10
  cautionNote?: string;
}
```

#### Canonical Pattern Entries
- **`RT_PATTERNS` (`RT-P01`–`RT-P09`):** Used for diagnostic scoring, Pattern Matrix Strip, Provenance Review, and GRMP `rt-test.yaml` generation:
  - `PT-01` / `RT-P01` — *Profile Conformity Declarations* (`https://radical-transparency.net/#/patterns/rt-p01`)
  - `PT-02` / `RT-P02` — *Profile Composition* (`https://radical-transparency.net/#/patterns/rt-p02`)
  - `PT-03` / `RT-P03` — *Content Negotiation Menu* (`https://radical-transparency.net/#/patterns/rt-p03`)
  - `PT-04` / `RT-P04` — *No Landing (Intermediate) Page Solution* (`https://radical-transparency.net/#/patterns/rt-p04`)
  - `PT-05` / `RT-P05` — *Subsetting API* (`https://radical-transparency.net/#/patterns/rt-p05`)
  - `PT-06` / `RT-P06` — *Hostwide Resource Discovery* (`https://radical-transparency.net/#/patterns/rt-p06`)
  - `PT-07` / `RT-P07` — *Catalogue Assisted Resource Exposure* (`https://radical-transparency.net/#/patterns/rt-p07`)
  - `PT-08` / `RT-P08` — *Large Linkset Split-up* (`https://radical-transparency.net/#/patterns/rt-p08`)
  - `PT-09` / `RT-P09` — *Release Linking* (`https://radical-transparency.net/#/patterns/rt-p09`)
- **`RT_ALL_PATTERNS` (`RT-P01`–`RT-P10`):** Extends `RT_PATTERNS` with:
  - `PT-10` / `RT-P10` — *Detached Local Storage* (`referenceOnly: true`, `docUrl: 'https://radical-transparency.net/#/patterns/rt-p10'`, `cautionNote` explaining that `RT-P10` applies to client-side `*.ls.json` sidecar files for downloaded assets rather than HTTP server link graphs).
- **Helpers:**
  - `getPatternById(idOrCodeOrSlug)`: Matches `p.id`, `p.rtCode`, or `p.slug` case-insensitively across `RT_ALL_PATTERNS`.
  - `searchPatterns(query: string, patterns = RT_ALL_PATTERNS)`: Splits trimmed query into whitespace-separated lowercase tokens and returns patterns where **every** token matches at least one of `rtCode`, `id`, `name`, `summary`, `goal`, `motivation`, `whenToUse`, `requiredRelations`, `recommendedRelations`, `roles`, or `standards`.

### 3.2 `RT-PXX` Display & Link Updates Across Existing Modules

- **`src/ui/components/triage-panel.ts`:**
  - Pattern Matrix Strip, Active HUD badge, Provenance Review Matrix switchers, Node Inspector, and Sitemap card display `p.rtCode` (`RT-P01`–`RT-P09`) while keeping `data-pattern="${p.id}"` (`PT-01`–`PT-09`) so `AppStore.activePatternId`, URL fragments, and `yaml-test.ts` remain 100% backward compatible.
  - Active HUD adds:
    - Concise `activePatternDef.summary` under the active pattern row.
    - `#btn-hud-pattern-docs` (`Pattern Docs`) button opening the Pattern Reference modal on the active pattern.
    - Direct `<a href="${activePatternDef.docUrl}" target="_blank" rel="noopener noreferrer">` link (`${activePatternDef.rtCode} on radical-transparency.net ↗`) in `.hud-standards-bar`.
- **`src/core/export/it-ticket.ts` & `src/core/export/agent-plan.ts`:**
  - Update pattern specification links from the legacy `github.com/eosc-semantic-interop/...` URLs to `patternDef.docUrl` (`https://radical-transparency.net/#/patterns/rt-pXX`) and include `patternDef.rtCode` alongside `patternDef.id` (e.g. `RT-P01` / `PT-01`).

### 3.3 Searchable Pattern Documentation UI (`src/ui/components/pattern-docs.ts`)

1. **`renderInlinePatternGuide(container, options)` (Empty / Intake State):**
   - Rendered inside `.intake-hero-card` below the empty-state explanation, replacing the preset cards.
   - Includes:
     - Live search `<input id="pattern-guide-search">` (`placeholder="Search patterns by keyword, relation (cite-as, alternate, linkset), or RFC..."`).
     - Quick topic/relation filter chips (`All`, `profile`, `describedby`, `cite-as`, `alternate`, `service-desc`, `sitemap`, `linkset`, `latest-version`, `sidecar`).
     - Responsive grid of pattern cards (`RT-P01`–`RT-P10`) showing `rtCode` pill, optional `Reference Only` pill (`RT-P10`), title, `summary`, key relation tags, **"View Details"** button (`onOpenModal(pattern.rtCode)`), and direct **"radical-transparency.net ↗"** link (`pattern.docUrl`).
     - Empty-search state with **"Clear Search"** button when no patterns match.
     - Channel links bar at the bottom (`Patterns`, `Semantic Assets`, `Tools`, `Community` on `radical-transparency.net`).

2. **`createPatternDocsModal(onClose, initialPatternId?)` (Global Searchable Reference Modal):**
   - Opened from Header `#btn-pattern-docs` or Active HUD `#btn-hud-pattern-docs`.
   - Accessible modal (`role="dialog"`, `aria-modal="true"`, Escape key and backdrop click to close).
   - Two-pane layout (stacks cleanly on mobile):
     - **Left/Sidebar:** Live search input + scrollable list of matching patterns (`RT-P01`–`RT-P10`, highlighting the active selection and marking `RT-P10` as `Reference Only`).
     - **Right/Detail Pane:**
       - Header: `rtCode` badge, title, `shortSummary`, and `cautionNote` alert banner if present (`RT-P10`).
       - **Goal** & **Motivation** prose blocks.
       - **When to Use:** Bullet list of concrete adoption scenarios.
       - **Link Relations:** Required (`REQ`) and Recommended (`REC`) `rel` pills.
       - **Encoding Example:** Syntax-labeled code block (`encodingTitle`) with 1-click **Copy** button.
       - **Related Patterns:** Clickable pills (`RT-P02`, `RT-P03`, ...) that switch the detail pane immediately to that pattern.
       - **Standards & Authoritative Links:** External links to RFCs/W3C specs plus primary buttons:
         - `Open ${rtCode} on radical-transparency.net ↗` (`pattern.docUrl`)
         - `Formal ReSpec Section ↗` (`pattern.respecUrl`)
         - `Spec Source ↗` (`pattern.specSourceUrl`)
     - **Modal Footer:** Direct links to `RT_CHANNELS` (`Home`, `Patterns`, `Semantic Assets`, `Tools`, `Community`).

---

## 4. Edge Cases, Compatibility & Verification Plan

### 4.1 Edge Cases & Error Handling

| Scenario | Expected Behavior |
| :--- | :--- |
| **0 discovered links & `showMissingLinks = false`** | Renders the central seed URI Interchange Hub `(0, 0)` on the ghosted *tullegrond* mesh with 0 zones and 0 threads; no errors. |
| **High fanout (15–30 links in one family)** | Targets tile cleanly in staggered lattice rows inside their sector; `hex_hull` zone expands symmetrically; auto-fit viewBox scales to keep all stations visible with pan/zoom available. |
| **Multi-hop cycles or self-referential anchors** | Layout builder tracks visited node IDs and caps multi-hop chain depth at 3, preventing infinite recursion; self-loops are skipped or rendered as self-badges without crashing `trimPolylineToHexes`. |
| **Non-RT relations present (e.g. `stylesheet`, `icon`)** | Excluded by default; `Non-RT Links (N)` toggle displays exact count and reveals them in an `Other Relations` (`other`) honeycomb zone when enabled. |
| **Malformed seed or target URI** | `formatLabel` and `inferStationType` wrap `new URL(uri)` in `try/catch` and safely fall back to path/tail slicing and `'resource'` glyph. |
| **Theme switch while zoomed/panned** | `subscribeTheme` re-renders the SVG with updated `SURFACE_TOKENS` and `LINK_FAMILIES` colors while preserving the current pan/zoom state. |
| **Legacy URL fragments (`activePatternId: "PT-01"`)** | `getPatternById` resolves both `'PT-01'` and `'RT-P01'`; internal state and `rt-test.yaml` exports continue using `'PT-01'`–`'PT-09'` seamlessly. |
| **Search yields 0 matching patterns** | Displays clear `"No patterns match '...'"` empty state with a 1-click **"Clear Search"** reset button. |

### 4.2 Testing Plan

#### New Test Files
- `tests/hex-lattice.test.ts`: Verify `hexToPx` odd-r shifts, `stepCompass` 60°/90° lattice angles, `slotOffsets`, `trimPolylineToHexes`, `buildFilletedPath`, and `computeHexHullZone` half-plane snapping.
- `tests/hex-topology-layout.test.ts`: Verify seed hub at `(0, 0)`, dynamic zone creation (only populated families get L0 `hex_hull` zones), multi-hop anchor placement, parallel edge lane separation, high-fanout non-overlapping coordinates, missing ghost projections, and Non-RT link filtering.
- `tests/hex-renderer.test.ts`: Verify all 5 SVG layers (`L0` zones, `L1` *tullegrond* mesh + radial mask, `L2` filleted paths + chevrons + docking beads, `L3` hex stations + 13 icons + hub double rim, `L4` haloed labels), light vs. dark polarity tokens, and node click/selection halos.
- `tests/pattern-docs.test.ts`: Verify `RT_PATTERNS` (9) vs. `RT_ALL_PATTERNS` (10 including `RT-P10` `referenceOnly`), `searchPatterns` across keywords/relations/standards, `radical-transparency.net/#/patterns/rt-pXX` URLs, inline guide filtering, and modal detail switching.

#### Updated Existing Test Files
- `tests/graph.test.ts`, `tests/graph-renderer.test.ts`, `tests/graph-ghost-links.test.ts`: Update assertions from dot-grid/circle SVG selectors to the new 60° Hex-Lace SVG selectors and hex-lace model assertions.
- `tests/rt.test.ts`: Remove `SAMPLE_PRESETS` checks; verify `RT_PATTERNS` / `RT_ALL_PATTERNS` enriched fields and `RT_CHANNELS`.
- `tests/navbar-responsive.test.ts`: Assert `#preset-select` is absent and `#btn-pattern-docs` is present.
- `tests/triage-panel.test.ts`: Assert preset cards are absent and the inline searchable Pattern Guide renders in the empty state with `RT-P01`–`RT-P10` and `radical-transparency.net` links.
- `tests/spotlight-tour.test.ts` & `tests/tutorial-modal-tour.test.ts`: Assert preset launch buttons are removed and updated tour copy renders.
- `tests/e2e.test.ts`: Replace `SAMPLE_PRESETS[0]` fixture with inline local test URIs (`https://example.org/dataset`, etc.).
- `tests/it-ticket.test.ts`: Verify updated `radical-transparency.net/#/patterns/rt-pXX` links in generated tickets (check and update if needed).

#### Verification Gates
- `npm test` — all Vitest unit and DOM integration suites pass with zero failures or skipped assertions.
- `npm run build` — Vite + TypeScript production build succeeds cleanly with zero type or bundling errors.
