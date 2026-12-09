# Hex-Metro Readability Overhaul: Concentric Hop Rings, URI Deduplication, 60°/45° Trunk Routing & Horizontal Badges

**Date:** 2026-12-09
**Status:** Design Approved (Sections 1–4 approved via `/brainstorming`)
**Target Branch:** `main` -> future feature branch `feat/hex-metro-readability`

---

## 1. Problem Statement & Goals

Dense real-world Signposting & RO-Crate topologies (such as `arms-mbon` with 30+ discovered links, multiple `rel="alternate"` / `rel="cite-as"` representations, `http://`/`https://` or trailing-slash duplicates, long filenames like `arms-mbon.provenance.linkset.json`, and numeric dataset IDs like `578` / `38476`) currently suffer from four readability bottlenecks:

1. **Hub edge tangles & uneven radial drift:** Edges with the same `rel` fan out across disparate angles and intersect neighbor relations, while parallel strands (`lane_step: 9.5`) run too close together to follow individual tracks.
2. **Duplicate stations & truncated/cryptic labels:** Unnormalized URI variants spawn separate stations for the same resource; filenames >26 characters truncate mid-word (`arms-mbon.provenance.lin...`), losing format/role suffixes; numeric path segments (`578`, `38476`) and bare profile codes (`PT-07`) lack contextual captions.
3. **Rotated edge & zone noise:** Repeating diagonal `rel=...` labels and tilted perimeter `RT-Pxx` zone headers force 45°/60° eye scanning and visually blur the distinction between **RT-Pattern conformance lines (`RT-Pxx`)** and **link relations (`rel=...`)**.
4. **Weak central anchor & split color semantics:** The seed hub (`arms-mbon`) is visually close in scale to peripheral stations, and track colors vary by link family rather than cleanly tying each RT-Pattern subgroup's L0 zone, header, tracks, and legend pill to one color key.

### Core Design Goals & Preserved Invariants
- Keep the **hexagonal map silhouette, 60° hex-lace bearings, and optional 45° skewed-X diagonal bearings** (`fillet_r: 16px`), organized cleanly onto **concentric pointy-top hexagonal hop tiers** (`Hop 1`, `Hop 2`, `Hop 3`).
- Preserve **100% decoupling from `activePatternId`** (both in memory and across URL fragment persistence/reloads via `deducedPatternId`). Selecting or toggling an RT-Pattern gently highlights matching elements without altering layout geometry.
- Enforce **zero overlapping labels/pills/headers** against each other and station hexes via deterministic 4-pass 2D SAT OBB placement, and **zero overlapping L0 honeycomb zone polygons**.
- Maintain **zero emojis** in source/UI strings, **zero external runtime dependencies**, `aria-pressed` + `:focus-visible` keyboard accessibility, and light/dark theme contrast.

---

## 2. Architecture Overview

The pipeline keeps the clean separation introduced across PR #1/#2 (`tokens.ts` -> `lattice.ts` -> `topology-layout.ts` -> `label-placer.ts` -> `renderer.ts` -> `graph-panel.ts`) while upgrading five layers:

| Layer / Module | Key Additions & Responsibilities |
|---|---|
| `src/ui/graph/hex-lace/tokens.ts` | Metro-line `{ light, dark, onAccent }` palette per `PatternGroupDef`; upgraded `HEX_GRID_TOKENS` (`lane_step: 13.5`, `hub_r: 26`, `hub_outer_r: 34`, `fillet_r: 16`). |
| `src/ui/graph/hex-lace/lattice.ts` | `hexRingPoint(angleRad, hexRadius)` for pointy-top concentric hex perimeters; `snapMetroBearing` (`60°` hex + optional `45°` skewed-X); `routeTrunkBranchPath`; `routeHexBypassPath`; `measureMultiLineObb` & `measurePillObb`. |
| `src/ui/graph/hex-lace/topology-layout.ts` | Canonical URI deduplication (`canonicalizeStationUri`), seed-prefix elision & smart contextual 2-line labeling (`formatStationLabelLines`), proportional RT-Pattern sectors with inter-sector gutters, per-`rel` sub-wedges, concentric hex hop rings (`R1..R3`), `(source, patternKey, rel)` trunk bundling, and `activePatternId` invariance. |
| `src/ui/graph/hex-lace/label-placer.ts` | All-horizontal (`angleDeg = 0`) 4-pass SAT OBB solver covering Interchange Hub pill, `rel=...` bundle pills, 2-line station labels, and two-part `RT-Pxx` metro-line header badges against stations and adjacent L0 zone hulls. |
| `src/ui/graph/hex-lace/renderer.ts` & `src/ui/components/graph-panel.ts` | Pattern-colored L0 zones & tracks, subtle concentric hop-tier hex rings, crisp horizontal `rel=...` bundle pills & two-part `RT-Pxx` headers, enlarged double-rim Interchange Hub, 2-line `<tspan>` station labels, and compact inline Track Style Key in `graph-panel.ts`. |

---

## 3. Section 1: Canonical URI Deduplication & Smart Non-Truncated Node Labels

### 3.1 Canonical URI Normalization
`topology-layout.ts` replaces exact-string `nodeMap` keying with `canonicalizeStationUri(uri: string): { key: string; preferredUri: string }`:

1. **Ghost & Non-URL Passthrough:** IDs starting with `ghost-` and strings rejected by `new URL(uri)` return `{ key: uri.trim(), preferredUri: uri.trim() }`.
2. **Parsed URL Normalization:**
   - Lowercase `protocol` and `hostname`.
   - For `http:` and `https:` URLs, strip `protocol` from the canonical key (`//hostname...`) so equivalent `http://` and `https://` links merge into **one station**, preferring the `https:` string as `preferredUri` whenever at least one `https:` target exists. Non-HTTP schemes (`urn:`, `mailto:`, `ftp:`, `doi:`) stay scheme-qualified.
   - Remove default ports (`:80` on `http:`, `:443` on `https:`).
   - Collapse duplicate slashes in `pathname` and trim trailing `/` when `pathname.length > 1`.
   - Sort `searchParams` entries deterministically by `(key, value)`.
   - Strip empty `#` fragment; retain meaningful non-empty `#fragment` suffixes (`#dataset`, `#this`).
3. **Merged Station Model (`HexStationNode`):**
   - `id`: canonical URI key (used consistently for `data-node-id`, edge `source`/`target`, and inspector selection) with fallback lookup if callers pass a raw alias URI.
   - `fullUri`: `preferredUri` (plus `allTargetUris: string[]` storing every distinct raw URI merged into the station).
   - `incomingRels: string[]`: deduplicated sorted list of `rel` values targeting this station (rendered in tooltips and the Node Inspector).
   - **Primary Sector Home:** Assigned from the highest-priority incoming edge targeting the station:
     1. Edge status priority: `declared` > `transport` > `deprecated` > `inferred`
     2. Tie-breaker: earliest index in `PATTERN_GROUP_ORDER`.
   - **Canonical Anchor Matching:** Step 3 normalizes `l.anchor` with `canonicalizeStationUri` so Hop-2 and Hop-3 sub-links attach reliably to merged Hop-1/Hop-2 stations.

### 3.2 Smart Suffix-Preserving, Contextual & 2-Line Labels
To preserve meaningful suffixes without mid-word ellipsis (`arms-mbon.provenance.lin...`) and disambiguate cryptic IDs or collisions:

1. **Base Token Extraction & Contextual Prefixing:**
   - Given `preferredUri` and primary incoming `rel`:
     - **Host-only URLs** (`pathname === '/'` or empty): use `hostname` (`marineinfo.org`).
     - **Numeric final segment** (`/^\d+$/`, e.g., `578`, `38476`): inspect preceding non-empty path segment `prev`:
       - If `prev` is alphanumeric/meaningful (`dataset`, `imis`, `record`, `collection`, `v1`.. skip generic `api`): format `<prev>: <seg>` (e.g., `dataset: 578`, `imis: 38476`).
       - Otherwise format `id: <seg>` (e.g., `id: 578`).
     - **Profile / Pattern Codes:** If `rel === 'profile'` or last segment matches `/^(RT-)?PT?-0?\d+$/i`, prefix with `profile: ` (`profile: PT-07`, or `profile: rocrate-1.1` when the URL ends in a version/profile slug).
     - **Standard File / Endpoint Slugs:** Use the final path segment (falling back to `hostname`).
2. **Seed-Prefix Elision (Long Same-Stem Filenames):**
   - Derive `seedStem` from the seed URI's final slug (e.g., `arms-mbon`).
   - When a non-ghost station's extracted label starts with `${seedStem}.` or `${seedStem}-` AND `label.length > 20`, elide the repeated prefix to `·${label.slice(seedStem.length + 1)}` (e.g., `arms-mbon.provenance.linkset.json` -> `·provenance.linkset.json`, `arms-mbon.conneg.linkset.json` -> `·conneg.linkset.json`). Full URI and full filename remain visible in the hover tooltip and Node Inspector.
3. **Same-Label Disambiguation Across Distinct Stations:**
   - If two distinct canonical stations produce identical primary labels (e.g., `https://a.org/catalog` and `https://b.org/catalog`, or `.../v1/meta.jsonld` and `.../v2/meta.jsonld`), attach a secondary qualifier line (`sublabel`) taken from the differing path segment or `hostname` (`vliz.be`, `marineinfo.org`, `v2`).
4. **2-Line Delimiter-Aware Wrapping (`formatStationLabelLines`):**
   - Signatures: `formatStationLabelLines(primary: string, sublabel?: string, maxLineChars = 22): string[]`.
   - Never truncates mid-word if a 2-line delimiter split fits:
     - If `primary.length <= maxLineChars`, Line 1 is `primary` (and if `sublabel`, Line 2 is `sublabel`).
     - Otherwise split `primary` near the balanced midpoint (`primary.length / 2`, within `<= maxLineChars`) at a natural separator (`.`, `-`, `_`, `/`), keeping the separator attached consistently (`line1`, `line2`).
     - Only if a single indivisible token exceeds `42` chars does it apply **middle-ellipsis preserving the extension** (`slice(0, 12) + '…' + slice(-12)`).

---

## 4. Section 2: Concentric Hexagonal Hop Rings, Proportional Sectors & 60°/45° Routing

### 4.1 Concentric Pointy-Top Hexagonal Hop Rings (`R1`, `R2`, `R3`)
Instead of greedy local grid wandering, nodes are partitioned by BFS hop depth (`hopDepth: 0 | 1 | 2 | 3`, capped at depth `3` as before; unreachable anchor sub-links promote to depth `1` from the seed hub) and positioned onto concentric **regular pointy-top hexagonal perimeters**:

```ts
// Maps polar angle thetaRad onto the regular pointy-top hexagon of circumradius hexR
export function hexRingPoint(angleRad: number, hexRadius: number): Point
```

Because pointy-top hexagon vertices sit at angles `30° + 60° * k` (`k = 0..5`) and flat edges sit perpendicular to `0°, 60°, 120°, 180°, -120°, -60°`, every station lies on a straight hexagonal facet aligned with the 60° tullegrond backdrop:
- `cosHalf60 = Math.sqrt(3) / 2`: for any sector offset `phi` inside the nearest `60°` sector normal `normalAngle`, `rHex(angle) = hexRadius * cosHalf60 / Math.cos(phi)`.
- **Dynamic Ring Circumradii (guaranteed station & pill breathing room):**
  - `minArcPerStation = 94` px, `ringGap = 165` px.
  - Let `effHop1Count = Math.max(hop1Nodes.length + populatedPatterns.length * 0.75, 4)`.
  - `R1 = Math.max(225, Math.ceil((effHop1Count * minArcPerStation) / (2 * Math.PI)))`
  - `R2 = hop2Nodes.length > 0 ? R1 + Math.max(170, Math.ceil((hop2Nodes.length * 90) / (2 * Math.PI)) * 0.45) : R1 + 170`
  - `R3 = hop3Nodes.length > 0 ? R2 + Math.max(160, Math.ceil((hop3Nodes.length * 88) / (2 * Math.PI)) * 0.40) : R2 + 160`
- L1 renders faint dashed concentric hexagonal ring guides (`hex-tier-ring`) at `R1`, plus `R2` / `R3` only when populated, giving instant visual depth cues (`1st Hop`, `2nd Hop`, `3rd Hop`).

### 4.2 Proportional RT-Pattern Sectors & Per-`rel` Angular Sub-Wedges
- Active patterns in `populatedPatterns` (ordered by `PATTERN_GROUP_ORDER`, starting at `-75°` so `PT-01` opens cleanly in the upper-right quadrant) share the full `360°` circle proportionally rather than wrapping onto fixed 60° overflow rays:
  - Inter-sector angular gutter: `gutterDeg = Math.max(10, Math.min(18, 120 / populatedPatterns.length))` (`18°` up to 6 patterns, `12°` at 10 patterns).
  - Minimum sector sweep floor: `minSweepDeg = Math.min(26, Math.floor((360 - n * gutterDeg) / n))` (at `n = 1`, `sweep = 120°` centered on `0°` or `-30°` so single-pattern graphs look compact and balanced rather than stretched across `360°`; at `n = 2`, two symmetric arcs separated by generous gutters).
  - Weight per pattern `w(pk) = Math.max(1, directStations(pk) + 0.55 * descendantStations(pk))`; remaining angular budget distributes proportionally to `w(pk)`.
- **Per-`rel` Sub-Wedge Ordering Inside Each Pattern Sector:**
  - Group Hop-1 stations belonging to pattern `pk` by their primary incoming `rel` (sorted deterministically by relation priority + lexicographic `rel`), then sort stations within each `rel` subgroup by `(canonicalUri)`.
  - Assign monotonically increasing angles across `[sectorStart + pad, sectorEnd - pad]`, reserving tiny sub-gaps (`4°`) between distinct `rel` sub-groups so each relation forms its own visual cluster.
  - Hop-2 children spread symmetrically inside `[parentAngle - subHalf, parentAngle + subHalf]` within the parent's sector bounds on `R2` (with minimum angular separation clamping so neighboring chains never touch), and similarly for Hop-3 on `R3`.
- **Zone Disjointness:** Because sectors occupy strictly disjoint angular wedges separated by `gutterDeg` (plus `computeHexHullZone` convex hull padding `0.85 * dx`), no overflow pattern ever shares a ray with an inner pattern, guaranteeing disjoint L0 zones even at 10 active patterns with 12+ fanout.

### 4.3 Snapped 60° Hex + 45° Skewed-X Trunk-and-Branch & Inter-Ring Bypass Routing
All transit tracks use snapped bearings from the union of **60° hex-lace bearings** and **45° skewed-X bearings**:
`ALLOWED_BEARINGS_DEG = [0, 30, 45, 60, 90, 120, 135, 150, 180, -150, -135, -120, -90, -60, -45, -30]`

1. **Trunk-and-Branch Hub Exits (Sibling Hop-1 Edges):**
   - Edges with the same `(sourceId, patternKey, rel)` (`sourceId === rootId` or multi-hop parent) form a **bundle** sorted monotonically by target station angle along the wedge.
   - Let `midAngle` be the median target angle of the bundle and `trunkDeg = snapMetroBearing(midAngle)` (snapping to the nearest `ALLOWED_BEARINGS_DEG` angle, favoring `60°`/`0°`/`±30°`/`±60°` within `7°`, using `±45°`/`±135°` cleanly when the sub-wedge midpoint lies near `±45°`/`±135°`).
   - Within the bundle, `k` tracks receive symmetric perpendicular offsets (`slotOffsets(k) * HEX_GRID_TOKENS.lane_step`, where `lane_step = 13.5` px — a 42% increase over `9.5` px), maintaining parallel bundle cohesion from hub rim (`hub_outer_r`) out to branch distance `branchDist` (`~0.48 * R1`, staggered smoothly by bundle index across sibling `rel` trunks so neighboring trunks never kink on top of one another).
   - From each lane's branch elbow, one crisp segment snapped to the nearest `ALLOWED_BEARINGS_DEG` toward `[tgt.x, tgt.y]` (followed if needed by a short final approach segment into `tgt`) completes the track, filleted with `fillet_r = 16` px via `buildFilletedPath` and trimmed cleanly to `[srcHex, tgtHex]`.
2. **Inter-Ring Hex Bypass Corridors (Cross-Sector Merged Stations):**
   - Whenever an edge connects two nodes whose straight chord passes within `hub_outer_r + 54` px of `(0, 0)` (typical when a secondary relation in pattern B targets a merged station homed in pattern A across the hub), the router does **not** slice across the central interchange.
   - Instead, `routeHexBypassPath(src, tgt, bypassRadius, clockwise, laneOffset)`:
     - Selects the shorter angular arc (CW vs CCW) around the hub.
     - Steps along the concentric pointy-top hex vertices on radius `bypassRadius = 0.64 * R1 + laneSlot * 14` between `src` sector and `tgt` sector using clean `60°` hex perimeter chords, then enters `tgt` along a snapped landing vector (`fillet_r = 16` px).
     - Guarantees zero hub-center crossings and staggered bypass lanes if multiple cross-sector links run on the same side.

---

## 5. Section 3: Metro-Line Color System, Horizontal Pills & Central Interchange Hub

### 5.1 Unified RT-Pattern Color Key (`tokens.ts`)
Each entry in `PATTERN_GROUPS` carries an explicit WCAG-AA+ color triple while retaining `accentFamily` for API compatibility:

| Key | Code | Header Label | Light Color | Dark Color | On-Accent Cap |
|---|---|---|---|---|---|
| `PT-01` | `RT-P01` | `Profiles` | `#1d4ed8` | `#60a5fa` | `#ffffff` / `#081426` |
| `PT-02` | `RT-P02` | `Composition` | `#6d28d9` | `#a78bfa` | `#ffffff` / `#081426` |
| `PT-03` | `RT-P03` | `Content Neg.` | `#0e7490` | `#22d3ee` | `#ffffff` / `#081426` |
| `PT-04` | `RT-P04` | `Metadata` | `#047857` | `#34d399` | `#ffffff` / `#081426` |
| `PT-05` | `RT-P05` | `Subsetting API` | `#b45309` | `#fbbf24` | `#ffffff` / `#081426` |
| `PT-06` | `RT-P06` | `Discovery` | `#a21caf` | `#e879f9` | `#ffffff` / `#081426` |
| `PT-07` | `RT-P07` | `Catalog` | `#c2410c` | `#fb923c` | `#ffffff` / `#081426` |
| `PT-08` | `RT-P08` | `Linksets` | `#0f766e` | `#2dd4bf` | `#ffffff` / `#081426` |
| `PT-09` | `RT-P09` | `Releases` | `#be123c` | `#fb7185` | `#ffffff` / `#081426` |
| `OTHER` | `OTHER` | `Other Links` | `#475569` | `#94a3b8` | `#ffffff` / `#081426` |

- Every L0 zone tint (`0.05` fill, `0.36` dashed/solid border; `0.11` fill & `0.88` stroke when `.zone-highlighted`), L0 header cap, L2 transit edge + chevrons + dock bead, missing-station stroke, and bottom legend pill swatch uses `PATTERN_GROUPS[pk].color[theme]`.
- `EDGE_STYLES` continues distinguishing `declared` (solid `2.9px`), `inferred` (dashed `'7 5'`, `0.62` opacity), `transport` (dotted `'2.5 4.5'`, `1.9px`), and `deprecated` (short-dash `'3 4'`, `2.2px`).

### 5.2 Horizontal `rel=...` Bundle Pills (Zero Rotated Edge Text)
- Group rendered edges by `(source, patternKey, rel.toLowerCase(), isGhost)` into `HexEdgeBundleLabel`:
  - `labelText`: `count >= 2 ? \`rel=${relDisplay} ×${count}\` : \`rel=${relDisplay}\`` (zero rotated labels; `labelAngle = 0`).
  - Rendered as a crisp horizontal pill (`height = 19px`, `rx = 9.5`, horizontal padding `8px` on each side):
    - Background fill: `surf.card_bg` (opaque so parallel metro tracks passing beneath never cut through the text).
    - Border: `1.25px` `PATTERN_GROUPS[bundle.patternKey].color[theme]` (`stroke-dasharray: 4 3` when inferred/missing).
    - Foreground text: `10px`, weight `650`, `PATTERN_GROUPS[bundle.patternKey].color[theme]`.
- When a pattern is highlighted, matching primary bundles **and** cross-zone shared-relation bundles (`getRelationsForPattern`) remain at `opacity="1"`; non-matching bundles dim cleanly to `opacity="0.24"`.

### 5.3 Distinct Horizontal `RT-Pxx` Metro-Line Headers
- Each L0 zone renders a two-part horizontal header badge (`height = 22px`, `angle = 0`):
  - **Left cap (`rx = 5`):** Solid fill `PATTERN_GROUPS[pk].color[theme]`, bold inverse `9.5px` uppercase text (`RT-P01`, `RT-P03`, ..., `OTHER`).
  - **Right body (`rx = 5`, joined seamlessly):** `surf.card_bg` background, `1.2px` pattern-colored outline, concise category text (`Profiles`, `Content Neg.`, `Metadata`, etc.).
- Immediately distinguishes **conformance lines (`RT-Pxx`)** from **edge relations (`rel=...` pills)** while staying 100% horizontal.

### 5.4 Enlarged Central Interchange Hub
- Increase hub dimensions in `HEX_GRID_TOKENS`: `hub_r: 26`, `hub_outer_r: 34`.
- Render the root interchange station with:
  1. High-contrast double hex rim (`hub-ring` stroke `2.6px`, `surf.node_rim` + subtle outer accent halo ring `hub_outer_r + 3.5px` at `0.18` opacity) + 6 crisp `2.0px` corner vertex pins.
  2. Bold horizontal framed **Seed Caption Pill** (`12px` weight `700`, `surf.card_bg` fill + `1.6px` `surf.node_rim` stroke) showing the seed resource stem cleanly without colliding with outgoing trunks.

---

## 6. Section 4: Horizontal SAT Label Placer, Compact Legend & Verification

### 6.1 Horizontal 4-Pass SAT Label Placer (`label-placer.ts`)
- Extend `lattice.ts` with `measurePillObb(text, cx, cy, minWidth, height)` and `measureMultiLineObb(lines, x, y, anchor, fontSize, lineHeight)`.
- All 4 passes operate strictly at `angleDeg = 0`:
  - **Pass 1 — Seed Interchange Hub Pill:** Starts directly below (`S`) / cardinal slots clearing `hub_outer_r + 22` (`56px`) obstacle (`halfW = halfH = 40`), using 2-level `{ hardHits, padHits }` scoring + spiral fallback.
  - **Pass 2 — Horizontal `rel=...` Bundle Pills:** One OBB per trunk bundle (`bundle.labelText`), searching trunk midpoint (`t = [0.46, 0.36, 0.58, 0.28, 0.68]`) with centered trunk placement first (`perpDist = 0`), then `[18, -18, 32, -32, 46, -46]` + spiral fallback.
  - **Pass 3 — 2-Line Station Labels:** Expands `preferredDir` outward along the station's polar sector angle across `[node_r + 24, +40, +56, +72, +88]` + 8 compass directions + spiral fallback, registering the exact multi-line `measureMultiLineObb` footprint.
  - **Pass 4 — Horizontal `RT-Pxx` Metro-Line Header Badges:** Searches outward hull edges and polar zone arc midpoints for the full two-part badge box (`width = capW + bodyW + padding`, `height = 24`) against all node hexes, pills, labels, **AND convex polygon containment/intersection checks against non-owner L0 zones** so headers never drift into an adjacent pattern's zone.

### 6.2 Graph Panel & Track Key (`graph-panel.ts`, `style.css`)
- Drive bottom `[data-legend-pattern]` swatch colors from `PATTERN_GROUPS[pat.patternKey].color[theme]` (`getPatternColor(pat.patternKey, theme)`).
- Display a compact non-interactive inline **Track Key** alongside/above the pattern pills:
  - `Solid: Declared` · `Dashed: Missing` · `Dotted: Transport` (pure CSS hairline swatches, zero emojis, zero clutter).
- Keep all existing accessibility and persistence behaviors (`pendingFocusPattern`, `.legend-family-pill:focus-visible`, `deducedPatternId` persistence across `AppStore` & URL fragment snapshots).

### 6.3 Verification Plan
1. **Unit & Geometry Tests:**
   - `tests/hex-tokens.test.ts`: Verify distinct `color.light` / `color.dark` / `onAccent` across all 10 `PATTERN_GROUPS`, upgraded `HEX_GRID_TOKENS`, and WCAG contrast ratios (`>= 4.5:1` / `>= 3:1` graphical stroke).
   - `tests/hex-lattice.test.ts`: Verify `hexRingPoint` pointy-top perimeter geometry, `snapMetroBearing` (`60°` + `45°` bearings), `routeTrunkBranchPath`, `routeHexBypassPath`, `measurePillObb`, and `measureMultiLineObb`.
   - `tests/hex-label-placer.test.ts`: Verify horizontal bundle pills, 2-line station wrapping OBBs, two-part `RT-Pxx` header placement, and zero SAT collisions (`obbIntersects(..., 0) === false`) across all boxes + station hexes.
2. **Layout & Deduplication Tests (`tests/hex-topology-layout.test.ts`):**
   - Canonical URI merging (`http://` + `https://`, trailing `/`, uppercase host, merged `incomingRels`, single station node).
   - Seed-prefix elision (`arms-mbon.provenance.linkset.json` -> `·provenance.linkset.json`), numeric/profile prefixes (`dataset: 578`, `imis: 38476`, `profile: PT-07`), and same-basename host/path disambiguation (`catalog` + `vliz.be` / `marineinfo.org`).
   - Strict monotonic concentric hex rings (`maxR(Hop 1) < minR(Hop 2) < minR(Hop 3)`), proportional per-`rel` sub-wedges, trunk bundling (`rel=alternate ×4`), zero hub-slicing chords on cross-sector merged targets, and complete `activePatternId` invariance.
   - **`arms-mbon` Realistic Benchmark Scenario:** 32+ links covering duplicate URIs, `4× alternate`, `3× cite-as`, long filenames, numeric IDs, 2nd/3rd hops, missing gaps, and Non-RT links -> assert zero ellipsis mid-word truncation, zero SAT box collisions, and disjoint L0 zone hulls.
3. **Renderer & Interactive UI Tests (`tests/hex-renderer.test.ts`, `tests/graph.test.ts`, `tests/graph-ghost-links.test.ts`):**
   - Horizontal `data-rel-bundle` pills, two-part horizontal `data-zone-header` badges, double-rim interchange hub, 2-line `<tspan>` station labels, inline Track Key, legend pill highlighting + focus retention, and full `npm test` + `npm run build` (`tsc && vite build`) exit `0`.
