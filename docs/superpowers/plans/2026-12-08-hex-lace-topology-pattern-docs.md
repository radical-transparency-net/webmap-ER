# 60° Hex-Lace Topology, Preset Removal & Pattern Documentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Revamp `webmap-ER`'s network topology to the 60° Hex-Lace Transit Cartography representation with dynamic semantic family honeycomb zones, remove all hardcoded sample presets, and add searchable `RT-P01`–`RT-P10` pattern documentation linked to `https://radical-transparency.net/`.

**Architecture:** Replace the radial circle renderer with a modular zero-dependency TypeScript engine under `src/ui/graph/hex-lace/` (`tokens.ts`, `icons.ts`, `lattice.ts`, `topology-layout.ts`, `renderer.ts`) mirroring `visuals-branding-design#1`. Expand `src/core/rt/patterns.ts` with canonical `RT-P01`–`RT-P10` documentation and `RT_CHANNELS`, surface an inline Pattern Guide plus a searchable Reference Modal via `src/ui/components/pattern-docs.ts`, and remove `src/core/rt/presets.ts` plus all preset triggers across UI, tours, and tests.

**Tech Stack:** TypeScript 5.7, Vite 6, Vitest 3 (`happy-dom`), native DOM/SVG APIs, zero external runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-hex-lace-topology-pattern-docs-design.md`

## Global Constraints

- Zero external runtime dependencies — pure TypeScript + DOM/SVG APIs only.
- Zero-Emoji Mandate — all UI/SVG icons must come from `src/ui/icons.ts` or `src/ui/graph/hex-lace/icons.ts`; never emit Unicode emojis (`💡`, `🎉`, `📋`, `🔗`, `❓`, etc.).
- Exact PR #1 `tokens.json` & `icons.json` parity — light surface `#ffffff`/`#0b1c30`, dark surface `#0b1c30`/`#eef4ff`, grid `r=26`, `node_r=18.5`, `hub_r=21.5`, `hub_outer_r=26.0`, `lane_step=9.5`, `fillet_r=14.0`, `chevron_step=45.0`, and all 13 normalized station glyphs.
- Display `RT-P01`–`RT-P09` across UI labels while keeping internal `id: 'PT-01'`–`'PT-09'` and `grmpTestType: 'PT-01'`–`'PT-09'` for GRMP `rt-test.yaml` and URL-fragment compatibility.
- `RT-P10` (*Detached Local Storage*) is included in `RT_ALL_PATTERNS` (`referenceOnly: true`) for searchable Pattern Docs, while `RT_PATTERNS` remains strictly the 9 web-linking patterns (`RT-P01`–`RT-P09`).
- Authoritative HashRouter links: `https://radical-transparency.net/#/patterns/rt-p01` through `rt-p10`, plus `/#/patterns`, `/#/tools`, `/#/semantic-assets`, `/#/community`.
- Shell environment is Windows PowerShell 5.1 — use `;` (not `&&`) to chain commands.

---

## File Structure Map

| Action | File | Responsibility |
| :--- | :--- | :--- |
| **Modify** | `src/core/rt/patterns.ts` | Enriched `RTPatternDef`, `RT_CHANNELS`, `RT_PATTERNS` (9), `RT_ALL_PATTERNS` (10 incl. `RT-P10`), `getPatternById`, `searchPatterns`. |
| **Modify** | `src/core/export/it-ticket.ts` | Use `rtCode` + `radical-transparency.net/#/patterns/rt-pXX` URLs. |
| **Modify** | `src/core/export/agent-plan.ts` | Use `rtCode` + `radical-transparency.net/#/patterns/rt-pXX` URLs. |
| **Modify** | `src/core/triage/intake-model.ts` | Replace `'Preset default profile'` with `'Suggested default profile'`. |
| **Modify** | `src/core/state/store.ts` | Add `ui.showNonRtLinks`, `setShowNonRtLinks`, multi-link `(rel, target, anchor)` deduplication, and `updateLinkTarget`. |
| **Create** | `src/ui/graph/hex-lace/tokens.ts` | PR #1 `tokens.json` constants + `resolveLinkFamily(rel)`. |
| **Create** | `src/ui/graph/hex-lace/icons.ts` | PR #1 `icons.json` 13 glyphs + `inferStationType`. |
| **Create** | `src/ui/graph/hex-lace/lattice.ts` | Odd-r 60° math, compass stepping, lane offsets, hex rim trimming, filleting, `hex_hull` clipping. |
| **Create** | `src/ui/graph/hex-lace/topology-layout.ts` | Dynamic URI-to-HexLayout planner (`buildHexTopologyLayout`). |
| **Create** | `src/ui/graph/hex-lace/renderer.ts` | 5-layer SVG serializer (`renderHexLaceGraph`). |
| **Modify** | `src/ui/graph/renderer.ts` | Compatibility facade delegating to `hex-lace`. |
| **Modify** | `src/ui/icons.ts` | Add `iconBookOpen`, `iconZoomIn`, `iconZoomOut`, `iconMaximize`, `iconExternalLink`. |
| **Modify** | `src/ui/components/graph-panel.ts` | Interactive pan/zoom, Non-RT toggle, family legend, tooltip, theme sync. |
| **Create** | `src/ui/components/pattern-docs.ts` | `renderInlinePatternGuide` & `createPatternDocsModal`. |
| **Delete** | `src/core/rt/presets.ts` | Remove sample presets completely. |
| **Modify** | `src/ui/components/header.ts` | Remove `#preset-select`; add `#btn-pattern-docs`. |
| **Modify** | `src/ui/components/triage-panel.ts` | Remove preset wiring/cards, integrate inline Pattern Guide, HUD `RT-PXX` labels & Pattern Docs trigger, use `updateLinkTarget` in Node Inspector. |
| **Modify** | `src/ui/layout.ts` | Remove preset callbacks; wire `createPatternDocsModal`. |
| **Modify** | `src/ui/components/spotlight-tour.ts` | Remove `Launch Preset` button; update step text to `RT-P01`–`RT-P09` & Hex-Lace Topology. |
| **Modify** | `src/ui/components/tutorial-modal.ts` | Remove `Launch Sample Preset` button; update step text. |
| **Modify** | `src/style.css` | Remove `.preset-*` rules; add graph legend/tooltip & pattern-docs modal/guide styles. |
| **Create** | `tests/hex-tokens.test.ts`, `tests/hex-lattice.test.ts`, `tests/hex-topology-layout.test.ts`, `tests/hex-renderer.test.ts`, `tests/pattern-docs.test.ts` | Unit and DOM tests for new modules. |
| **Modify** | `tests/rt.test.ts`, `tests/state.test.ts`, `tests/graph.test.ts`, `tests/graph-renderer.test.ts`, `tests/graph-ghost-links.test.ts`, `tests/navbar-responsive.test.ts`, `tests/triage-panel.test.ts`, `tests/triage-panel-intake.test.ts`, `tests/spotlight-tour.test.ts`, `tests/tutorial-modal-tour.test.ts`, `tests/e2e.test.ts`, `tests/it-ticket.test.ts` | Update tests to verify new Hex-Lace SVG, preset removal, and `RT-PXX` pattern docs. |

---

### Task 1: Enriched RT Pattern Catalog (`RT-P01`–`RT-P10`), `RT_CHANNELS` & Export Link Updates

**Files:**
- Modify: `src/core/rt/patterns.ts:1-156`
- Modify: `src/core/export/it-ticket.ts:26-29`
- Modify: `src/core/export/agent-plan.ts:45-60,197-202`
- Modify: `src/core/triage/intake-model.ts:125-137`
- Test: `tests/rt.test.ts`, `tests/it-ticket.test.ts`

> Note: `src/core/rt/presets.ts` is deleted in Task 9 after all UI imports are removed so the build stays green after every commit. In this task we already remove the preset check from `tests/rt.test.ts` and verify the enriched pattern catalog.

**Interfaces:**
- Produces in `src/core/rt/patterns.ts`:
  - `RT_CHANNELS: { home: string; patterns: string; tools: string; semanticAssets: string; community: string; respecSpec: string }`
  - `RTPatternDef` (with `id`, `rtCode`, `slug`, `name`, `summary`, `goal`, `motivation`, `whenToUse`, `roles`, `requiredRelations`, `recommendedRelations`, `encodingTitle`, `encodingLanguage`, `encodingSnippet`, `relatedPatterns`, `standards`, `docUrl`, `respecUrl`, `specSourceUrl`, `grmpTestType`, `referenceOnly?`, `cautionNote?`)
  - `RT_PATTERNS: RTPatternDef[]` (9 items: `RT-P01`–`RT-P09`)
  - `RT_ALL_PATTERNS: RTPatternDef[]` (10 items: `RT-P01`–`RT-P10`)
  - `getPatternById(idOrCodeOrSlug: string): RTPatternDef | undefined`
  - `searchPatterns(query: string, patterns?: RTPatternDef[]): RTPatternDef[]`

- [ ] **Step 1: Write failing tests in `tests/rt.test.ts` and `tests/it-ticket.test.ts`**

Replace `tests/rt.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { RT_PATTERNS, RT_ALL_PATTERNS, RT_CHANNELS, getPatternById, searchPatterns } from '../src/core/rt/patterns';

describe('RT Pattern Catalog & Search', () => {
  it('should define 9 diagnostic RT patterns (RT-P01 to RT-P09) and 10 total patterns including RT-P10', () => {
    expect(RT_PATTERNS).toHaveLength(9);
    expect(RT_ALL_PATTERNS).toHaveLength(10);

    const pt01 = getPatternById('PT-01');
    expect(pt01).toBeDefined();
    expect(pt01?.rtCode).toBe('RT-P01');
    expect(pt01?.docUrl).toBe('https://radical-transparency.net/#/patterns/rt-p01');
    expect(pt01?.requiredRelations).toContain('profile');
    expect(pt01?.goal.length).toBeGreaterThan(20);
    expect(pt01?.encodingSnippet).toContain('rel=profile');

    const rt09 = getPatternById('RT-P09');
    expect(rt09?.id).toBe('PT-09');
    expect(rt09?.requiredRelations).toContain('latest-version');

    const rt10 = getPatternById('rt-p10');
    expect(rt10).toBeDefined();
    expect(rt10?.rtCode).toBe('RT-P10');
    expect(rt10?.referenceOnly).toBe(true);
    expect(rt10?.docUrl).toBe('https://radical-transparency.net/#/patterns/rt-p10');
  });

  it('should expose authoritative radical-transparency.net channels', () => {
    expect(RT_CHANNELS.home).toBe('https://radical-transparency.net/');
    expect(RT_CHANNELS.patterns).toBe('https://radical-transparency.net/#/patterns');
    expect(RT_CHANNELS.tools).toBe('https://radical-transparency.net/#/tools');
    expect(RT_CHANNELS.semanticAssets).toBe('https://radical-transparency.net/#/semantic-assets');
    expect(RT_CHANNELS.community).toBe('https://radical-transparency.net/#/community');
  });

  it('should search patterns across codes, relations, standards, and keywords', () => {
    expect(searchPatterns('')).toHaveLength(10);
    expect(searchPatterns('RFC 5829').map(p => p.rtCode)).toContain('RT-P09');
    expect(searchPatterns('cite-as').map(p => p.rtCode)).toContain('RT-P04');
    expect(searchPatterns('sidecar').map(p => p.rtCode)).toEqual(['RT-P10']);
    expect(searchPatterns('nonexistent-xyz-token')).toHaveLength(0);
  });
});
```

Append an assertion in `tests/it-ticket.test.ts` (inside the first `it(...)`):
```ts
    expect(ticket).toContain('https://radical-transparency.net/#/patterns/rt-p01');
    expect(ticket).toContain('RT-P01');
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/rt.test.ts tests/it-ticket.test.ts`
Expected: FAIL (`RT_ALL_PATTERNS`, `RT_CHANNELS`, `searchPatterns` not exported; `docUrl` still points to `github.com/eosc-semantic-interop/...`).

- [ ] **Step 3: Implement enriched `src/core/rt/patterns.ts` and update exports & `intake-model.ts`**

Write `src/core/rt/patterns.ts`:
```ts
export const RT_CHANNELS = {
  home: 'https://radical-transparency.net/',
  patterns: 'https://radical-transparency.net/#/patterns',
  tools: 'https://radical-transparency.net/#/tools',
  semanticAssets: 'https://radical-transparency.net/#/semantic-assets',
  community: 'https://radical-transparency.net/#/community',
  respecSpec: 'https://radical-transparency-net.github.io/spec-linkset-usage-patterns/'
} as const;

const SPEC_SOURCE_BASE = 'https://github.com/radical-transparency-net/spec-linkset-usage-patterns/blob/main/';

export interface RTPatternDef {
  id: string; // Internal GRMP/state ID: "PT-01".."PT-10"
  rtCode: string; // Canonical display code: "RT-P01".."RT-P10"
  slug: string; // Portal hash slug: "rt-p01".."rt-p10"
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
  docUrl: string;
  respecUrl: string;
  specSourceUrl: string;
  grmpTestType: string;
  referenceOnly?: boolean;
  cautionNote?: string;
}

export const RT_PATTERNS: RTPatternDef[] = [
  {
    id: 'PT-01',
    rtCode: 'RT-P01',
    slug: 'rt-p01',
    name: 'Profile Conformity Declarations',
    summary: 'Explicitly declare which profile a resource conforms to using rel="profile" and dereferenceable profile metadata.',
    goal: 'Resolve the interoperability paradox by mandating a definitive, automated mechanism to detect non-interoperability and compatibility gaps through explicit conformity-to-profile declarations.',
    motivation: 'Broad standards leave many optional parameters and unrestricted payloads. Narrowing expectations to an explicit Profile URI in HTTP Link headers extends the OSI-stack header discipline to HTTP APIs and semantic resources, replacing assumed compatibility with verifiable declarations.',
    whenToUse: [
      'Any published dataset, metadata record, or API endpoint adhering to a community profile (RO-Crate, DCAT-AP, CDIF, Darwin Core).',
      'Resources needing layered profile typing (rel="type" -> dx-prof/Profile) and human/machine profile documentation (rel="describedby").'
    ],
    roles: ['resource', 'profile', 'profile_description', 'profile_type'],
    requiredRelations: ['profile'],
    recommendedRelations: ['describedby', 'type'],
    encodingTitle: 'Layered HTTP Link Declaration (@LVL0 to @LVL2)',
    encodingLanguage: 'http',
    encodingSnippet: `# @LVL0 — From <resource-uri> as anchor:\nLink: <profile-uri>; rel=profile\n\n# @LVL1 — From <profile-uri> as anchor:\nLink: <http://www.w3.org/ns/dx/prof/Profile>; rel=type\n\n# @LVL2 — From <profile-uri> as anchor:\nLink: <http://www.w3.org/ns/dx/prof/Profile>; rel=type\nLink: <profile-description-uri>; rel=describedby`,
    relatedPatterns: ['RT-P02', 'RT-P03', 'RT-P06', 'RT-P09'],
    standards: [
      { label: 'RFC 6906 (Profile Rel)', url: 'https://datatracker.ietf.org/doc/html/rfc6906' },
      { label: 'RFC 6903 (Additional Rels)', url: 'https://datatracker.ietf.org/doc/html/rfc6903' },
      { label: 'W3C DX-PROF', url: 'https://www.w3.org/TR/dx-prof/' },
      { label: 'W3C POWDER-DR', url: 'https://www.w3.org/TR/powder-dr/' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p01',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p01`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p01-profile-declaration.md`,
    grmpTestType: 'PT-01'
  },
  {
    id: 'PT-02',
    rtCode: 'RT-P02',
    slug: 'rt-p02',
    name: 'Profile Composition',
    summary: 'Compose granular profiles via rel="http://schema.org/hasPart" so clients infer inherited conformance automatically.',
    goal: 'Enable granular detection of compatibility and non-conformance through a recursive hierarchy of composed profile declarations, keeping profile creation low-cost while supporting cross-domain alignment.',
    motivation: 'Anyone can mint a domain-specific profile URI under RT-P01 without waiting for a central committee. By linking composite profiles to member profiles via schema:hasPart (distinct from structural rel="item" containment), automated agents recursively infer conformance to all included member profiles.',
    whenToUse: [
      'A composite application profile combines multiple modular specifications or base standards.',
      'Domain communities extend a shared core profile without duplicating validation contracts.'
    ],
    roles: ['parent_profile', 'part_profile'],
    requiredRelations: ['http://schema.org/hasPart'],
    recommendedRelations: ['http://schema.org/isPartOf'],
    encodingTitle: 'HTTP Link Header Composition & Inference',
    encodingLanguage: 'http',
    encodingSnippet: `# From <resource-uri> as anchor:\nLink: <composite-profile-uri>; rel=profile\n\n# From <composite-profile-uri> as anchor:\nLink: <member-01-profile-uri>; rel=http://schema.org/hasPart,\n      <member-02-profile-uri>; rel=http://schema.org/hasPart`,
    relatedPatterns: ['RT-P01', 'RT-P09'],
    standards: [
      { label: 'Schema.org hasPart', url: 'https://schema.org/hasPart' },
      { label: 'RFC 6906 (Profile Rel)', url: 'https://datatracker.ietf.org/doc/html/rfc6906' },
      { label: 'RFC 8288 (Web Linking)', url: 'https://datatracker.ietf.org/doc/html/rfc8288' },
      { label: 'W3C DX-PROF', url: 'https://www.w3.org/TR/dx-prof/' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p02',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p02`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p02-profile-composition.md`,
    grmpTestType: 'PT-02'
  },
  {
    id: 'PT-03',
    rtCode: 'RT-P03',
    slug: 'rt-p03',
    name: 'Content Negotiation Menu',
    summary: 'Expose all available representation variants and anchor variants back to their conceptual URI via rel="self".',
    goal: 'Resolve the hidden nature of HTTP content negotiation by exposing the full menu of available representations (media type, language, profile) and preserving identity across 303 redirects.',
    motivation: 'Standard HTTP Accept negotiation is half-sided: a client requests one preference and receives a single response or 303 redirect without seeing what else exists ("Broken Chain"). Linking variants back with rel="self" and sharing an RFC 9264 variant-menu linkset preserves conceptual context.',
    whenToUse: [
      'A conceptual resource URI offers multiple serializations (HTML, JSON-LD, Turtle, CSV) or profile variants.',
      'Cool URI 303 redirects risk losing the conceptual identity anchor on format-specific endpoints.'
    ],
    roles: ['resource', 'alternate'],
    requiredRelations: ['alternate'],
    recommendedRelations: ['self', 'profile', 'type', 'linkset', 'canonical'],
    encodingTitle: 'RFC 9264 Variant Menu Linkset (application/linkset+json)',
    encodingLanguage: 'json',
    encodingSnippet: `{\n  "linkset": [\n    {\n      "anchor": "https://example.org/id/resource/36",\n      "alternate": [\n        { "href": "https://example.org/id/resource/36.ttl", "type": "text/turtle; charset=utf-8" },\n        { "href": "https://example.org/id/resource/36.jsonld", "type": "application/ld+json" },\n        { "href": "https://example.org/id/resource/36.html", "type": "text/html; charset=utf-8" }\n      ]\n    },\n    {\n      "anchor": "https://example.org/id/resource/36.ttl",\n      "self": [{ "href": "https://example.org/id/resource/36" }]\n    }\n  ]\n}`,
    relatedPatterns: ['RT-P01', 'RT-P04', 'RT-P06', 'RT-P08'],
    standards: [
      { label: 'RFC 9264 (Linkset)', url: 'https://datatracker.ietf.org/doc/html/rfc9264' },
      { label: 'RFC 8288 (alternate)', url: 'https://datatracker.ietf.org/doc/html/rfc8288' },
      { label: 'W3C Conneg by Profile', url: 'https://www.w3.org/TR/dx-prof-conneg/' },
      { label: 'RFC 6596 (canonical)', url: 'https://datatracker.ietf.org/doc/html/rfc6596' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p03',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p03`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p03-content-negotiation-menu.md`,
    grmpTestType: 'PT-03'
  },
  {
    id: 'PT-04',
    rtCode: 'RT-P04',
    slug: 'rt-p04',
    name: 'No Landing (Intermediate) Page Solution',
    summary: 'Link core content, PIDs, and metadata descriptions symmetrically with rel="cite-as", rel="describedby", and rel="describes".',
    goal: 'Enable machine-actionability and persistent citation for digital resources without forcing an intermediate HTML landing page between a PID and the actual data payload.',
    motivation: 'Resolving a DOI to a human-only HTML landing page forces robots into extra hops and HTML scraping, while direct content downloads lose PID and metadata context. Using rel="cite-as", rel="describedby", and rel="describes" makes PID targets, metadata descriptions, and data downloads equal entry points.',
    whenToUse: [
      'Direct binary/data downloads or API payloads that must remain citable via a persistent DOI/Handle/w3id.',
      'Machine-first repositories adopting FAIR Signposting without HTML landing-page bottlenecks.'
    ],
    roles: ['resource', 'metadata', 'cite_as', 'type'],
    requiredRelations: ['describedby'],
    recommendedRelations: ['cite-as', 'describes', 'type', 'alternate', 'linkset'],
    encodingTitle: 'Symmetric Content, PID & Description Linking',
    encodingLanguage: 'http',
    encodingSnippet: `# From <core-content-uri> as anchor:\nLink: <resource-pid-uri>; rel=cite-as\nLink: <ma-description-uri>; rel=describedby; type="application/ld+json"\n\n# From <ma-description-uri> as anchor:\nLink: <core-content-uri>; rel=describes`,
    relatedPatterns: ['RT-P01', 'RT-P03', 'RT-P05'],
    standards: [
      { label: 'RFC 8574 (cite-as)', url: 'https://datatracker.ietf.org/doc/html/rfc8574' },
      { label: 'RFC 8288 (describedby)', url: 'https://datatracker.ietf.org/doc/html/rfc8288' },
      { label: 'RFC 9264 (Linkset)', url: 'https://datatracker.ietf.org/doc/html/rfc9264' },
      { label: 'FAIR Signposting', url: 'https://signposting.org/FAIR/' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p04',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p04`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p04-no-landing-page-solution.md`,
    grmpTestType: 'PT-04'
  },
  {
    id: 'PT-05',
    rtCode: 'RT-P05',
    slug: 'rt-p05',
    name: 'Subsetting API',
    summary: 'Anchor filtered API slice URIs back to the base API (rel="collection") and source dataset PID (rel="cite-as").',
    goal: 'Anchor every API data fragment or filtered query URI back to its API base endpoint ("how") and conceptual dataset PID ("what") to prevent semantic drift.',
    motivation: 'A standalone query URL often lacks licensing, provenance, or OpenAPI capability pointers, forcing agents into guesswork. Connecting fragments to the base API via rel="collection" and attaching an RFC 9727/8631 linkset yields a deterministic discovery chain.',
    whenToUse: [
      'OGC API, SPARQL, REST, or query-parameter subset endpoints returning slices of a larger dataset.',
      'Services exposing OpenAPI/AsyncAPI contracts via rel="service-desc" and human docs via rel="service-doc".'
    ],
    roles: ['resource', 'service_desc', 'service_doc'],
    requiredRelations: ['service-desc'],
    recommendedRelations: ['service-doc', 'collection', 'cite-as', 'api-catalog', 'profile'],
    encodingTitle: 'Fragment Anchor & API Linkset Declaration',
    encodingLanguage: 'http',
    encodingSnippet: `# From <fragment-api-uri> as anchor:\nLink: <base-api-uri>; rel=collection\nLink: <core-api-linkset>; rel=linkset\n\n# From <base-api-uri> as anchor (or inside <core-api-linkset>):\nLink: <dataset-pid-uri>; rel=cite-as\nLink: </.well-known/api-catalog>; rel=api-catalog\nLink: <machine-readable-api-description>; rel=service-desc\nLink: <profile-uri>; rel=profile`,
    relatedPatterns: ['RT-P01', 'RT-P04', 'RT-P07', 'RT-P08', 'RT-P09'],
    standards: [
      { label: 'RFC 8631 (service-desc)', url: 'https://datatracker.ietf.org/doc/html/rfc8631' },
      { label: 'RFC 9727 (API Catalog)', url: 'https://datatracker.ietf.org/doc/html/rfc9727' },
      { label: 'RFC 6573 (collection)', url: 'https://datatracker.ietf.org/doc/html/rfc6573' },
      { label: 'OpenAPI 3.1 Spec', url: 'https://spec.openapis.org/oas/v3.1.0' },
      { label: 'OGC API Common', url: 'https://ogcapi.ogc.org/common/' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p05',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p05`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p05-subsetting-api.md`,
    grmpTestType: 'PT-05'
  },
  {
    id: 'PT-06',
    rtCode: 'RT-P06',
    slug: 'rt-p06',
    name: 'Hostwide Resource Discovery',
    summary: 'Embed lean ResourceSync <rs:ln> link-relation pointers inside sitemap.xml for static or header-constrained hosts.',
    goal: 'Provide a host-wide entry point to discover and harvest link relations and linksets when providers lack HTTP-header control or need a domain crawl bootstrap.',
    motivation: 'Resource-level headers require knowing a starting URI and controlling server response headers. Annotating standard sitemap.xml entries (linked from robots.txt) with ResourceSync <rs:ln> elements exposes rel="linkset" and rel="profile" across static hosts with minimal overhead.',
    whenToUse: [
      'Static hosting or CMS deployments where injecting custom HTTP Link headers per route is restricted.',
      'Repositories publishing thousands of datasets needing single-pass crawler harvesting via robots.txt -> sitemap.xml.'
    ],
    roles: ['robots', 'sitemap', 'resource'],
    requiredRelations: ['item'],
    recommendedRelations: ['profile', 'describedby', 'cite-as', 'linkset'],
    encodingTitle: 'ResourceSync Sitemap (Signmap) Discovery',
    encodingLanguage: 'xml',
    encodingSnippet: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:rs="http://www.openarchives.org/rs/terms/">\n  <url>\n    <loc>https://example.org/id/dataset/36</loc>\n    <rs:ln rel="linkset"\n           href="https://example.org/id/dataset/36-ls.json"\n           type="application/linkset+json" />\n  </url>\n</urlset>`,
    relatedPatterns: ['RT-P01', 'RT-P03', 'RT-P07'],
    standards: [
      { label: 'OAI ResourceSync (Z39.99)', url: 'https://www.openarchives.org/rs/toc' },
      { label: 'Sitemaps.org Protocol', url: 'https://www.sitemaps.org/protocol.html' },
      { label: 'RFC 9309 (Robots Exclusion)', url: 'https://datatracker.ietf.org/doc/html/rfc9309' },
      { label: 'RFC 9264 (Linkset)', url: 'https://datatracker.ietf.org/doc/html/rfc9264' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p06',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p06`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p06-hostwide-discovery.md`,
    grmpTestType: 'PT-06'
  },
  {
    id: 'PT-07',
    rtCode: 'RT-P07',
    slug: 'rt-p07',
    name: 'Catalogue Assisted Resource Exposure',
    summary: 'Hand over large-scale discovery from sitemap-index.xml to typed catalogs, LDES feeds, and RFC 9727 API catalogs.',
    goal: 'Delegate granular discovery of large or dynamic collections from host-wide sitemaps to specialized catalogs, event streams (LDES), or query APIs marked with rel="profile" and rel="api-catalog".',
    motivation: 'Single sitemaps cap at 50,000 entries and cannot support spatial or query-based filtering. Using a sitemapindex with <rs:ln> hand-over links to an RFC 9727 api-catalog and profiled feed endpoints lets general crawlers index cleanly while specialized harvesters switch to the native protocol.',
    whenToUse: [
      'Large catalogs exceeding single-sitemap limits or publishing streaming LDES / OGC / SPARQL feeds.',
      'Bidirectional item <-> collection navigation between datasets and catalog repositories.'
    ],
    roles: ['catalog', 'item'],
    requiredRelations: ['item'],
    recommendedRelations: ['collection', 'api-catalog', 'profile', 'self'],
    encodingTitle: 'Sitemap Index Hand-Over to API Catalog & Profiled Feeds',
    encodingLanguage: 'xml',
    encodingSnippet: `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n              xmlns:rs="http://www.openarchives.org/rs/terms/">\n  <sitemap>\n    <loc>https://example.org/.well-known/api-catalog/api-sitemap.xml</loc>\n    <rs:ln rel="self"\n           href="https://example.org/.well-known/api-catalog"\n           type="application/linkset+json" />\n  </sitemap>\n  <sitemap>\n    <loc>https://example.org/sitemaps/dataset-sitemap.xml</loc>\n    <rs:ln rel="self" href="https://example.org/feed/dataset" />\n    <rs:ln rel="api-catalog" href="https://example.org/.well-known/api-catalog" />\n  </sitemap>\n</sitemapindex>`,
    relatedPatterns: ['RT-P01', 'RT-P03', 'RT-P05', 'RT-P06'],
    standards: [
      { label: 'RFC 9727 (API Catalog)', url: 'https://datatracker.ietf.org/doc/html/rfc9727' },
      { label: 'RFC 9264 (item/collection)', url: 'https://datatracker.ietf.org/doc/html/rfc9264' },
      { label: 'W3C DCAT-3', url: 'https://www.w3.org/TR/vocab-dcat-3/' },
      { label: 'OAI ResourceSync', url: 'https://www.openarchives.org/rs/toc' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p07',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p07`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p07-catalog-assistance.md`,
    grmpTestType: 'PT-07'
  },
  {
    id: 'PT-08',
    rtCode: 'RT-P08',
    slug: 'rt-p08',
    name: 'Large Linkset Split-up',
    summary: 'Decompose monolithic linksets into cacheable, role-specific fragments using rel="item" and rel="collection".',
    goal: 'Provide a standardized way to split large or multi-pattern linksets into smaller, specialized, independently cacheable linkset fragments without breaking the resource navigation map.',
    motivation: 'When a resource weaves multiple RT patterns (profiles, conneg menus, API links), one monolithic linkset can hinder parser memory and cache invalidation. Delegating from a Master Linkset via rel="item" and linking child fragments back via rel="collection" isolates concerns cleanly.',
    whenToUse: [
      'HTTP Link headers exceed proxy buffer limits or a single linkset mixes fast-changing and static relations.',
      'Teams manage profile declarations, content negotiation menus, and version links as separate linkset endpoints.'
    ],
    roles: ['resource', 'linkset'],
    requiredRelations: ['linkset'],
    recommendedRelations: ['item', 'collection'],
    encodingTitle: 'Master Linkset Delegation (rel="item" / rel="collection")',
    encodingLanguage: 'json',
    encodingSnippet: `{\n  "linkset": [\n    {\n      "anchor": "https://example.org/id/resource/36",\n      "item": [\n        {\n          "href": "https://example.org/id/resource/36/profiles.ls.json",\n          "type": "application/linkset+json",\n          "title": "Conformity & Profile Declarations (RT-P01/P02)"\n        },\n        {\n          "href": "https://example.org/id/resource/36/variants.ls.json",\n          "type": "application/linkset+json",\n          "title": "Content Negotiation Menu (RT-P03)"\n        }\n      ]\n    }\n  ]\n}`,
    relatedPatterns: ['RT-P01', 'RT-P02', 'RT-P03', 'RT-P05'],
    standards: [
      { label: 'RFC 9264 (Linkset)', url: 'https://datatracker.ietf.org/doc/html/rfc9264' },
      { label: 'RFC 6573 (item/collection)', url: 'https://datatracker.ietf.org/doc/html/rfc6573' },
      { label: 'RFC 8288 (Web Linking)', url: 'https://datatracker.ietf.org/doc/html/rfc8288' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p08',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p08`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p08-large-linksets.md`,
    grmpTestType: 'PT-08'
  },
  {
    id: 'PT-09',
    rtCode: 'RT-P09',
    slug: 'rt-p09',
    name: 'Release Linking',
    summary: 'Navigate conceptual series, immutable releases, and version history using RFC 5829 relations.',
    goal: 'Enable machine-actionable navigation across a resource lifecycle by linking conceptual series URIs, current releases, immutable snapshot PIDs, and predecessor versions.',
    motivation: 'Agents need to distinguish a live "Series DOI" from an immutable "Release DOI" and detect whether a URI points to the latest or a superseded snapshot. Using RFC 5829 relations (latest-version, version-history, predecessor-version) plus schema:hasPart for versioned profiles bridges stability and evolution.',
    whenToUse: [
      'Living datasets publishing periodic immutable snapshots alongside a persistent series landing URI.',
      'Reproducible workflows requiring explicit provenance from a release back to predecessors and history.'
    ],
    roles: ['series', 'latest_version', 'version_history', 'release'],
    requiredRelations: ['latest-version'],
    recommendedRelations: ['predecessor-version', 'successor-version', 'version-history', 'cite-as', 'collection'],
    encodingTitle: 'Series & Release Linksets (RFC 5829)',
    encodingLanguage: 'json',
    encodingSnippet: `{\n  "linkset": [\n    {\n      "anchor": "https://example.org/id/dataset/90/v2.1",\n      "cite-as": [{ "href": "https://doi.org/10.14284/90.v2.1" }],\n      "collection": [{ "href": "https://example.org/id/dataset/90" }],\n      "predecessor-version": [{ "href": "https://example.org/id/dataset/90/v2.0" }],\n      "version-history": [{ "href": "https://example.org/id/dataset/90/history" }]\n    }\n  ]\n}`,
    relatedPatterns: ['RT-P01', 'RT-P02', 'RT-P05'],
    standards: [
      { label: 'RFC 5829 (Versioning Links)', url: 'https://datatracker.ietf.org/doc/html/rfc5829' },
      { label: 'RFC 8574 (cite-as)', url: 'https://datatracker.ietf.org/doc/html/rfc8574' },
      { label: 'W3C DCAT-3 (Version Chains)', url: 'https://www.w3.org/TR/vocab-dcat-3/#Class:Dataset' }
    ],
    docUrl: 'https://radical-transparency.net/#/patterns/rt-p09',
    respecUrl: `${RT_CHANNELS.respecSpec}#rt-p09`,
    specSourceUrl: `${SPEC_SOURCE_BASE}rt-p09-release-links.md`,
    grmpTestType: 'PT-09'
  }
];

export const RT_P10_PATTERN: RTPatternDef = {
  id: 'PT-10',
  rtCode: 'RT-P10',
  slug: 'rt-p10',
  name: 'Detached Local Storage',
  summary: 'Preserve web profiles, PIDs, and licenses for downloaded files using deterministic *.ls.json sidecar linksets.',
  goal: 'Prevent the loss of profile compliance, provenance, and web identity when a digital asset is detached from HTTP transport onto a local filesystem without modifying the binary payload.',
  motivation: 'Once downloaded, a file loses its HTTP headers and relies only on ambiguous syntax extensions (.json, .ttl, .csv), while mutating the file breaks checksums and legacy tools. Writing a deterministic [filename].[ext].ls.json RFC 9264 sidecar (and optional user.linkset xattr) preserves global context non-invasively.',
  whenToUse: [
    'Client-side download tools, browser extensions, and offline data pipelines preserving HTTP signposting alongside local files.',
    'Cold-storage archives where payload checksums must stay untouched while retaining profile and citation metadata.'
  ],
  roles: ['local_file', 'sidecar_linkset'],
  requiredRelations: ['profile', 'cite-as'],
  recommendedRelations: ['license', 'alternate'],
  encodingTitle: 'Deterministic Sidecar File (record-36.json.ls.json)',
  encodingLanguage: 'json',
  encodingSnippet: `{\n  "linkset": [\n    {\n      "anchor": "./record-36.json",\n      "profile": [{ "href": "https://example.org/ns/profiles/record+json" }],\n      "cite-as": [{ "href": "https://doi.org/10.14284/170" }],\n      "license": [{ "href": "https://creativecommons.org/licenses/by/4.0/" }],\n      "alternate": [\n        {\n          "href": "https://example.org/id/record/36",\n          "type": "text/turtle"\n        }\n      ]\n    }\n  ]\n}`,
  relatedPatterns: ['RT-P01', 'RT-P03', 'RT-P04'],
  standards: [
    { label: 'RFC 9264 (Linkset)', url: 'https://datatracker.ietf.org/doc/html/rfc9264' },
    { label: 'RFC 8574 (cite-as)', url: 'https://datatracker.ietf.org/doc/html/rfc8574' },
    { label: 'POSIX xattr (user.linkset)', url: 'https://man7.org/linux/man-pages/man7/xattr.7.html' }
  ],
  docUrl: 'https://radical-transparency.net/#/patterns/rt-p10',
  respecUrl: `${RT_CHANNELS.respecSpec}#rt-p10`,
  specSourceUrl: `${SPEC_SOURCE_BASE}rt-p10-detached-local-storage.md`,
  grmpTestType: 'PT-10',
  referenceOnly: true,
  cautionNote: 'Reference Only: Unlike RT-P01 through RT-P09 (live HTTP/web discovery patterns evaluated by webmap-ER), RT-P10 is a client-side filesystem pattern for downloaded *.ls.json sidecar linksets.'
};

export const RT_ALL_PATTERNS: RTPatternDef[] = [...RT_PATTERNS, RT_P10_PATTERN];

export function getPatternById(idOrCodeOrSlug: string): RTPatternDef | undefined {
  const norm = idOrCodeOrSlug.trim().toLowerCase();
  return RT_ALL_PATTERNS.find(
    p => p.id.toLowerCase() === norm || p.rtCode.toLowerCase() === norm || p.slug.toLowerCase() === norm
  );
}

export function searchPatterns(query: string, patterns: RTPatternDef[] = RT_ALL_PATTERNS): RTPatternDef[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return patterns;

  return patterns.filter(p => {
    const haystack = [
      p.rtCode,
      p.id,
      p.slug,
      p.name,
      p.summary,
      p.goal,
      p.motivation,
      ...p.whenToUse,
      ...p.roles,
      ...p.requiredRelations,
      ...p.recommendedRelations,
      ...p.standards.map(s => s.label),
      p.cautionNote || ''
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every(tok => haystack.includes(tok));
  });
}
```

Update `src/core/export/it-ticket.ts` lines 26–29:
```ts
  // Literature & Specification References
  const patternList = RT_PATTERNS.map(
    p => `- **${p.rtCode} / ${p.id} (${p.name})**: [Radical Transparency Specification & Examples](${p.docUrl}) (GRMP Type: \`${p.grmpTestType}\`)`
  ).join('\n');
```

Update `src/core/export/agent-plan.ts` lines 48, 55, and 200:
```ts
// line 48:
> Implement server-side RFC 8288 Web Linking response headers and hostwide discovery mechanisms across this repository's published dataset endpoints to satisfy **Radical Transparency Pattern ${patternDef.rtCode} (${patternDef.name})** under the EOSC Interoperability Framework.

// line 55:
- **Active Conformance Pattern:** **${patternDef.rtCode}** (\`${patternDef.id}\`) — *${patternDef.name}*

// line 200:
- **Radical Transparency Pattern Specification (${patternDef.rtCode}):** [${patternDef.docUrl}](${patternDef.docUrl})
```

Update `src/core/triage/intake-model.ts` line 131:
```ts
      evidence: hasProfile ? 'Extracted from HTTP Link profile header' : 'Suggested default profile',
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/rt.test.ts tests/it-ticket.test.ts tests/intake-model.test.ts tests/agent-plan.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/core/rt/patterns.ts src/core/export/it-ticket.ts src/core/export/agent-plan.ts src/core/triage/intake-model.ts tests/rt.test.ts tests/it-ticket.test.ts
git commit -m "feat(rt): enrich RT-P01 to RT-P10 pattern docs, search, and radical-transparency.net URLs"
```

---

### Task 2: Store Multi-Link Preservation, `updateLinkTarget`, and `showNonRtLinks`

**Files:**
- Modify: `src/core/state/store.ts:4-193,286-352`
- Test: `tests/state.test.ts`

**Interfaces:**
- Produces in `src/core/state/store.ts`:
  - `AppState.ui.showNonRtLinks: boolean` (default `false`)
  - `store.setShowNonRtLinks(show: boolean): void`
  - `store.answerQuestionWithProvenance(questionId, rel, targetUri, source?, evidence?, meta?: { anchor?: string; type?: string; profile?: string; linkSource?: DiscoveredLink['source'] }): void`
  - `store.updateLinkTarget(oldTarget: string, rel: string, newTarget: string): void`

- [ ] **Step 1: Write failing tests in `tests/state.test.ts`**

Append to `tests/state.test.ts`:
```ts
  it('preserves multiple links with the same rel when targets or anchors differ', () => {
    const store = new AppStore();
    store.answerQuestionWithProvenance('q-alt-1', 'alternate', 'https://example.org/item.ttl', 'AUTO_LINK_HEADER');
    store.answerQuestionWithProvenance('q-alt-2', 'alternate', 'https://example.org/item.jsonld', 'AUTO_LINK_HEADER');
    store.answerQuestionWithProvenance(
      'q-alt-3',
      'alternate',
      'https://example.org/item.ttl',
      'AUTO_LINK_HEADER',
      'From variant menu',
      { anchor: 'https://example.org/other' }
    );

    expect(store.getState().links).toHaveLength(3);
  });

  it('updates a single link target in place via updateLinkTarget and defaults showNonRtLinks to false', () => {
    const store = new AppStore();
    expect(store.getState().ui.showNonRtLinks).toBe(false);
    store.setShowNonRtLinks(true);
    expect(store.getState().ui.showNonRtLinks).toBe(true);

    store.answerQuestionWithProvenance('q1', 'alternate', 'https://example.org/v1.ttl', 'HUMAN');
    store.answerQuestionWithProvenance('q2', 'alternate', 'https://example.org/v1.jsonld', 'HUMAN');
    store.updateLinkTarget('https://example.org/v1.ttl', 'alternate', 'https://example.org/v2.ttl');

    const targets = store.getState().links.map(l => l.target);
    expect(targets).toEqual(['https://example.org/v2.ttl', 'https://example.org/v1.jsonld']);
  });
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/state.test.ts`
Expected: FAIL (`store.setShowNonRtLinks is not a function`, `links` length is 1 instead of 3).

- [ ] **Step 3: Implement multi-link preservation, `updateLinkTarget`, and `showNonRtLinks` in `src/core/state/store.ts`**

Update `src/core/state/store.ts`:
- Add `'UPDATE_LINK'` to `UserInteractionEvent['type']`.
- Add `showNonRtLinks: boolean` to `AppState['ui']` and initialize `showNonRtLinks: false` in constructor, `restoreSession`, and `reset`.
- Add `setShowNonRtLinks(show: boolean): void`.
- Update `answerQuestion`: deduplicate by `l.rel.toLowerCase() === rel.toLowerCase() && l.target === targetUri && !l.anchor`.
- Update `answerQuestionWithProvenance` to accept optional 6th param `meta?: { anchor?: string; type?: string; profile?: string; linkSource?: DiscoveredLink['source'] }` and deduplicate `links` by `(l.rel.toLowerCase() === rel.toLowerCase() && l.target === targetUri && (l.anchor || '') === (meta?.anchor || ''))`, and `provenanceHistory` by `(p.rel.toLowerCase() === rel.toLowerCase() && p.targetUri === targetUri)`.
- Add `updateLinkTarget(oldTarget: string, rel: string, newTarget: string)`:
```ts
  public updateLinkTarget(oldTarget: string, rel: string, newTarget: string): void {
    const event: UserInteractionEvent = {
      id: crypto.randomUUID(),
      type: 'UPDATE_LINK',
      timestamp: Date.now(),
      payload: { oldTarget, rel, newTarget }
    };
    this.state.history.push(event);

    const idx = this.state.links.findIndex(
      l => l.target === oldTarget && l.rel.toLowerCase() === rel.toLowerCase()
    );
    if (idx >= 0) {
      this.state.links[idx] = { ...this.state.links[idx], target: newTarget };
    } else {
      this.state.links.push({ target: newTarget, rel, source: 'link-header' });
    }

    const provIdx = this.state.provenanceHistory.findIndex(
      p => p.targetUri === oldTarget && p.rel.toLowerCase() === rel.toLowerCase()
    );
    const updatedProv: RelationProvenance = {
      rel,
      targetUri: newTarget,
      source: 'HUMAN',
      evidence: 'Updated via Node Inspector',
      timestamp: Date.now()
    };
    if (provIdx >= 0) {
      this.state.provenanceHistory[provIdx] = updatedProv;
    } else {
      this.state.provenanceHistory.push(updatedProv);
    }

    this.notify();
  }
```
- Handle `UPDATE_LINK` and `meta` replay inside `undo()`.

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/state.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/core/state/store.ts tests/state.test.ts
git commit -m "feat(state): preserve multi-target links, add updateLinkTarget and showNonRtLinks"
```

---

### Task 3: 60° Hex-Lace Visual Tokens, 13 Station Icons & Family Classifier

**Files:**
- Create: `src/ui/graph/hex-lace/tokens.ts`
- Create: `src/ui/graph/hex-lace/icons.ts`
- Test: `tests/hex-tokens.test.ts`

**Interfaces:**
- Produces in `src/ui/graph/hex-lace/tokens.ts`:
  - `HexTheme`, `LinkFamilyKey`, `EdgeStyleKey`, `SurfacePalette`, `EdgeStyleDef`, `LinkFamilyDef`
  - `HEX_GRID_TOKENS`, `SURFACE_TOKENS`, `EDGE_STYLES`, `LINK_FAMILIES`
  - `resolveLinkFamily(rel: string): { familyKey: LinkFamilyKey; isRt: boolean }`
  - `RT_RELS: Set<string>`
- Produces in `src/ui/graph/hex-lace/icons.ts`:
  - `StationType` (`'resource' | 'concept' | 'representation' | 'pid' | 'profile' | 'metadata' | 'linkset' | 'api' | 'subset' | 'catalog' | 'sitemap' | 'robots' | 'version'`)
  - `STATION_ICONS: Record<StationType, string>`
  - `inferStationType(rel: string, uri: string, isSeed?: boolean): StationType`

- [ ] **Step 1: Write failing test `tests/hex-tokens.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import {
  HEX_GRID_TOKENS,
  SURFACE_TOKENS,
  LINK_FAMILIES,
  resolveLinkFamily
} from '../src/ui/graph/hex-lace/tokens';
import { STATION_ICONS, inferStationType } from '../src/ui/graph/hex-lace/icons';

describe('60-deg Hex-Lace Tokens & Icons', () => {
  it('matches canonical PR #1 grid and surface tokens', () => {
    expect(HEX_GRID_TOKENS.r).toBe(26.0);
    expect(HEX_GRID_TOKENS.node_r).toBe(18.5);
    expect(HEX_GRID_TOKENS.hub_outer_r).toBe(26.0);
    expect(SURFACE_TOKENS.light.bg).toBe('#ffffff');
    expect(SURFACE_TOKENS.light.ink).toBe('#0b1c30');
    expect(SURFACE_TOKENS.dark.bg).toBe('#0b1c30');
    expect(SURFACE_TOKENS.dark.ink).toBe('#eef4ff');
  });

  it('classifies RT relations into semantic link families and marks non-RT as other', () => {
    expect(resolveLinkFamily('profile')).toEqual({ familyKey: 'conformity', isRt: true });
    expect(resolveLinkFamily('http://schema.org/hasPart')).toEqual({ familyKey: 'conformity', isRt: true });
    expect(resolveLinkFamily('alternate')).toEqual({ familyKey: 'conneg', isRt: true });
    expect(resolveLinkFamily('cite-as')).toEqual({ familyKey: 'identity', isRt: true });
    expect(resolveLinkFamily('describedby')).toEqual({ familyKey: 'description', isRt: true });
    expect(resolveLinkFamily('item')).toEqual({ familyKey: 'structure', isRt: true });
    expect(resolveLinkFamily('latest-version')).toEqual({ familyKey: 'lifecycle', isRt: true });
    expect(resolveLinkFamily('linkset')).toEqual({ familyKey: 'discovery', isRt: true });
    expect(resolveLinkFamily('stylesheet')).toEqual({ familyKey: 'other', isRt: false });
    expect(Object.keys(LINK_FAMILIES)).toContain('other');
  });

  it('provides all 13 standardized station icons and infers station types', () => {
    expect(Object.keys(STATION_ICONS)).toHaveLength(13);
    expect(inferStationType('profile', 'https://w3id.org/ro/crate/1.1')).toBe('profile');
    expect(inferStationType('cite-as', 'https://doi.org/10.14284/123')).toBe('pid');
    expect(inferStationType('service-desc', 'https://example.org/openapi.json')).toBe('api');
    expect(inferStationType('latest-version', 'https://example.org/v2')).toBe('version');
    expect(inferStationType('', 'https://example.org/catalog/main', true)).toBe('catalog');
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/hex-tokens.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Create `src/ui/graph/hex-lace/tokens.ts` and `src/ui/graph/hex-lace/icons.ts`**

Write `src/ui/graph/hex-lace/tokens.ts`:
```ts
export type HexTheme = 'light' | 'dark';

export type LinkFamilyKey =
  | 'conformity'
  | 'conneg'
  | 'identity'
  | 'description'
  | 'structure'
  | 'lifecycle'
  | 'discovery'
  | 'transport'
  | 'deprecated'
  | 'other';

export type EdgeStyleKey = 'declared' | 'inferred' | 'transport' | 'deprecated';

export const HEX_GRID_TOKENS = {
  r: 26.0,
  node_r: 18.5,
  hub_r: 21.5,
  hub_outer_r: 26.0,
  lane_step: 9.5,
  fillet_r: 14.0,
  chevron_step: 45.0
} as const;

export interface SurfacePalette {
  bg: string;
  card_bg: string;
  ink: string;
  muted: string;
  mesh_stroke: string;
  mesh_opacity: number;
  mesh_pin_opacity: number;
  node_fill: string;
  node_rim: string;
  zone_fill: string;
  zone_opacities: [number, number, number];
  zone_border_opacity: number;
  halo: string;
}

export const SURFACE_TOKENS: Record<HexTheme, SurfacePalette> = {
  light: {
    bg: '#ffffff',
    card_bg: '#f8f9ff',
    ink: '#0b1c30',
    muted: '#455264',
    mesh_stroke: '#0b1c30',
    mesh_opacity: 0.085,
    mesh_pin_opacity: 0.135,
    node_fill: '#ffffff',
    node_rim: '#0b1c30',
    zone_fill: '#0b1c30',
    zone_opacities: [0.032, 0.062, 0.095],
    zone_border_opacity: 0.16,
    halo: '#ffffff'
  },
  dark: {
    bg: '#0b1c30',
    card_bg: '#0b1c30',
    ink: '#eef4ff',
    muted: '#9db0ca',
    mesh_stroke: '#dbe8ff',
    mesh_opacity: 0.10,
    mesh_pin_opacity: 0.155,
    node_fill: '#0b1c30',
    node_rim: '#eaf1ff',
    zone_fill: '#dbe8ff',
    zone_opacities: [0.045, 0.082, 0.125],
    zone_border_opacity: 0.24,
    halo: '#0b1c30'
  }
};

export interface EdgeStyleDef {
  label: string;
  stroke_width: number;
  dasharray: string | null;
  chevron_scale: number;
  opacity: number;
  label_opacity: number;
}

export const EDGE_STYLES: Record<EdgeStyleKey, EdgeStyleDef> = {
  declared: {
    label: 'Declared link (explicit)',
    stroke_width: 2.9,
    dasharray: null,
    chevron_scale: 1.0,
    opacity: 1.0,
    label_opacity: 1.0
  },
  inferred: {
    label: 'Projected missing / inferred link',
    stroke_width: 2.5,
    dasharray: '7 5',
    chevron_scale: 0.92,
    opacity: 0.58,
    label_opacity: 0.78
  },
  transport: {
    label: 'HTTP / crawl mechanics',
    stroke_width: 1.85,
    dasharray: '2.5 4.5',
    chevron_scale: 0.85,
    opacity: 1.0,
    label_opacity: 1.0
  },
  deprecated: {
    label: 'Deprecated anti-pattern',
    stroke_width: 2.1,
    dasharray: '3 4',
    chevron_scale: 0.9,
    opacity: 0.78,
    label_opacity: 0.85
  }
};

export interface LinkFamilyDef {
  key: LinkFamilyKey;
  label: string;
  shortLabel: string;
  relations: string[];
  light: string;
  dark: string;
}

export const LINK_FAMILIES: Record<LinkFamilyKey, LinkFamilyDef> = {
  conformity: {
    key: 'conformity',
    label: 'Conformity & Typing',
    shortLabel: 'CONFORMITY & TYPING',
    relations: ['profile', 'http://schema.org/haspart', 'schema:haspart', 'haspart', 'http://schema.org/ispartof', 'ispartof', 'type'],
    light: '#1c4ed8',
    dark: '#729eff'
  },
  conneg: {
    key: 'conneg',
    label: 'Content Negotiation',
    shortLabel: 'CONTENT NEGOTIATION',
    relations: ['alternate'],
    light: '#037599',
    dark: '#4cc9f0'
  },
  identity: {
    key: 'identity',
    label: 'Identity & Citation',
    shortLabel: 'IDENTITY & CITATION',
    relations: ['cite-as', 'self', 'canonical'],
    light: '#0e7c61',
    dark: '#43d1a8'
  },
  description: {
    key: 'description',
    label: 'Description & Service',
    shortLabel: 'DESCRIPTION & SERVICE',
    relations: ['describedby', 'describes', 'service-desc', 'service-doc', 'service-meta', 'status', 'author', 'license'],
    light: '#527a26',
    dark: '#97c95c'
  },
  structure: {
    key: 'structure',
    label: 'Structure & Membership',
    shortLabel: 'STRUCTURE & MEMBERSHIP',
    relations: ['collection', 'item'],
    light: '#b85d19',
    dark: '#f09a4e'
  },
  lifecycle: {
    key: 'lifecycle',
    label: 'Lifecycle & Versioning',
    shortLabel: 'LIFECYCLE & VERSIONING',
    relations: ['latest-version', 'predecessor-version', 'successor-version', 'version-history'],
    light: '#a62c4b',
    dark: '#f07896'
  },
  discovery: {
    key: 'discovery',
    label: 'Linksets & Discovery',
    shortLabel: 'LINKSETS & DISCOVERY',
    relations: ['linkset', 'api-catalog', 'rs:ln', 'index', 'search'],
    light: '#7a3b8c',
    dark: '#c98bdb'
  },
  transport: {
    key: 'transport',
    label: 'HTTP & Crawl Mechanics',
    shortLabel: 'HTTP & CRAWL MECHANICS',
    relations: ['redirect', 'robots', 'loc', 'sitemap'],
    light: '#5c6778',
    dark: '#9aa6ba'
  },
  deprecated: {
    key: 'deprecated',
    label: 'Deprecated Anti-pattern',
    shortLabel: 'DEPRECATED',
    relations: ['deprecated'],
    light: '#b4232c',
    dark: '#f2747c'
  },
  other: {
    key: 'other',
    label: 'Other Relations',
    shortLabel: 'OTHER RELATIONS',
    relations: [],
    light: '#64748b',
    dark: '#94a3b8'
  }
};

const REL_TO_FAMILY = new Map<string, LinkFamilyKey>();
export const RT_RELS = new Set<string>();

(Object.values(LINK_FAMILIES) as LinkFamilyDef[]).forEach(fam => {
  if (fam.key === 'other') return;
  fam.relations.forEach(rel => {
    REL_TO_FAMILY.set(rel.toLowerCase(), fam.key);
    RT_RELS.add(rel.toLowerCase());
  });
});

export function resolveLinkFamily(rel: string): { familyKey: LinkFamilyKey; isRt: boolean } {
  const norm = (rel || '').toLowerCase().trim();
  const matched = REL_TO_FAMILY.get(norm);
  if (matched) {
    return { familyKey: matched, isRt: true };
  }
  return { familyKey: 'other', isRt: false };
}
```

Write `src/ui/graph/hex-lace/icons.ts`:
```ts
export type StationType =
  | 'resource'
  | 'concept'
  | 'representation'
  | 'pid'
  | 'profile'
  | 'metadata'
  | 'linkset'
  | 'api'
  | 'subset'
  | 'catalog'
  | 'sitemap'
  | 'robots'
  | 'version';

export const STATION_ICONS: Record<StationType, string> = {
  resource: '<polygon class="icon-stroke" points="0,-7.5 7.5,0 0,7.5 -7.5,0" stroke-width="1.6"/><circle class="icon-fill" cx="0" cy="0" r="2.1"/>',
  concept: '<circle class="icon-stroke" cx="0" cy="0" r="4.6" stroke-width="1.65"/><circle class="icon-fill" cx="0" cy="0" r="1.6"/><line class="icon-stroke" x1="0" y1="-8.0" x2="0" y2="-5.8" stroke-width="1.5"/><line class="icon-stroke" x1="0" y1="5.8" x2="0" y2="8.0" stroke-width="1.5"/><line class="icon-stroke" x1="-8.0" y1="0" x2="-5.8" y2="0" stroke-width="1.5"/><line class="icon-stroke" x1="5.8" y1="0" x2="8.0" y2="0" stroke-width="1.5"/>',
  representation: '<path class="icon-stroke" d="M -5.5 -7.5 H 1.8 L 5.5 -3.8 V 7.5 H -5.5 Z" stroke-width="1.6"/><path class="icon-stroke" d="M 1.8 -7.5 V -3.8 H 5.5" stroke-width="1.4"/><line class="icon-stroke" x1="-3.0" y1="0.8" x2="3.0" y2="0.8" stroke-width="1.4"/><line class="icon-stroke" x1="-3.0" y1="3.8" x2="2.0" y2="3.8" stroke-width="1.4"/>',
  pid: '<circle class="icon-stroke" cx="0" cy="-5.2" r="2.1" stroke-width="1.55"/><line class="icon-stroke" x1="0" y1="-3.1" x2="0" y2="7.0" stroke-width="1.65"/><line class="icon-stroke" x1="-3.8" y1="-0.8" x2="3.8" y2="-0.8" stroke-width="1.55"/><path class="icon-stroke" d="M -6.2 2.4 A 6.4 6.4 0 0 0 6.2 2.4" stroke-width="1.65"/>',
  profile: '<polygon class="icon-stroke" points="0,-7.8 6.8,-3.9 6.8,3.9 0,7.8 -6.8,3.9 -6.8,-3.9" stroke-width="1.5"/><path class="icon-stroke" d="M -3.4 0.2 L -1.0 2.7 L 3.8 -2.5" stroke-width="1.75"/>',
  metadata: '<circle class="icon-fill" cx="-5.5" cy="-4.2" r="1.25"/><line class="icon-stroke" x1="-2.2" y1="-4.2" x2="6.0" y2="-4.2" stroke-width="1.6"/><circle class="icon-fill" cx="-5.5" cy="0.0" r="1.25"/><line class="icon-stroke" x1="-2.2" y1="0.0" x2="6.0" y2="0.0" stroke-width="1.6"/><circle class="icon-fill" cx="-5.5" cy="4.2" r="1.25"/><line class="icon-stroke" x1="-2.2" y1="4.2" x2="4.2" y2="4.2" stroke-width="1.6"/>',
  linkset: '<line class="icon-stroke" x1="0" y1="-5.6" x2="-5.4" y2="4.4" stroke-width="1.5"/><line class="icon-stroke" x1="0" y1="-5.6" x2="5.4" y2="4.4" stroke-width="1.5"/><line class="icon-stroke" x1="-5.4" y1="4.4" x2="5.4" y2="4.4" stroke-width="1.5"/><circle class="icon-fill" cx="0" cy="-5.6" r="2.1"/><circle class="icon-fill" cx="-5.4" cy="4.4" r="2.1"/><circle class="icon-fill" cx="5.4" cy="4.4" r="2.1"/>',
  api: '<path class="icon-stroke" d="M -2.5 -6.5 C -5.0 -6.5 -4.8 -2.0 -7.0 0.0 C -4.8 2.0 -5.0 6.5 -2.5 6.5" stroke-width="1.7"/><path class="icon-stroke" d="M 2.5 -6.5 C 5.0 -6.5 4.8 -2.0 7.0 0.0 C 4.8 2.0 5.0 6.5 2.5 6.5" stroke-width="1.7"/><circle class="icon-fill" cx="0" cy="0" r="1.7"/>',
  subset: '<polygon class="icon-stroke" points="-6.8,-6.0 6.8,-6.0 2.0,0.4 2.0,6.6 -2.0,4.8 -2.0,0.4" stroke-width="1.6"/>',
  catalog: '<rect class="icon-stroke" x="-6.4" y="-6.4" width="5.0" height="5.0" rx="1.0" stroke-width="1.5"/><rect class="icon-stroke" x="1.4" y="-6.4" width="5.0" height="5.0" rx="1.0" stroke-width="1.5"/><rect class="icon-stroke" x="-6.4" y="1.4" width="5.0" height="5.0" rx="1.0" stroke-width="1.5"/><rect class="icon-stroke" x="1.4" y="1.4" width="5.0" height="5.0" rx="1.0" stroke-width="1.5"/>',
  sitemap: '<rect class="icon-fill" x="-2.0" y="-7.2" width="4.0" height="3.2" rx="0.8"/><path class="icon-stroke" d="M 0 -4.0 V -0.4 M -5.6 -0.4 H 5.6 M -5.6 -0.4 V 3.4 M 0 -0.4 V 3.4 M 5.6 -0.4 V 3.4" stroke-width="1.5"/><circle class="icon-fill" cx="-5.6" cy="5.0" r="1.7"/><circle class="icon-fill" cx="0" cy="5.0" r="1.7"/><circle class="icon-fill" cx="5.6" cy="5.0" r="1.7"/>',
  robots: '<path class="icon-stroke" d="M -6.8 6.5 H 6.8 M -5.0 6.5 V -3.5 L 0 -6.8 L 5.0 -3.5 V 6.5" stroke-width="1.6"/><rect class="icon-fill" x="-1.6" y="0.5" width="3.2" height="6.0" rx="0.6"/>',
  version: '<path class="icon-stroke" d="M -5.8 -2.8 A 6.6 6.6 0 1 1 -5.8 3.2" stroke-width="1.65"/><path class="icon-stroke" d="M -7.6 -1.4 L -5.8 -3.4 L -3.4 -2.2" stroke-width="1.5"/><circle class="icon-fill" cx="0" cy="0" r="1.9"/>'
};

export function inferStationType(rel: string, uri: string, isSeed = false): StationType {
  const normRel = (rel || '').toLowerCase().trim();
  const normUri = (uri || '').toLowerCase().trim();

  if (isSeed) {
    if (normUri.includes('/catalog') || normUri.includes('/collection')) return 'catalog';
    if (normUri.includes('/api') || normUri.includes('openapi')) return 'api';
    return 'resource';
  }

  if (
    normRel === 'profile' ||
    normRel === 'http://schema.org/haspart' ||
    normRel === 'schema:haspart' ||
    normRel === 'haspart' ||
    normRel === 'http://schema.org/ispartof' ||
    normRel === 'ispartof' ||
    normRel === 'type'
  ) {
    return 'profile';
  }
  if (normRel === 'alternate') return 'representation';
  if (
    normRel === 'cite-as' ||
    normRel === 'canonical' ||
    normRel === 'self' ||
    normUri.includes('doi.org/') ||
    normUri.includes('handle.net/') ||
    normUri.includes('w3id.org/')
  ) {
    return 'pid';
  }
  if (normRel === 'describedby' || normRel === 'describes' || normRel === 'license' || normRel === 'author') {
    return 'metadata';
  }
  if (normRel === 'service-desc' || normRel === 'service-doc' || normRel === 'service-meta' || normRel === 'status') {
    return 'api';
  }
  if (normRel === 'linkset' || normRel === 'rs:ln') return 'linkset';
  if (normRel === 'api-catalog') return 'catalog';
  if (normRel === 'collection' || normRel === 'item' || normRel === 'index' || normRel === 'search') {
    return normRel === 'item' && normUri.includes('?') ? 'subset' : 'catalog';
  }
  if (
    normRel === 'latest-version' ||
    normRel === 'predecessor-version' ||
    normRel === 'successor-version' ||
    normRel === 'version-history'
  ) {
    return 'version';
  }
  if (normRel === 'sitemap' || normRel === 'loc' || normUri.endsWith('sitemap.xml')) return 'sitemap';
  if (normRel === 'robots' || normUri.endsWith('robots.txt')) return 'robots';

  return 'resource';
}
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-tokens.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/tokens.ts src/ui/graph/hex-lace/icons.ts tests/hex-tokens.test.ts
git commit -m "feat(hex-lace): add PR #1 visual tokens, 13 station glyphs, and family classifier"
```

---

### Task 4: 60° *Tullegrond* Lattice Geometry, Rim Trimming, Filleting & `hex_hull` Zones

**Files:**
- Create: `src/ui/graph/hex-lace/lattice.ts`
- Test: `tests/hex-lattice.test.ts`

**Interfaces:**
- Produces in `src/ui/graph/hex-lace/lattice.ts`:
  - `Point` (`[number, number]`), `CompassDir` (`'E' | 'SE' | 'SW' | 'W' | 'NW' | 'NE' | 'N' | 'S'`), `HexNormalDir` (`'E' | 'SE' | 'SW' | 'W' | 'NW' | 'NE'`)
  - `HEX_DIRS`, `fmt(v)`
  - `hexToPx(col, row, gridR)`, `pointyHexVertices(cx, cy, r)`, `stepCompass(col, row, dir, steps)`
  - `slotOffsets(n)`, `offsetPolyline(pts, offset)`
  - `trimPolylineToHexes(pts, srcCenter, srcR, tgtCenter, tgtR)`
  - `buildFilletedPath(pts, filletR): { d: string; spans: Array<[Point, Point]> }`
  - `computeHexHullZone(points, gridR, padDx?): { points: Point[]; edgeMap: Partial<Record<HexNormalDir, [Point, Point]>> }`

- [ ] **Step 1: Write failing test `tests/hex-lattice.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import {
  hexToPx,
  pointyHexVertices,
  stepCompass,
  slotOffsets,
  trimPolylineToHexes,
  buildFilletedPath,
  computeHexHullZone
} from '../src/ui/graph/hex-lace/lattice';

describe('60-deg Tullegrond Lattice Geometry', () => {
  it('computes odd-r pointy-top hex coordinates with +0.5*DX odd row shift', () => {
    const r = 26;
    const dx = Math.sqrt(3) * r;
    expect(hexToPx(0, 0, r)).toEqual([0, 0]);
    const [x1, y1] = hexToPx(0, 1, r);
    expect(x1).toBeCloseTo(0.5 * dx, 5);
    expect(y1).toBeCloseTo(1.5 * r, 5);
  });

  it('steps along exact 60-deg and 90-deg lattice bearings', () => {
    const r = 26;
    const p0 = hexToPx(0, 0, r);
    const [cNE, rNE] = stepCompass(0, 0, 'NE', 2);
    const pNE = hexToPx(cNE, rNE, r);
    const angleDeg = (Math.atan2(pNE[1] - p0[1], pNE[0] - p0[0]) * 180) / Math.PI;
    expect(angleDeg).toBeCloseTo(-60, 2);

    const [cS, rS] = stepCompass(0, 0, 'S', 1);
    const pS = hexToPx(cS, rS, r);
    expect(pS[0]).toBeCloseTo(0, 5);
    expect(pS[1]).toBeGreaterThan(0);
  });

  it('trims polylines flush to source and target hex rims and fillets corners', () => {
    const src = hexToPx(0, 0, 26);
    const mid = hexToPx(2, 0, 26);
    const tgt = hexToPx(3, -2, 26);
    const trimmed = trimPolylineToHexes([src, mid, tgt], src, 26, tgt, 18.5);
    expect(Math.hypot(trimmed[0][0] - src[0], trimmed[0][1] - src[1])).toBeGreaterThan(20);
    expect(Math.hypot(trimmed[trimmed.length - 1][0] - tgt[0], trimmed[trimmed.length - 1][1] - tgt[1])).toBeGreaterThan(15);

    const filleted = buildFilletedPath(trimmed, 14);
    expect(filleted.d).toContain('Q ');
    expect(filleted.spans.length).toBeGreaterThanOrEqual(2);
    expect(slotOffsets(2)).toEqual([-0.9, 0.9]);
  });

  it('computes 6-sided lattice-snapped hex_hull zones with edgeMap', () => {
    const pts = [hexToPx(2, -2, 26), hexToPx(3, -2, 26)];
    const hull = computeHexHullZone(pts, 26, 0.85);
    expect(hull.points.length).toBe(6);
    expect(hull.edgeMap.NE).toBeDefined();
    expect(hull.edgeMap.SW).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/hex-lattice.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Create `src/ui/graph/hex-lace/lattice.ts`**

```ts
export type Point = [number, number];
export type HexNormalDir = 'E' | 'SE' | 'SW' | 'W' | 'NW' | 'NE';
export type CompassDir = HexNormalDir | 'N' | 'S';

export const HEX_DIRS: Array<[HexNormalDir, Point]> = [
  ['E', [1.0, 0.0]],
  ['SE', [0.5, Math.sqrt(3) / 2.0]],
  ['SW', [-0.5, Math.sqrt(3) / 2.0]],
  ['W', [-1.0, 0.0]],
  ['NW', [-0.5, -Math.sqrt(3) / 2.0]],
  ['NE', [0.5, -Math.sqrt(3) / 2.0]]
];

const OPPOSITE_DIR: Record<CompassDir, CompassDir> = {
  N: 'S',
  S: 'N',
  E: 'W',
  W: 'E',
  NE: 'SW',
  SW: 'NE',
  NW: 'SE',
  SE: 'NW'
};

export function fmt(v: number): string {
  const s = v.toFixed(2).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}

export function hexToPx(col: number, row: number, gridR: number): Point {
  const dx = Math.sqrt(3) * gridR;
  const dy = 1.5 * gridR;
  const rInt = Math.round(row);
  let rowShift = 0;
  if (Math.abs(row - rInt) < 1e-6) {
    rowShift = rInt % 2 !== 0 ? 0.5 : 0.0;
  } else {
    const r0 = Math.floor(row);
    const t = row - r0;
    const s0 = r0 % 2 !== 0 ? 0.5 : 0.0;
    const s1 = (r0 + 1) % 2 !== 0 ? 0.5 : 0.0;
    rowShift = s0 + t * (s1 - s0);
  }
  return [(col + rowShift) * dx, row * dy];
}

export function pointyHexVertices(cx: number, cy: number, r: number): Point[] {
  const verts: Point[] = [];
  for (let k = 0; k < 6; k++) {
    const rad = ((30 + 60 * k) * Math.PI) / 180;
    verts.push([cx + r * Math.cos(rad), cy + r * Math.sin(rad)]);
  }
  return verts;
}

function stepDiagOne(col: number, row: number, dir: 'NE' | 'SE' | 'NW' | 'SW'): [number, number] {
  const isOdd = Math.round(row) % 2 !== 0;
  if (dir === 'NE') return [col + (isOdd ? 1 : 0), row - 1];
  if (dir === 'SE') return [col + (isOdd ? 1 : 0), row + 1];
  if (dir === 'NW') return [col + (isOdd ? 0 : -1), row - 1];
  return [col + (isOdd ? 0 : -1), row + 1];
}

export function stepCompass(col: number, row: number, direction: CompassDir, steps: number): [number, number] {
  let d = direction;
  let count = steps;
  if (count < 0) {
    d = OPPOSITE_DIR[d];
    count = -count;
  }
  if (d === 'E') return [col + count, row];
  if (d === 'W') return [col - count, row];
  if (d === 'N') return [col, row - 2 * count];
  if (d === 'S') return [col, row + 2 * count];

  const whole = Math.floor(count + 1e-9);
  const frac = Math.max(0, count - whole);
  let c = col;
  let r = row;
  for (let i = 0; i < whole; i++) {
    [c, r] = stepDiagOne(c, r, d);
  }
  if (frac > 1e-6) {
    const [nc, nr] = stepDiagOne(c, r, d);
    c = c + frac * (nc - c);
    r = r + frac * (nr - r);
  }
  return [c, r];
}

export function slotOffsets(n: number): number[] {
  if (n <= 1) return [0];
  const step = n === 2 ? 1.8 : n === 3 ? 0.75 : 0.7;
  const mid = (n + 1) / 2;
  const out: number[] = [];
  for (let k = 1; k <= n; k++) {
    out.push(Number(((k - mid) * step).toFixed(4)));
  }
  return out;
}

function lineIntersect(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
  const den = (p1[0] - p2[0]) * (p3[1] - p4[1]) - (p1[1] - p2[1]) * (p3[0] - p4[0]);
  if (Math.abs(den) < 1e-6) return null;
  const a = p1[0] * p2[1] - p1[1] * p2[0];
  const b = p3[0] * p4[1] - p3[1] * p4[0];
  return [
    (a * (p3[0] - p4[0]) - (p1[0] - p2[0]) * b) / den,
    (a * (p3[1] - p4[1]) - (p1[1] - p2[1]) * b) / den
  ];
}

export function offsetPolyline(pts: Point[], offset: number): Point[] {
  if (Math.abs(offset) < 1e-6 || pts.length < 2) return pts.map(p => [p[0], p[1]]);
  const segs: Array<[Point, Point]> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    segs.push([
      [ax + nx * offset, ay + ny * offset],
      [bx + nx * offset, by + ny * offset]
    ]);
  }
  const out: Point[] = [segs[0][0]];
  for (let i = 0; i < segs.length - 1; i++) {
    const s1 = segs[i];
    const s2 = segs[i + 1];
    const inter = lineIntersect(s1[0], s1[1], s2[0], s2[1]);
    if (!inter || Math.hypot(inter[0] - s1[1][0], inter[1] - s1[1][1]) > Math.abs(offset) * 3) {
      out.push([0.5 * (s1[1][0] + s2[0][0]), 0.5 * (s1[1][1] + s2[0][1])]);
    } else {
      out.push(inter);
    }
  }
  out.push(segs[segs.length - 1][1]);
  return out;
}

export function sdSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom > 0 ? Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom)) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h);
}

export function pointInPoly(x: number, y: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function sdPoly(x: number, y: number, poly: Point[]): number {
  let minD2 = Number.POSITIVE_INFINITY;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const d = sdSegment(x, y, ax, ay, bx, by);
    if (d * d < minD2) minD2 = d * d;
  }
  const dist = Math.sqrt(minD2);
  return pointInPoly(x, y, poly) ? -dist : dist;
}

export function bisectBoundary(pIn: Point, pOut: Point, fn: (x: number, y: number) => number, iters = 16): Point {
  let loX = pIn[0];
  let loY = pIn[1];
  let hiX = pOut[0];
  let hiY = pOut[1];
  let vLo = fn(loX, loY);
  for (let i = 0; i < iters; i++) {
    const mx = 0.5 * (loX + hiX);
    const my = 0.5 * (loY + hiY);
    const vm = fn(mx, my);
    if ((vLo <= 0 && vm <= 0) || (vLo >= 0 && vm >= 0)) {
      loX = mx;
      loY = my;
      vLo = vm;
    } else {
      hiX = mx;
      hiY = my;
    }
  }
  return [0.5 * (loX + hiX), 0.5 * (loY + hiY)];
}

export function trimPolylineToHexes(
  pts: Point[],
  srcCenter: Point,
  srcR: number,
  tgtCenter: Point,
  tgtR: number
): Point[] {
  if (pts.length < 2) return pts;
  let out: Point[] = pts.map(p => [p[0], p[1]]);

  const srcPoly = pointyHexVertices(srcCenter[0], srcCenter[1], srcR);
  if (sdPoly(out[0][0], out[0][1], srcPoly) < 0) {
    for (let idx = 0; idx < out.length - 1; idx++) {
      const a = out[idx];
      const b = out[idx + 1];
      if (sdPoly(b[0], b[1], srcPoly) >= 0) {
        const hit = bisectBoundary(a, b, (x, y) => sdPoly(x, y, srcPoly));
        out = [hit, ...out.slice(idx + 1)];
        break;
      }
    }
  }

  const tgtPoly = pointyHexVertices(tgtCenter[0], tgtCenter[1], tgtR);
  if (sdPoly(out[out.length - 1][0], out[out.length - 1][1], tgtPoly) < 0) {
    for (let idx = out.length - 1; idx > 0; idx--) {
      const bIn = out[idx];
      const aOut = out[idx - 1];
      if (sdPoly(aOut[0], aOut[1], tgtPoly) >= 0) {
        const hit = bisectBoundary(bIn, aOut, (x, y) => sdPoly(x, y, tgtPoly));
        out = [...out.slice(0, idx), hit];
        break;
      }
    }
  }

  const cleaned: Point[] = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    if (Math.hypot(out[i][0] - prev[0], out[i][1] - prev[1]) > 0.8) {
      cleaned.push(out[i]);
    }
  }
  return cleaned.length >= 2 ? cleaned : out;
}

export function buildFilletedPath(pts: Point[], filletR: number): { d: string; spans: Array<[Point, Point]> } {
  if (pts.length < 2) return { d: '', spans: [] };
  if (pts.length === 2) {
    return {
      d: `M ${fmt(pts[0][0])} ${fmt(pts[0][1])} L ${fmt(pts[1][0])} ${fmt(pts[1][1])}`,
      spans: [[pts[0], pts[1]]]
    };
  }

  const cmds: string[] = [`M ${fmt(pts[0][0])} ${fmt(pts[0][1])}`];
  const spans: Array<[Point, Point]> = [];
  let curStart = pts[0];

  for (let i = 1; i < pts.length - 1; i++) {
    const pPrev = pts[i - 1];
    const pCur = pts[i];
    const pNext = pts[i + 1];
    const vxIn = pCur[0] - pPrev[0];
    const vyIn = pCur[1] - pPrev[1];
    const vxOut = pNext[0] - pCur[0];
    const vyOut = pNext[1] - pCur[1];
    const lIn = Math.hypot(vxIn, vyIn);
    const lOut = Math.hypot(vxOut, vyOut);
    if (lIn < 1e-3 || lOut < 1e-3) continue;

    const uxIn = vxIn / lIn;
    const uyIn = vyIn / lIn;
    const uxOut = vxOut / lOut;
    const uyOut = vyOut / lOut;

    if (Math.abs(uxIn * uyOut - uyIn * uxOut) < 1e-3) continue;

    const cut = Math.min(filletR, 0.42 * lIn, 0.42 * lOut);
    const pEnter: Point = [pCur[0] - uxIn * cut, pCur[1] - uyIn * cut];
    const pExit: Point = [pCur[0] + uxOut * cut, pCur[1] + uyOut * cut];

    cmds.push(`L ${fmt(pEnter[0])} ${fmt(pEnter[1])}`);
    cmds.push(`Q ${fmt(pCur[0])} ${fmt(pCur[1])}, ${fmt(pExit[0])} ${fmt(pExit[1])}`);
    spans.push([curStart, pEnter]);
    curStart = pExit;
  }

  cmds.push(`L ${fmt(pts[pts.length - 1][0])} ${fmt(pts[pts.length - 1][1])}`);
  spans.push([curStart, pts[pts.length - 1]]);
  return { d: cmds.join(' '), spans };
}

export function clipHalfPlanes(
  planes: Array<[HexNormalDir, Point, number]>
): { points: Point[]; edgeMap: Partial<Record<HexNormalDir, [Point, Point]>> } {
  const big = 1e5;
  let poly: Point[] = [
    [-big, -big],
    [big, -big],
    [big, big],
    [-big, big]
  ];

  for (const [, [nx, ny], d] of planes) {
    if (poly.length === 0) break;
    const out: Point[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const da = nx * a[0] + ny * a[1] - d;
      const db = nx * b[0] + ny * b[1] - d;
      const aIn = da <= 1e-6;
      const bIn = db <= 1e-6;
      if (aIn && bIn) {
        out.push(b);
      } else if (aIn && !bIn) {
        const t = Math.abs(da - db) > 1e-9 ? da / (da - db) : 0;
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      } else if (!aIn && bIn) {
        const t = Math.abs(da - db) > 1e-9 ? da / (da - db) : 0;
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        out.push(b);
      }
    }
    poly = out;
  }

  const cleaned: Point[] = [];
  for (const p of poly) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-3) {
      cleaned.push(p);
    }
  }
  if (
    cleaned.length >= 2 &&
    Math.hypot(cleaned[0][0] - cleaned[cleaned.length - 1][0], cleaned[0][1] - cleaned[cleaned.length - 1][1]) <= 1e-3
  ) {
    cleaned.pop();
  }

  const edgeMap: Partial<Record<HexNormalDir, [Point, Point]>> = {};
  for (const [dname, [nx, ny], d] of planes) {
    for (let i = 0; i < cleaned.length; i++) {
      const p0 = cleaned[i];
      const p1 = cleaned[(i + 1) % cleaned.length];
      if (
        Math.abs(nx * p0[0] + ny * p0[1] - d) < 1e-2 &&
        Math.abs(nx * p1[0] + ny * p1[1] - d) < 1e-2 &&
        Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1.0
      ) {
        edgeMap[dname] = [p0, p1];
        break;
      }
    }
  }

  return { points: cleaned, edgeMap };
}

export function computeHexHullZone(
  points: Point[],
  gridR: number,
  padDx = 0.85
): { points: Point[]; edgeMap: Partial<Record<HexNormalDir, [Point, Point]>> } {
  const dx = Math.sqrt(3) * gridR;
  const halfDx = 0.5 * dx;
  const planes: Array<[HexNormalDir, Point, number]> = HEX_DIRS.map(([dname, [nx, ny]]) => {
    const base = Math.max(...points.map(([px, py]) => nx * px + ny * py));
    const rawD = base + padDx * dx;
    const snappedD = Math.ceil((rawD - 1e-6) / halfDx) * halfDx;
    return [dname, [nx, ny], snappedD];
  });
  return clipHalfPlanes(planes);
}
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-lattice.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/lattice.ts tests/hex-lattice.test.ts
git commit -m "feat(hex-lace): add 60-deg odd-r lattice math, rim trimming, filleting, and hex_hull zones"
```

---

### Task 5: Dynamic URI-to-HexLayout Planner (`topology-layout.ts`)

**Files:**
- Create: `src/ui/graph/hex-lace/topology-layout.ts`
- Test: `tests/hex-topology-layout.test.ts`

**Interfaces:**
- Consumes:
  - `HEX_GRID_TOKENS`, `LINK_FAMILIES`, `LinkFamilyKey`, `EdgeStyleKey`, `resolveLinkFamily` from `./tokens`
  - `StationType`, `inferStationType` from `./icons`
  - `Point`, `CompassDir`, `HexNormalDir`, `hexToPx`, `stepCompass`, `slotOffsets`, `offsetPolyline`, `trimPolylineToHexes`, `buildFilletedPath`, `computeHexHullZone` from `./lattice`
  - `DiscoveredLink` from `../../../core/wrx/types`
  - `DiagnosticReport` from `../../../core/triage/diagnostics`
  - `RelationProvenance` from `../../../core/state/store`
- Produces:
  - `HexStationNode`, `HexTransitEdge`, `HexZone`, `HexFamilySummary`, `HexTopologyOptions`, `HexTopologyLayout`
  - `buildHexTopologyLayout(seedUri: string, links: DiscoveredLink[], options?: HexTopologyOptions): HexTopologyLayout`

- [ ] **Step 1: Write failing test `tests/hex-topology-layout.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { buildHexTopologyLayout } from '../src/ui/graph/hex-lace/topology-layout';
import { evaluateHealthAndGaps } from '../src/core/triage/diagnostics';
import { DiscoveredLink } from '../src/core/wrx/types';

describe('Hex-Lace Dynamic Topology Layout', () => {
  it('places seed URI as central hub at (0,0) and creates L0 zones only for populated families', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://doi.org/10.14284/123', rel: 'cite-as', source: 'link-header' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/dataset', links, {
      showMissingLinks: false,
      showNonRtLinks: false
    });

    const hub = layout.nodes.find(n => n.isSeed);
    expect(hub).toBeDefined();
    expect(hub?.style).toBe('hub');
    expect(hub?.x).toBe(0);
    expect(hub?.y).toBe(0);

    // Only conformity and identity families should have zones
    const zoneFamilies = layout.zones.map(z => z.familyKey).sort();
    expect(zoneFamilies).toEqual(['conformity', 'identity']);
    expect(layout.activeFamilies.map(f => f.familyKey).sort()).toEqual(['conformity', 'identity']);
  });

  it('filters non-RT links unless showNonRtLinks is true and reports nonRtCount', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/app.css', rel: 'stylesheet', source: 'html-link' },
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' }
    ];
    const hidden = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false, showNonRtLinks: false });
    expect(hidden.nonRtCount).toBe(1);
    expect(hidden.edges).toHaveLength(1);

    const shown = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false, showNonRtLinks: true });
    expect(shown.edges).toHaveLength(2);
    expect(shown.zones.some(z => z.familyKey === 'other')).toBe(true);
  });

  it('chains multi-hop anchor relations outward and bundles parallel edges with distinct lane offsets', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/profile/composite', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/profile/part-a', rel: 'http://schema.org/hasPart', anchor: 'https://example.org/profile/composite', source: 'linkset' },
      { target: 'https://example.org/profile/composite', rel: 'describedby', source: 'link-header' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    const partNode = layout.nodes.find(n => n.id === 'https://example.org/profile/part-a');
    const compNode = layout.nodes.find(n => n.id === 'https://example.org/profile/composite');
    expect(partNode).toBeDefined();
    expect(compNode).toBeDefined();
    expect(Math.hypot(partNode!.x, partNode!.y)).toBeGreaterThan(Math.hypot(compNode!.x, compNode!.y));

    const parallel = layout.edges.filter(e => e.target === 'https://example.org/profile/composite');
    expect(parallel).toHaveLength(2);
    expect(parallel[0].laneOffset).not.toBe(parallel[1].laneOffset);
  });

  it('places high-fanout targets at distinct non-overlapping coordinates and projects missing gaps inside matching family zones', () => {
    const links: DiscoveredLink[] = Array.from({ length: 8 }, (_, i) => ({
      target: `https://example.org/item/${i + 1}`,
      rel: 'item',
      source: 'linkset' as const
    }));
    const report = evaluateHealthAndGaps('https://example.org/catalog', links);
    const layout = buildHexTopologyLayout('https://example.org/catalog', links, {
      showMissingLinks: true,
      report,
      activePatternId: 'PT-01'
    });

    const coords = new Set(layout.nodes.map(n => `${Math.round(n.x)},${Math.round(n.y)}`));
    expect(coords.size).toBe(layout.nodes.length);

    const ghostProfile = layout.nodes.find(n => n.isGhost && n.rel === 'profile');
    expect(ghostProfile).toBeDefined();
    expect(ghostProfile?.style).toBe('missing');
    expect(ghostProfile?.familyKey).toBe('conformity');
    expect(layout.zones.some(z => z.familyKey === 'conformity')).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/hex-topology-layout.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Create `src/ui/graph/hex-lace/topology-layout.ts`**

```ts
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

  // If a hop's sourceId isn't reachable from rootId directly, re-parent safely to rootId
  const directTargets = new Set(directItems.map(d => d.targetId));
  const familyBuckets = new Map<LinkFamilyKey, PendingItem[]>();

  function addToBucket(item: PendingItem, famKey: LinkFamilyKey) {
    const arr = familyBuckets.get(famKey) || [];
    arr.push(item);
    familyBuckets.set(famKey, arr);
  }

  for (const item of directItems) {
    addToBucket(item, item.familyKey);
  }

  // Find root family for multi-hop items so they stay in their ancestor's sector
  const hopQueue = [...hopItems];
  let safety = 0;
  while (hopQueue.length > 0 && safety < hopItems.length * 3 + 10) {
    safety++;
    const item = hopQueue.shift()!;
    if (!directTargets.has(item.sourceId) && !pending.some(p => p.targetId === item.sourceId)) {
      item.sourceId = rootId;
      directTargets.add(item.targetId);
      addToBucket(item, item.familyKey);
    }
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

  // 8. Route edges & bundle parallel corridors
  const pairGroups = new Map<string, PendingItem[]>();
  for (const it of pending) {
    if (!nodeMap.has(it.sourceId) || !nodeMap.has(it.targetId)) continue;
    const key = `${it.sourceId}-->${it.targetId}`;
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
      const laneOffset = laneMult * HEX_GRID_TOKENS.lane_step;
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
      const perpSign = idx % 2 === 0 ? -1 : 1;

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

  // 10. Summarize active families
  const activeFamilies: HexFamilySummary[] = populatedKeys.map(fk => {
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
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/hex-topology-layout.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/topology-layout.ts tests/hex-topology-layout.test.ts
git commit -m "feat(hex-lace): add dynamic URI-to-HexLayout planner with relevant family zones"
```

---

### Task 6: Deterministic 5-Layer Hex-Lace SVG Renderer & Compatibility Facade

**Files:**
- Create: `src/ui/graph/hex-lace/renderer.ts`
- Modify: `src/ui/graph/renderer.ts:1-415`
- Create: `tests/hex-renderer.test.ts`
- Modify: `tests/graph.test.ts`, `tests/graph-renderer.test.ts`, `tests/graph-ghost-links.test.ts`

**Interfaces:**
- Consumes: `HexTopologyLayout` (`./topology-layout`), `HEX_GRID_TOKENS`, `SURFACE_TOKENS`, `EDGE_STYLES`, `LINK_FAMILIES`, `HexTheme`, `RT_RELS`, `resolveLinkFamily` (`./tokens`), `STATION_ICONS` (`./icons`), `fmt`, `hexToPx`, `pointyHexVertices` (`./lattice`), `getCurrentTheme` (or `document.documentElement.getAttribute('data-theme')`).
- Produces in `src/ui/graph/hex-lace/renderer.ts`:
  - `HexRenderCallbacks`: `{ onNodeClick?: (nodeId: string) => void; onNodeHover?: (node: HexStationNode | null, event?: MouseEvent) => void; onEdgeHover?: (edge: HexTransitEdge | null, event?: MouseEvent) => void }`
  - `HexRenderOptions`: `{ theme?: HexTheme; selectedNodeId?: string | null; activeFamilyFilter?: string | null }`
  - `renderHexLaceGraph(container: HTMLElement, layout: HexTopologyLayout, callbacks?: HexRenderCallbacks, options?: HexRenderOptions): SVGSVGElement`
- Produces in `src/ui/graph/renderer.ts`:
  - `RT_RELS`, `isRtRelation`, `buildGraphModel`, `renderSvgGraph` (updated to return hex-lace `GraphModel` / `SVGSVGElement` seamlessly).

- [ ] **Step 1: Write failing test `tests/hex-renderer.test.ts` and update graph tests**

Create `tests/hex-renderer.test.ts`:
```ts
// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { buildHexTopologyLayout } from '../src/ui/graph/hex-lace/topology-layout';
import { renderHexLaceGraph } from '../src/ui/graph/hex-lace/renderer';
import { evaluateHealthAndGaps } from '../src/core/triage/diagnostics';

describe('60-deg Hex-Lace 5-Layer SVG Renderer', () => {
  it('renders all 5 deterministic SVG layers with hub, honeycomb zone, tullegrond mask, chevrons, and haloed labels', () => {
    const container = document.createElement('div');
    const links = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' as const }
    ];
    const report = evaluateHealthAndGaps('https://example.org/ds', links);
    const layout = buildHexTopologyLayout('https://example.org/ds', links, {
      showMissingLinks: true,
      report,
      activePatternId: 'PT-01'
    });

    const onNodeClick = vi.fn();
    const svg = renderHexLaceGraph(container, layout, { onNodeClick }, { theme: 'light', selectedNodeId: 'https://w3id.org/ro/crate/1.1' });

    expect(svg.querySelector('.hex-layer-zones polygon.zone-box')).not.toBeNull();
    expect(svg.querySelector('defs mask#hex-mesh-mask')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-mesh path.mesh-line')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges path.transit-thread')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges .transit-chevron')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges circle.dock-bead')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-nodes .hub-ring')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-nodes .node-selected-halo')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels .rel-label-halo')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels .uri-label-halo')).not.toBeNull();

    const profileNode = svg.querySelector('[data-node-id="https://w3id.org/ro/crate/1.1"]') as SVGElement;
    profileNode.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onNodeClick).toHaveBeenCalledWith('https://w3id.org/ro/crate/1.1');
  });

  it('switches static surface polarity tokens between light and dark themes', () => {
    const container = document.createElement('div');
    const layout = buildHexTopologyLayout('https://example.org/ds', [], { showMissingLinks: false });

    const lightSvg = renderHexLaceGraph(container, layout, {}, { theme: 'light' });
    expect(lightSvg.querySelector('style')?.textContent).toContain('#ffffff');

    const darkSvg = renderHexLaceGraph(container, layout, {}, { theme: 'dark' });
    expect(darkSvg.querySelector('style')?.textContent).toContain('#0b1c30');
  });
});
```

Update `tests/graph-renderer.test.ts`:
```ts
// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { buildGraphModel, renderSvgGraph } from '../src/ui/graph/renderer';

describe('Graph Visualizer SVG Enhancements', () => {
  it('should render 60-deg tullegrond mesh mask, honeycomb zones, and transit chevrons', () => {
    const container = document.createElement('div');
    const model = buildGraphModel('https://example.org/res', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' }
    ]);
    const svg = renderSvgGraph(container, model);

    expect(svg.querySelector('defs mask#hex-mesh-mask')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-zones polygon.zone-box')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges path.transit-thread')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels .rel-label')).not.toBeNull();
  });
});
```

Update `tests/graph.test.ts` line 15 expectation:
- Replace `expect(graph.edges[0].color).toBe('var(--clinical-emerald)');` with `expect(graph.edges[0].familyKey).toBe('conformity');`.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/hex-renderer.test.ts tests/graph-renderer.test.ts tests/graph.test.ts tests/graph-ghost-links.test.ts`
Expected: FAIL (`hex-lace/renderer` missing, old circle renderer fails new selectors).

- [ ] **Step 3: Create `src/ui/graph/hex-lace/renderer.ts` and update `src/ui/graph/renderer.ts`**

Write `src/ui/graph/hex-lace/renderer.ts`:
```ts
import { HEX_GRID_TOKENS, SURFACE_TOKENS, EDGE_STYLES, LINK_FAMILIES, HexTheme } from './tokens';
import { STATION_ICONS } from './icons';
import { Point, fmt, hexToPx, pointyHexVertices } from './lattice';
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
  activeFamilyFilter?: string | null;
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
    `.zone-box { fill: ${surf.zone_fill}; fill-opacity: ${surf.zone_opacities[0]}; stroke: ${surf.zone_fill}; stroke-opacity: ${surf.zone_border_opacity}; stroke-dasharray: 5 4; stroke-width: 1.15; stroke-linejoin: round; }`,
    `.zone-tag-halo { font-family: ${sans}; font-size: 9.5px; font-weight: 700; letter-spacing: 0.08em; fill: none; stroke: ${surf.halo}; stroke-width: 3.5px; stroke-opacity: 0.75; stroke-linejoin: round; stroke-linecap: round; }`,
    `.zone-tag { font-family: ${sans}; font-size: 9.5px; font-weight: 700; letter-spacing: 0.08em; fill: ${surf.muted}; }`,
    `.node-hex { fill: ${surf.node_fill}; stroke: ${surf.node_rim}; stroke-width: 2.1; stroke-linejoin: round; }`,
    `.node-hex-missing { fill: ${surf.node_fill}; fill-opacity: 0.72; stroke-width: 2.1; stroke-dasharray: 4 3; stroke-linejoin: round; }`,
    `.node-hex-deprecated { fill: ${surf.node_fill}; stroke: ${deprecatedCol}; stroke-width: 2.1; stroke-dasharray: 4 3; stroke-linejoin: round; }`,
    `.hub-ring { fill: none; stroke: ${surf.node_rim}; stroke-width: 1.1; stroke-opacity: 0.65; stroke-linejoin: round; }`,
    `.hub-pin { fill: ${surf.node_rim}; fill-opacity: 0.75; }`,
    `.icon-stroke { fill: none; stroke: ${surf.node_rim}; stroke-linecap: round; stroke-linejoin: round; }`,
    `.icon-fill { fill: ${surf.node_rim}; }`,
    `.uri-label-halo { font-family: ${mono}; font-size: 11px; font-weight: 600; fill: none; stroke: ${surf.halo}; stroke-width: 4.8px; stroke-linejoin: round; stroke-linecap: round; }`,
    `.uri-label { font-family: ${mono}; font-size: 11px; font-weight: 600; fill: ${surf.ink}; }`,
    `.rel-label-halo { font-family: ${mono}; font-size: 10px; font-weight: 700; fill: none; stroke: ${surf.halo}; stroke-width: 4.3px; stroke-linejoin: round; stroke-linecap: round; }`,
    `.rel-label { font-family: ${mono}; font-size: 10px; font-weight: 700; }`,
    `.node-badge-bg { fill: ${surf.ink}; }`,
    `.node-badge-text { font-family: ${mono}; font-size: 9px; font-weight: 700; fill: ${surf.node_fill}; text-anchor: middle; }`
  ].join('\n');
}

function appendTullegrondMesh(meshLayer: SVGElement, bounds: HexTopologyLayout['bounds']): void {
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
  const filterFam = options.activeFamilyFilter || null;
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

  // Viewport group (targeted by pan/zoom transforms)
  const viewport = el('g', { class: 'hex-viewport', id: 'hex-viewport' });

  // Background fill
  viewport.appendChild(el('rect', { class: 'canvas-bg', x: minX - 400, y: minY - 400, width: width + 800, height: height + 800 }));

  // L0 — Monochrome Honeycomb Zones
  const zoneLayer = el('g', { class: 'hex-layer-zones' });
  for (const z of layout.zones) {
    const dimmed = filterFam && filterFam !== z.familyKey;
    const zg = el('g', { 'data-zone-family': z.familyKey, opacity: dimmed ? '0.22' : '1' });
    const ptsStr = z.points.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
    zg.appendChild(el('polygon', { class: 'zone-box', points: ptsStr }));

    const transform = `translate(${fmt(z.labelPos[0])}, ${fmt(z.labelPos[1])}) rotate(${fmt(z.labelAngle)})`;
    const haloT = el('text', { class: 'zone-tag-halo', 'text-anchor': z.labelAnchor, transform });
    haloT.textContent = z.label;
    const fgT = el('text', { class: 'zone-tag', 'text-anchor': z.labelAnchor, transform });
    fgT.textContent = z.label;
    zg.appendChild(haloT);
    zg.appendChild(fgT);
    zoneLayer.appendChild(zg);
  }
  viewport.appendChild(zoneLayer);

  // L1 — Ghosted Tullegrond Backdrop
  const meshLayer = el('g', { class: 'hex-layer-mesh', mask: 'url(#hex-mesh-mask)', 'pointer-events': 'none' });
  appendTullegrondMesh(meshLayer, layout.bounds);
  viewport.appendChild(meshLayer);

  // L2 — Transit Threads, Chevrons & Docking Beads
  const edgeLayer = el('g', { class: 'hex-layer-edges' });
  for (const edge of layout.edges) {
    const fam = LINK_FAMILIES[edge.familyKey];
    const color = fam[theme];
    const st = EDGE_STYLES[edge.style];
    const dimmed = filterFam && filterFam !== edge.familyKey;

    const eg = el('g', {
      class: 'transit-edge-group',
      'data-edge-id': edge.id,
      'data-rel': edge.rel,
      opacity: dimmed ? '0.18' : '1'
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
        r: '2.7',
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

  // L3 — Hexagonal Stations & Glyphs
  const nodeLayer = el('g', { class: 'hex-layer-nodes' });
  for (const node of layout.nodes) {
    const isSelected = !!options.selectedNodeId && (options.selectedNodeId === node.id || (!!node.rel && options.selectedNodeId === `ghost-${node.rel}`));
    const dimmed = filterFam && !node.isSeed && node.familyKey !== filterFam;
    const r = node.style === 'hub' ? HEX_GRID_TOKENS.hub_r : HEX_GRID_TOKENS.node_r;
    const pts = pointyHexVertices(0, 0, r).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');

    const ng = el('g', {
      class: `graph-node ${isSelected ? 'selected' : ''}`,
      'data-node-id': node.id,
      transform: `translate(${fmt(node.x)}, ${fmt(node.y)})`,
      opacity: dimmed ? '0.24' : '1'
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
          stroke: node.isGhost ? LINK_FAMILIES.structure[theme] : LINK_FAMILIES.conformity[theme],
          'stroke-width': '2.4',
          'stroke-dasharray': '4 2'
        })
      );
    }

    if (node.style === 'hub') {
      const outerVerts = pointyHexVertices(0, 0, HEX_GRID_TOKENS.hub_outer_r);
      ng.appendChild(el('polygon', { class: 'hub-ring', points: outerVerts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ') }));
      outerVerts.forEach(([px, py]) => {
        ng.appendChild(el('circle', { class: 'hub-pin', cx: fmt(px), cy: fmt(py), r: '1.6' }));
      });
    }

    const hexAttrs: Record<string, string> = { points: pts };
    if (node.style === 'missing') {
      const famColor = node.familyKey !== 'hub' ? LINK_FAMILIES[node.familyKey][theme] : surf.node_rim;
      hexAttrs.class = 'node-hex-missing';
      hexAttrs.stroke = famColor;
    } else if (node.style === 'deprecated') {
      hexAttrs.class = 'node-hex-deprecated';
    } else {
      hexAttrs.class = 'node-hex';
    }
    ng.appendChild(el('polygon', hexAttrs));

    const iconGroup = el('g', { opacity: node.style === 'missing' ? '0.55' : node.style === 'deprecated' ? '0.46' : '1' });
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

  // L4 — Haloed Labels
  const labelLayer = el('g', { class: 'hex-layer-labels', 'pointer-events': 'none' });
  for (const edge of layout.edges) {
    const fam = LINK_FAMILIES[edge.familyKey];
    const color = fam[theme];
    const st = EDGE_STYLES[edge.style];
    const dimmed = filterFam && filterFam !== edge.familyKey;
    const transform = `translate(${fmt(edge.labelPos[0])}, ${fmt(edge.labelPos[1])}) rotate(${fmt(edge.labelAngle)})`;

    const lg = el('g', { opacity: dimmed ? '0.2' : fmt(st.label_opacity) });
    const hTxt = el('text', { class: 'rel-label-halo', 'text-anchor': 'middle', transform });
    hTxt.textContent = edge.labelText;
    const fTxt = el('text', { class: 'rel-label', 'text-anchor': 'middle', fill: color, transform });
    fTxt.textContent = edge.labelText;
    lg.appendChild(hTxt);
    lg.appendChild(fTxt);
    labelLayer.appendChild(lg);
  }

  for (const node of layout.nodes) {
    const dimmed = filterFam && !node.isSeed && node.familyKey !== filterFam;
    const lx = node.x + node.labelOffset[0];
    const ly = node.y + node.labelOffset[1];
    const display = node.label.length > 26 ? node.label.slice(0, 24) + '…' : node.label;

    const lg = el('g', { opacity: dimmed ? '0.24' : '1' });
    const hTxt = el('text', { class: 'uri-label-halo', x: fmt(lx), y: fmt(ly), 'text-anchor': node.labelAnchor });
    hTxt.textContent = display;
    const fTxt = el('text', { class: 'uri-label', x: fmt(lx), y: fmt(ly), 'text-anchor': node.labelAnchor });
    fTxt.textContent = display;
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

Replace `src/ui/graph/renderer.ts` with the hex-lace compatibility facade:
```ts
import { DiscoveredLink } from '../../core/wrx/types';
import { DiagnosticReport } from '../../core/triage/diagnostics';
import { RT_RELS, resolveLinkFamily, LinkFamilyKey } from './hex-lace/tokens';
import { buildHexTopologyLayout, HexTopologyLayout } from './hex-lace/topology-layout';
import { renderHexLaceGraph } from './hex-lace/renderer';

export { RT_RELS };

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  x: number;
  y: number;
  isGhost?: boolean;
  rel?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  rel: string;
  familyKey: LinkFamilyKey;
  dashed: boolean;
}

export interface GraphModel {
  nodes: GraphNode[];
  edges: GraphEdge[];
  hexLayout: HexTopologyLayout;
}

export interface GraphBuildOptions {
  showMissingLinks?: boolean;
  showNonRtLinks?: boolean;
  report?: DiagnosticReport;
  activePatternId?: string;
}

export function isRtRelation(rel: string): boolean {
  if (!rel) return false;
  return resolveLinkFamily(rel).isRt;
}

export function buildGraphModel(
  seedUri: string,
  links: DiscoveredLink[],
  options?: GraphBuildOptions
): GraphModel {
  const hexLayout = buildHexTopologyLayout(seedUri, links, {
    showMissingLinks: options?.showMissingLinks,
    showNonRtLinks: options?.showNonRtLinks,
    report: options?.report,
    activePatternId: options?.activePatternId
  });

  return {
    nodes: hexLayout.nodes.map(n => ({
      id: n.id,
      label: n.label,
      type: n.isGhost ? 'ghost' : n.stationType,
      x: n.x,
      y: n.y,
      isGhost: n.isGhost,
      rel: n.rel
    })),
    edges: hexLayout.edges.map(e => ({
      source: e.source,
      target: e.target,
      rel: e.rel,
      familyKey: e.familyKey,
      dashed: e.dashed
    })),
    hexLayout
  };
}

export function renderSvgGraph(
  container: HTMLElement,
  model: GraphModel,
  onNodeClick?: (id: string) => void,
  selectedNodeId?: string | null
): SVGSVGElement {
  return renderHexLaceGraph(
    container,
    model.hexLayout,
    { onNodeClick },
    { selectedNodeId }
  );
}
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/hex-renderer.test.ts tests/graph.test.ts tests/graph-renderer.test.ts tests/graph-ghost-links.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/graph/hex-lace/renderer.ts src/ui/graph/renderer.ts tests/hex-renderer.test.ts tests/graph.test.ts tests/graph-renderer.test.ts
git commit -m "feat(hex-lace): implement 5-layer SVG renderer and update graph facade"
```

---

### Task 7: Interactive Graph Panel (Pan/Zoom, Family Legend, Non-RT Toggle, Tooltip & Theme Sync)

**Files:**
- Modify: `src/ui/icons.ts:90-95`
- Modify: `src/ui/components/graph-panel.ts:1-75`
- Modify: `src/style.css:1380-1415`
- Modify: `tests/graph.test.ts`

**Interfaces:**
- Produces in `src/ui/icons.ts`: `iconBookOpen`, `iconZoomIn`, `iconZoomOut`, `iconMaximize`, `iconExternalLink`
- Consumes in `src/ui/components/graph-panel.ts`: `buildHexTopologyLayout`, `renderHexLaceGraph`, `LINK_FAMILIES`, `SURFACE_TOKENS`, `subscribeTheme`

- [ ] **Step 1: Write failing tests in `tests/graph.test.ts`**

Append to `tests/graph.test.ts`:
```ts
  it('toggles Non-RT links, renders active family legend pills, and supports zoom controls', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'profile', 'https://w3id.org/ro/crate/1.1', 'HUMAN');
    store.answerQuestionWithProvenance('q2', 'stylesheet', 'https://example.org/app.css', 'AUTO_LINK_HEADER');

    const panel = createGraphPanel(store);
    const nonRtBtn = panel.querySelector('#btn-toggle-non-rt') as HTMLButtonElement;
    expect(nonRtBtn).not.toBeNull();
    expect(nonRtBtn.textContent).toContain('1');

    nonRtBtn.click();
    expect(store.getState().ui.showNonRtLinks).toBe(true);
    expect(panel.querySelector('[data-legend-family="other"]')).not.toBeNull();

    // Family legend filtering
    const confPill = panel.querySelector('[data-legend-family="conformity"]') as HTMLButtonElement;
    expect(confPill).not.toBeNull();
    confPill.click();
    expect(confPill.classList.contains('active')).toBe(true);

    // Zoom buttons
    expect(panel.querySelector('#btn-zoom-in')).not.toBeNull();
    expect(panel.querySelector('#btn-zoom-out')).not.toBeNull();
    expect(panel.querySelector('#btn-zoom-fit')).not.toBeNull();
  });
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/graph.test.ts`
Expected: FAIL (`#btn-toggle-non-rt`, `[data-legend-family="conformity"]`, zoom buttons missing).

- [ ] **Step 3: Add icons to `src/ui/icons.ts`, styles to `src/style.css`, and revamp `src/ui/components/graph-panel.ts`**

Append to `src/ui/icons.ts`:
```ts
export function iconBookOpen(cls?: string, size?: number): string {
  return svgWrap('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>', cls, size);
}

export function iconZoomIn(cls?: string, size?: number): string {
  return svgWrap('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>', cls, size);
}

export function iconZoomOut(cls?: string, size?: number): string {
  return svgWrap('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>', cls, size);
}

export function iconMaximize(cls?: string, size?: number): string {
  return svgWrap('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>', cls, size);
}

export function iconExternalLink(cls?: string, size?: number): string {
  return svgWrap('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>', cls, size);
}
```

Update `src/ui/components/graph-panel.ts`:
```ts
import { AppStore } from '../../core/state/store';
import { evaluateHealthAndGaps } from '../../core/triage/diagnostics';
import { generateTriageQuestions } from '../../core/triage/questions';
import { subscribeTheme } from '../../core/theme/theme';
import { buildHexTopologyLayout } from '../graph/hex-lace/topology-layout';
import { renderHexLaceGraph } from '../graph/hex-lace/renderer';
import { LINK_FAMILIES, HexTheme } from '../graph/hex-lace/tokens';
import { iconNetwork, iconZoomIn, iconZoomOut, iconMaximize } from '../icons';
import { showToast } from './toast';

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function createGraphPanel(store: AppStore): HTMLElement {
  const panel = document.createElement('div');
  panel.className = 'graph-panel';

  let activeFamilyFilter: string | null = null;
  let lastSeedUri = '';
  let zoomScale = 1;
  let panX = 0;
  let panY = 0;

  function applyViewportTransform(svg: SVGSVGElement) {
    const vp = svg.querySelector('#hex-viewport') as SVGGElement | null;
    if (vp) {
      vp.setAttribute('transform', `translate(${panX.toFixed(1)}, ${panY.toFixed(1)}) scale(${zoomScale.toFixed(3)})`);
    }
  }

  function render() {
    const state = store.getState();
    const showMissingLinks = state.ui.showMissingLinks !== false;
    const showNonRtLinks = !!state.ui.showNonRtLinks;
    const report = evaluateHealthAndGaps(state.seedUri, state.links, state.smartInference);
    const theme: HexTheme =
      typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light'
        ? 'light'
        : 'dark';

    if (state.seedUri !== lastSeedUri) {
      lastSeedUri = state.seedUri;
      zoomScale = 1;
      panX = 0;
      panY = 0;
      activeFamilyFilter = null;
    }

    const layout = buildHexTopologyLayout(state.seedUri, state.links, {
      showMissingLinks,
      showNonRtLinks,
      report,
      activePatternId: state.activePatternId,
      activeFamilyFilter,
      provenanceHistory: state.provenanceHistory
    });

    if (activeFamilyFilter && !layout.activeFamilies.some(f => f.familyKey === activeFamilyFilter)) {
      activeFamilyFilter = null;
    }

    const totalDeclared = layout.activeFamilies.reduce((sum, f) => sum + f.count, 0);

    panel.innerHTML = `
      <div class="graph-toolbar">
        <div style="display: flex; align-items: center; gap: 0.6rem; min-width: 0;">
          <span class="graph-title">RT Hex-Lace Topology</span>
          <span class="graph-stats-pill">${totalDeclared} links · ${layout.activeFamilies.length} families</span>
        </div>
        <div class="graph-actions">
          <div class="zoom-controls" role="group" aria-label="Zoom Topology">
            <button id="btn-zoom-out" class="btn btn-icon" title="Zoom Out" aria-label="Zoom out">${iconZoomOut('', 14)}</button>
            <button id="btn-zoom-fit" class="btn btn-secondary" style="font-size: 0.7rem; padding: 0.25rem 0.45rem;" title="Reset View">${iconMaximize('', 12)} Fit</button>
            <button id="btn-zoom-in" class="btn btn-icon" title="Zoom In" aria-label="Zoom in">${iconZoomIn('', 14)}</button>
          </div>
          <button id="btn-toggle-non-rt" class="btn btn-secondary ${showNonRtLinks ? 'active' : ''}" style="font-size: 0.75rem; padding: 0.3rem 0.6rem;" title="Include non-RT web links (stylesheets, icons, etc.)">
            <span>Non-RT (${layout.nonRtCount})</span>
          </button>
          <button id="btn-toggle-ghost-links" class="btn btn-secondary ${showMissingLinks ? 'active' : ''}" style="font-size: 0.75rem; padding: 0.3rem 0.65rem;" title="Project missing pattern links as ghost stations">
            ${iconNetwork('', 14)}
            <span>${showMissingLinks ? 'Hide Missing' : 'Show Missing'}</span>
          </button>
        </div>
      </div>
      <div class="graph-canvas-container" id="graph-container"></div>
      <div class="graph-legend-bar" id="graph-legend-bar">
        ${layout.activeFamilies.length > 0 ? layout.activeFamilies.map(fam => {
          const color = LINK_FAMILIES[fam.familyKey][theme];
          const isActive = activeFamilyFilter === fam.familyKey;
          return `
            <button class="legend-family-pill ${isActive ? 'active' : ''}" data-legend-family="${fam.familyKey}" title="Click to isolate ${escapeHtml(fam.label)}">
              <span class="legend-swatch" style="background: ${color};"></span>
              <span class="legend-name">${escapeHtml(fam.label)}</span>
              <span class="legend-count tabular-numbers">${fam.count}${fam.missingCount > 0 ? `+${fam.missingCount}?` : ''}</span>
            </button>
          `;
        }).join('') : `<span class="legend-empty-hint">Enter a seed URI or prescribe relations to populate semantic family zones.</span>`}
      </div>
    `;

    const container = panel.querySelector('#graph-container') as HTMLElement;
    if (!container) return;

    const tooltip = document.createElement('div');
    tooltip.className = 'graph-tooltip';
    tooltip.style.display = 'none';

    const svg = renderHexLaceGraph(
      container,
      layout,
      {
        onNodeClick: (nodeId) => {
          store.setSelectedNode(nodeId);
          if (nodeId.startsWith('ghost-')) {
            const rel = nodeId.replace('ghost-', '');
            const activeFilter = state.activePatternId && state.activePatternId !== 'ALL' ? state.activePatternId : undefined;
            const questions = generateTriageQuestions(report, activeFilter);
            const qIdx = questions.findIndex(q => q.rel.toLowerCase() === rel.toLowerCase());
            if (qIdx >= 0) {
              store.setQuestionIndex(qIdx);
              showToast('Prescription Focused', `Navigated to question for rel="${rel}"`, 'info');
            } else {
              showToast('Missing Relation', `Prescription card opened for rel="${rel}"`, 'info');
            }
          } else if (nodeId === state.seedUri) {
            showToast('Seed Inspected', 'Inspecting root target seed resource.', 'info');
          } else {
            const link = state.links.find(l => l.target === nodeId);
            showToast('Node Inspected', `Inspecting rel="${link?.rel || 'node'}" in left panel.`, 'info');
          }
        },
        onNodeHover: (node, evt) => {
          if (!node) {
            tooltip.style.display = 'none';
            return;
          }
          tooltip.innerHTML = `
            <div class="tooltip-rel">${node.isSeed ? 'SEED HUB' : escapeHtml(node.rel || node.stationType)}</div>
            <div class="tooltip-uri">${escapeHtml(node.fullUri)}</div>
            ${node.provenance ? `<div class="tooltip-meta">Provenance: ${escapeHtml(node.provenance)}</div>` : ''}
          `;
          tooltip.style.display = 'block';
          if (evt) {
            const rect = container.getBoundingClientRect();
            tooltip.style.left = `${Math.max(8, evt.clientX - rect.left + 12)}px`;
            tooltip.style.top = `${Math.max(8, evt.clientY - rect.top + 12)}px`;
          }
        },
        onEdgeHover: (edge, evt) => {
          if (!edge) {
            tooltip.style.display = 'none';
            return;
          }
          tooltip.innerHTML = `
            <div class="tooltip-rel">rel="${escapeHtml(edge.rel)}"</div>
            <div class="tooltip-uri">${escapeHtml(edge.target)}</div>
            ${edge.linkType ? `<div class="tooltip-meta">type: ${escapeHtml(edge.linkType)}</div>` : ''}
          `;
          tooltip.style.display = 'block';
          if (evt) {
            const rect = container.getBoundingClientRect();
            tooltip.style.left = `${Math.max(8, evt.clientX - rect.left + 12)}px`;
            tooltip.style.top = `${Math.max(8, evt.clientY - rect.top + 12)}px`;
          }
        }
      },
      {
        theme,
        selectedNodeId: state.ui.selectedNodeId,
        activeFamilyFilter
      }
    );

    container.appendChild(tooltip);
    applyViewportTransform(svg);

    // Pan & Zoom handlers
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let originPanX = 0;
    let originPanY = 0;

    svg.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.graph-node')) return;
      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      originPanX = panX;
      originPanY = panY;
      svg.style.cursor = 'grabbing';
    });

    svg.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      panX = originPanX + (e.clientX - dragStartX);
      panY = originPanY + (e.clientY - dragStartY);
      applyViewportTransform(svg);
    });

    const endDrag = () => {
      dragging = false;
      svg.style.cursor = 'grab';
    };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointerleave', endDrag);

    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        zoomScale = Math.min(3.0, Math.max(0.4, zoomScale * factor));
        applyViewportTransform(svg);
      },
      { passive: false }
    );

    panel.querySelector('#btn-zoom-in')?.addEventListener('click', () => {
      zoomScale = Math.min(3.0, zoomScale * 1.2);
      applyViewportTransform(svg);
    });
    panel.querySelector('#btn-zoom-out')?.addEventListener('click', () => {
      zoomScale = Math.max(0.4, zoomScale / 1.2);
      applyViewportTransform(svg);
    });
    panel.querySelector('#btn-zoom-fit')?.addEventListener('click', () => {
      zoomScale = 1;
      panX = 0;
      panY = 0;
      applyViewportTransform(svg);
    });

    panel.querySelector('#btn-toggle-non-rt')?.addEventListener('click', () => {
      store.setShowNonRtLinks(!showNonRtLinks);
    });

    panel.querySelector('#btn-toggle-ghost-links')?.addEventListener('click', () => {
      const next = !showMissingLinks;
      store.setShowMissingLinks(next);
      showToast(
        'Topology Projections',
        next ? 'Projecting missing pattern relations as ghost nodes.' : 'Showing discovered relations only.',
        'info'
      );
    });

    panel.querySelectorAll('.legend-family-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const fam = pill.getAttribute('data-legend-family');
        activeFamilyFilter = activeFamilyFilter === fam ? null : fam;
        render();
      });
    });
  }

  subscribeTheme(render);
  store.subscribe(render);
  render();
  return panel;
}
```

Add styles to `src/style.css` around line 1411 (under Interactive Graph Visualizer Canvas):
```css
.graph-actions {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.graph-stats-pill {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  padding: 0.15rem 0.45rem;
  border-radius: var(--radius-xs);
  background: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  white-space: nowrap;
}

.zoom-controls {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
}

.graph-canvas-container {
  position: relative;
}

.graph-legend-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
  padding: 0.5rem 0.875rem;
  background: var(--surface-panel);
  border-top: 1px solid var(--border-subtle);
  min-height: 40px;
}

.legend-family-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.22rem 0.5rem;
  border-radius: var(--radius-xs);
  background: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.legend-family-pill:hover,
.legend-family-pill.active {
  border-color: var(--clinical-cobalt);
  background: var(--clinical-cobalt-bg);
}

.legend-swatch {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-count {
  font-family: var(--font-mono);
  color: var(--text-secondary);
  font-size: 0.6875rem;
}

.legend-empty-hint {
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.graph-tooltip {
  position: absolute;
  z-index: 20;
  max-width: 300px;
  padding: 0.5rem 0.65rem;
  background: var(--surface-panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-md);
  pointer-events: none;
  font-size: 0.75rem;
}

.tooltip-rel {
  font-family: var(--font-mono);
  font-weight: 700;
  color: var(--clinical-cobalt);
  margin-bottom: 0.15rem;
}

.tooltip-uri {
  font-family: var(--font-mono);
  color: var(--text-primary);
  word-break: break-all;
  font-size: 0.7rem;
}

.tooltip-meta {
  margin-top: 0.2rem;
  color: var(--text-secondary);
  font-size: 0.6875rem;
}
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/graph.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/icons.ts src/ui/components/graph-panel.ts src/style.css tests/graph.test.ts
git commit -m "feat(graph-panel): add pan/zoom, family legend filtering, Non-RT toggle, and theme sync"
```

---

### Task 8: Searchable Pattern Reference Modal & Inline Pattern Guide (`pattern-docs.ts`)

**Files:**
- Create: `src/ui/components/pattern-docs.ts`
- Modify: `src/style.css`
- Create: `tests/pattern-docs.test.ts`

**Interfaces:**
- Consumes: `RT_ALL_PATTERNS`, `RT_CHANNELS`, `RTPatternDef`, `getPatternById`, `searchPatterns` from `../../core/rt/patterns`, icons from `../icons`, `showToast` from `./toast`.
- Produces in `src/ui/components/pattern-docs.ts`:
  - `renderInlinePatternGuide(container: HTMLElement, options: { onOpenModal: (patternId?: string) => void }): void`
  - `createPatternDocsModal(onClose: () => void, initialPatternId?: string): HTMLElement`

- [ ] **Step 1: Write failing test `tests/pattern-docs.test.ts`**

```ts
// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { renderInlinePatternGuide, createPatternDocsModal } from '../src/ui/components/pattern-docs';

describe('Searchable Pattern Documentation UI', () => {
  it('renders inline pattern guide with all 10 RT patterns and filters live by search query', () => {
    const container = document.createElement('div');
    const onOpenModal = vi.fn();
    renderInlinePatternGuide(container, { onOpenModal });

    expect(container.querySelectorAll('.pattern-guide-card').length).toBe(10);
    expect(container.textContent).toContain('RT-P10');
    expect(container.textContent).toContain('Reference Only');

    const input = container.querySelector('#pattern-guide-search') as HTMLInputElement;
    input.value = 'sitemap';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    const filteredCards = container.querySelectorAll('.pattern-guide-card');
    expect(filteredCards.length).toBeGreaterThanOrEqual(1);
    expect(filteredCards.length).toBeLessThan(10);
    expect(container.textContent).toContain('RT-P06');

    const detailBtn = container.querySelector('.btn-open-pattern-detail') as HTMLButtonElement;
    detailBtn.click();
    expect(onOpenModal).toHaveBeenCalled();
  });

  it('renders Pattern Docs modal with goal, motivation, snippet, related pattern jump, and radical-transparency.net links', () => {
    const onClose = vi.fn();
    const modal = createPatternDocsModal(onClose, 'PT-04');

    expect(modal.getAttribute('role')).toBe('dialog');
    expect(modal.textContent).toContain('RT-P04');
    expect(modal.textContent).toContain('No Landing (Intermediate) Page Solution');
    const portalLink = modal.querySelector('a.btn-portal-doc') as HTMLAnchorElement;
    expect(portalLink.getAttribute('href')).toBe('https://radical-transparency.net/#/patterns/rt-p04');

    // Jump to RT-P10 via sidebar
    const p10Item = modal.querySelector('.pattern-docs-nav-item[data-pattern-code="RT-P10"]') as HTMLButtonElement;
    p10Item.click();
    expect(modal.textContent).toContain('Detached Local Storage');
    expect(modal.querySelector('.pattern-caution-banner')).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/pattern-docs.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Create `src/ui/components/pattern-docs.ts` and add styles in `src/style.css`**

Write `src/ui/components/pattern-docs.ts`:
```ts
import {
  RT_ALL_PATTERNS,
  RT_CHANNELS,
  RTPatternDef,
  getPatternById,
  searchPatterns
} from '../../core/rt/patterns';
import { iconBookOpen, iconClose, iconCopy, iconExternalLink, iconSearch } from '../icons';
import { showToast } from './toast';

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const QUICK_FILTER_CHIPS = [
  'All',
  'profile',
  'describedby',
  'cite-as',
  'alternate',
  'service-desc',
  'sitemap',
  'linkset',
  'latest-version',
  'sidecar'
];

export function renderInlinePatternGuide(
  container: HTMLElement,
  options: { onOpenModal: (patternId?: string) => void }
): void {
  let query = '';

  function update() {
    const matches = searchPatterns(query, RT_ALL_PATTERNS);
    container.innerHTML = `
      <div class="inline-pattern-guide">
        <div class="pattern-guide-header">
          <div>
            <span class="hud-label" style="margin-bottom: 0.15rem;">RADICAL TRANSPARENCY PATTERN GUIDE (RT-P01 – RT-P10)</span>
            <p class="pattern-guide-subtitle">Search patterns by relation, RFC, or use case before inspecting a URI.</p>
          </div>
          <a href="${RT_CHANNELS.patterns}" target="_blank" rel="noopener noreferrer" class="hud-standard-link">
            <span>All Patterns on radical-transparency.net</span>
            ${iconExternalLink('', 12)}
          </a>
        </div>

        <div class="pattern-guide-search-row">
          <div class="terminal-input-group" style="flex: 1;">
            <span class="protocol-badge">${iconSearch('', 14)}</span>
            <input
              type="text"
              id="pattern-guide-search"
              class="form-control-bare"
              placeholder="Search patterns by keyword, relation (cite-as, alternate, linkset), or RFC..."
              value="${escapeHtml(query)}"
              aria-label="Search Radical Transparency patterns"
            />
          </div>
        </div>

        <div class="pattern-filter-chips">
          ${QUICK_FILTER_CHIPS.map(chip => {
            const isAll = chip === 'All';
            const active = (isAll && query.trim() === '') || (!isAll && query.trim().toLowerCase() === chip);
            return `<button class="pattern-filter-chip ${active ? 'active' : ''}" data-filter-chip="${isAll ? '' : chip}">${escapeHtml(chip)}</button>`;
          }).join('')}
        </div>

        ${matches.length > 0 ? `
          <div class="pattern-guide-grid">
            ${matches.map(p => `
              <article class="pattern-guide-card ${p.referenceOnly ? 'is-reference-only' : ''}" data-pattern-code="${p.rtCode}">
                <div class="pattern-guide-card-top">
                  <span class="pattern-code-pill">${p.rtCode}</span>
                  ${p.referenceOnly ? '<span class="pattern-ref-pill">Reference Only</span>' : ''}
                </div>
                <h4 class="pattern-guide-card-title">${escapeHtml(p.name)}</h4>
                <p class="pattern-guide-card-desc">${escapeHtml(p.summary)}</p>
                <div class="pattern-guide-rels">
                  ${p.requiredRelations.map(r => `<code class="rel-chip">${escapeHtml(r)}</code>`).join('')}
                </div>
                <div class="pattern-guide-card-actions">
                  <button class="btn btn-secondary btn-open-pattern-detail" data-pattern-id="${p.rtCode}" style="font-size: 0.72rem; padding: 0.25rem 0.55rem;">
                    ${iconBookOpen('', 13)}
                    <span>View Details</span>
                  </button>
                  <a href="${p.docUrl}" target="_blank" rel="noopener noreferrer" class="pattern-ext-link">
                    <span>radical-transparency.net</span>
                    ${iconExternalLink('', 12)}
                  </a>
                </div>
              </article>
            `).join('')}
          </div>
        ` : `
          <div class="pattern-guide-empty">
            <p>No patterns match "${escapeHtml(query)}".</p>
            <button id="btn-clear-pattern-search" class="btn btn-secondary">Clear Search</button>
          </div>
        `}

        <div class="rt-channels-bar">
          <span class="hud-sub-label" style="margin-bottom: 0;">RADICAL TRANSPARENCY CHANNELS:</span>
          <a href="${RT_CHANNELS.patterns}" target="_blank" rel="noopener noreferrer">Patterns</a>
          <a href="${RT_CHANNELS.semanticAssets}" target="_blank" rel="noopener noreferrer">Semantic Assets</a>
          <a href="${RT_CHANNELS.tools}" target="_blank" rel="noopener noreferrer">Tools</a>
          <a href="${RT_CHANNELS.community}" target="_blank" rel="noopener noreferrer">Community</a>
        </div>
      </div>
    `;

    const inputEl = container.querySelector('#pattern-guide-search') as HTMLInputElement | null;
    inputEl?.addEventListener('input', () => {
      const caret = inputEl.selectionStart ?? inputEl.value.length;
      query = inputEl.value;
      update();
      const nextInput = container.querySelector('#pattern-guide-search') as HTMLInputElement | null;
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(caret, caret);
      }
    });

    container.querySelectorAll('.pattern-filter-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        query = btn.getAttribute('data-filter-chip') || '';
        update();
      });
    });

    container.querySelector('#btn-clear-pattern-search')?.addEventListener('click', () => {
      query = '';
      update();
    });

    container.querySelectorAll('.btn-open-pattern-detail').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-pattern-id') || undefined;
        options.onOpenModal(pid);
      });
    });
  }

  update();
}

export function createPatternDocsModal(onClose: () => void, initialPatternId?: string): HTMLElement {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Radical Transparency Pattern Reference');

  let query = '';
  let selected: RTPatternDef = (initialPatternId ? getPatternById(initialPatternId) : undefined) || RT_ALL_PATTERNS[0];

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      cleanup();
      onClose();
    }
  };
  function cleanup() {
    window.removeEventListener('keydown', onKeyDown);
  }
  window.addEventListener('keydown', onKeyDown);

  function render() {
    const matches = searchPatterns(query, RT_ALL_PATTERNS);
    if (matches.length > 0 && !matches.some(m => m.rtCode === selected.rtCode)) {
      selected = matches[0];
    }

    backdrop.innerHTML = `
      <div class="modal-dialog pattern-docs-dialog" style="max-width: 960px;">
        <div class="modal-header">
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            ${iconBookOpen('', 18)}
            <h2 style="font-size: 1.05rem; font-weight: 700; margin: 0;">Radical Transparency Pattern Reference</h2>
          </div>
          <button id="btn-pattern-docs-close" class="btn btn-icon" aria-label="Close pattern reference">${iconClose('', 18)}</button>
        </div>

        <div class="pattern-docs-body">
          <aside class="pattern-docs-sidebar">
            <div class="terminal-input-group" style="margin-bottom: 0.65rem;">
              <span class="protocol-badge">${iconSearch('', 14)}</span>
              <input
                type="text"
                id="pattern-modal-search"
                class="form-control-bare"
                placeholder="Filter RT-P01–RT-P10..."
                value="${escapeHtml(query)}"
                aria-label="Filter pattern list"
              />
            </div>
            <div class="pattern-docs-nav">
              ${matches.length > 0 ? matches.map(p => `
                <button
                  class="pattern-docs-nav-item ${p.rtCode === selected.rtCode ? 'active' : ''}"
                  data-pattern-code="${p.rtCode}"
                >
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.35rem;">
                    <strong>${p.rtCode}</strong>
                    ${p.referenceOnly ? '<span class="pattern-ref-pill">Ref</span>' : ''}
                  </div>
                  <span class="nav-item-name">${escapeHtml(p.name)}</span>
                </button>
              `).join('') : `
                <div style="padding: 0.75rem; font-size: 0.8rem; color: var(--text-secondary);">
                  No matches. <button id="btn-modal-clear-search" class="btn btn-secondary" style="margin-top: 0.4rem;">Clear</button>
                </div>
              `}
            </div>
          </aside>

          <section class="pattern-docs-detail">
            <div class="pattern-detail-header">
              <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                <span class="pattern-code-pill">${selected.rtCode}</span>
                ${selected.referenceOnly ? '<span class="pattern-ref-pill">Reference Only</span>' : `<span class="hud-condition-badge status-healthy">GRMP ${selected.id}</span>`}
              </div>
              <h3 style="font-size: 1.15rem; font-weight: 700; margin: 0.4rem 0 0.25rem 0;">${escapeHtml(selected.name)}</h3>
              <p style="font-size: 0.875rem; color: var(--text-secondary); margin: 0;">${escapeHtml(selected.summary)}</p>
            </div>

            ${selected.cautionNote ? `
              <div class="pattern-caution-banner">${escapeHtml(selected.cautionNote)}</div>
            ` : ''}

            <div class="pattern-detail-section">
              <span class="hud-sub-label">GOAL</span>
              <p>${escapeHtml(selected.goal)}</p>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">MOTIVATION</span>
              <p>${escapeHtml(selected.motivation)}</p>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">WHEN TO USE</span>
              <ul class="pattern-when-list">
                ${selected.whenToUse.map(w => `<li>${escapeHtml(w)}</li>`).join('')}
              </ul>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">LINK RELATIONS</span>
              <div class="pattern-guide-rels">
                ${selected.requiredRelations.map(r => `<code class="rel-chip rel-req">${escapeHtml(r)} (REQ)</code>`).join('')}
                ${selected.recommendedRelations.map(r => `<code class="rel-chip">${escapeHtml(r)} (REC)</code>`).join('')}
              </div>
            </div>

            <div class="pattern-detail-section">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span class="hud-sub-label">${escapeHtml(selected.encodingTitle)}</span>
                <button id="btn-copy-pattern-snippet" class="btn btn-secondary" style="font-size: 0.72rem; padding: 0.2rem 0.5rem;">
                  ${iconCopy('', 12)}
                  <span>Copy Snippet</span>
                </button>
              </div>
              <pre class="code-preview"><code>${escapeHtml(selected.encodingSnippet)}</code></pre>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">RELATED PATTERNS</span>
              <div class="pattern-guide-rels">
                ${selected.relatedPatterns.map(code => `
                  <button class="btn btn-secondary btn-related-pattern" data-pattern-code="${code}" style="font-size: 0.72rem; padding: 0.2rem 0.5rem;">${code}</button>
                `).join('')}
              </div>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">STANDARDS &amp; AUTHORITATIVE CHANNELS</span>
              <div class="hud-standards-list" style="margin-bottom: 0.75rem;">
                ${selected.standards.map(s => `
                  <a href="${s.url}" target="_blank" rel="noopener noreferrer" class="hud-standard-link">
                    <span>${escapeHtml(s.label)}</span>
                    <span class="ext-icon">↗</span>
                  </a>
                `).join('')}
              </div>
              <div class="pattern-portal-links">
                <a href="${selected.docUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-portal-doc">
                  <span>Open ${selected.rtCode} on radical-transparency.net</span>
                  ${iconExternalLink('', 13)}
                </a>
                <a href="${selected.respecUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
                  <span>Formal ReSpec Section</span>
                  ${iconExternalLink('', 13)}
                </a>
                <a href="${selected.specSourceUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
                  <span>Spec Source</span>
                  ${iconExternalLink('', 13)}
                </a>
              </div>
            </div>
          </section>
        </div>

        <div class="modal-footer rt-channels-bar" style="padding: 0.75rem 1.25rem; border-top: 1px solid var(--border-subtle);">
          <span class="hud-sub-label" style="margin-bottom: 0;">RADICAL TRANSPARENCY NETWORK:</span>
          <a href="${RT_CHANNELS.home}" target="_blank" rel="noopener noreferrer">Home</a>
          <a href="${RT_CHANNELS.patterns}" target="_blank" rel="noopener noreferrer">Patterns</a>
          <a href="${RT_CHANNELS.semanticAssets}" target="_blank" rel="noopener noreferrer">Semantic Assets</a>
          <a href="${RT_CHANNELS.tools}" target="_blank" rel="noopener noreferrer">Tools</a>
          <a href="${RT_CHANNELS.community}" target="_blank" rel="noopener noreferrer">Community</a>
        </div>
      </div>
    `;

    backdrop.querySelector('#btn-pattern-docs-close')?.addEventListener('click', () => {
      cleanup();
      onClose();
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        cleanup();
        onClose();
      }
    });

    const searchInput = backdrop.querySelector('#pattern-modal-search') as HTMLInputElement | null;
    searchInput?.addEventListener('input', () => {
      const caret = searchInput.selectionStart ?? searchInput.value.length;
      query = searchInput.value;
      render();
      const next = backdrop.querySelector('#pattern-modal-search') as HTMLInputElement | null;
      if (next) {
        next.focus();
        next.setSelectionRange(caret, caret);
      }
    });

    backdrop.querySelector('#btn-modal-clear-search')?.addEventListener('click', () => {
      query = '';
      render();
    });

    backdrop.querySelectorAll('.pattern-docs-nav-item, .btn-related-pattern').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-pattern-code');
        const target = code ? getPatternById(code) : undefined;
        if (target) {
          selected = target;
          render();
        }
      });
    });

    backdrop.querySelector('#btn-copy-pattern-snippet')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(selected.encodingSnippet);
      showToast('Snippet Copied', `Copied ${selected.rtCode} example snippet.`, 'success');
    });
  }

  render();
  return backdrop;
}
```

Append styling for `.inline-pattern-guide` and `.pattern-docs-dialog` to `src/style.css`:
```css
/* ==========================================================================
   Searchable Pattern Guide & Pattern Docs Modal
   ========================================================================== */
.inline-pattern-guide {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-subtle);
}

.pattern-guide-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.pattern-guide-subtitle {
  font-size: 0.8rem;
  color: var(--text-secondary);
  margin: 0;
}

.pattern-filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.pattern-filter-chip {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  padding: 0.2rem 0.5rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background: var(--surface-subtle);
  color: var(--text-secondary);
  cursor: pointer;
}

.pattern-filter-chip.active,
.pattern-filter-chip:hover {
  border-color: var(--clinical-cobalt);
  background: var(--clinical-cobalt-bg);
  color: var(--clinical-cobalt);
}

.pattern-guide-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 0.65rem;
}

.pattern-guide-card {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.75rem;
  background: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}

.pattern-guide-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.4rem;
}

.pattern-code-pill {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.12rem 0.45rem;
  border-radius: var(--radius-xs);
  background: var(--clinical-cobalt-bg);
  color: var(--clinical-cobalt);
  border: 1px solid var(--clinical-cobalt-border);
}

.pattern-ref-pill {
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-weight: 600;
  padding: 0.1rem 0.35rem;
  border-radius: var(--radius-xs);
  background: var(--clinical-amber-bg);
  color: var(--clinical-amber);
  border: 1px solid var(--clinical-amber-border);
}

.pattern-guide-card-title {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
}

.pattern-guide-card-desc {
  font-size: 0.76rem;
  color: var(--text-secondary);
  line-height: 1.4;
  margin: 0;
  flex: 1;
}

.pattern-guide-rels {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.rel-chip {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  padding: 0.1rem 0.35rem;
  border-radius: var(--radius-xs);
  background: var(--surface-panel);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}

.rel-chip.rel-req {
  border-color: var(--clinical-cobalt-border);
  color: var(--clinical-cobalt);
}

.pattern-guide-card-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.25rem;
}

.pattern-ext-link {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  font-size: 0.72rem;
  color: var(--clinical-cobalt);
  text-decoration: none;
}

.pattern-ext-link:hover {
  text-decoration: underline;
}

.pattern-guide-empty {
  text-align: center;
  padding: 1.25rem;
  color: var(--text-secondary);
  font-size: 0.85rem;
}

.rt-channels-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.75rem;
}

.rt-channels-bar a {
  color: var(--clinical-cobalt);
  text-decoration: none;
  font-weight: 600;
}

.rt-channels-bar a:hover {
  text-decoration: underline;
}

.pattern-docs-body {
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 1rem;
  padding: 1rem 1.25rem;
  max-height: 70vh;
  overflow: hidden;
}

@media (max-width: 760px) {
  .pattern-docs-body {
    grid-template-columns: 1fr;
    overflow-y: auto;
  }
}

.pattern-docs-sidebar {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-right: 1px solid var(--border-subtle);
  padding-right: 0.75rem;
}

.pattern-docs-nav {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  overflow-y: auto;
}

.pattern-docs-nav-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  text-align: left;
  padding: 0.45rem 0.6rem;
  border-radius: var(--radius-xs);
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-primary);
  cursor: pointer;
  font-size: 0.75rem;
}

.pattern-docs-nav-item:hover,
.pattern-docs-nav-item.active {
  background: var(--clinical-cobalt-bg);
  border-color: var(--clinical-cobalt-border);
}

.nav-item-name {
  color: var(--text-secondary);
  font-size: 0.72rem;
}

.pattern-docs-detail {
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding-right: 0.25rem;
}

.pattern-detail-section p {
  font-size: 0.825rem;
  color: var(--text-secondary);
  line-height: 1.5;
  margin: 0.25rem 0 0 0;
}

.pattern-when-list {
  margin: 0.25rem 0 0 1.1rem;
  padding: 0;
  font-size: 0.825rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

.pattern-caution-banner {
  padding: 0.6rem 0.75rem;
  border-radius: var(--radius-xs);
  background: var(--clinical-amber-bg);
  border: 1px solid var(--clinical-amber-border);
  color: var(--text-primary);
  font-size: 0.78rem;
}

.pattern-portal-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/pattern-docs.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add src/ui/components/pattern-docs.ts src/style.css tests/pattern-docs.test.ts
git commit -m "feat(pattern-docs): add searchable inline Pattern Guide and Pattern Reference modal"
```

---

### Task 9: Remove Presets Across UI & Tour, Integrate Pattern Docs & `RT-PXX` Labels, and Final Verification

**Files:**
- Delete: `src/core/rt/presets.ts`
- Modify: `src/ui/components/header.ts:1-103`
- Modify: `src/ui/components/triage-panel.ts`
- Modify: `src/ui/layout.ts:1-46`
- Modify: `src/ui/components/spotlight-tour.ts:21-160`
- Modify: `src/ui/components/tutorial-modal.ts:21-150`
- Modify: `src/style.css` (remove dead `.preset-*` CSS at lines 221-228, 278-310, 885-956)
- Modify: `tests/navbar-responsive.test.ts`, `tests/triage-panel.test.ts`, `tests/triage-panel-intake.test.ts`, `tests/spotlight-tour.test.ts`, `tests/tutorial-modal-tour.test.ts`, `tests/e2e.test.ts`

**Interfaces:**
- `createHeader(store, onOpenTutorial, onOpenExport, onOpenPatternDocs?)`
- `createTriagePanel(store, onOpenPatternDocs?)`
- `createSpotlightTour(onClose)`
- `createTutorialModal(onClose)`

- [ ] **Step 1: Update existing tests to assert preset removal, Pattern Docs integration, and `RT-PXX` labels**

Update `tests/navbar-responsive.test.ts`:
- Replace the `#preset-select` assertions (lines 30–34) with:
```ts
    // Preset selector removed; Pattern Docs button present
    expect(header.querySelector('#preset-select')).toBeNull();
    const docsBtn = header.querySelector('#btn-pattern-docs');
    expect(docsBtn).not.toBeNull();
```

Update `tests/triage-panel.test.ts` lines 40–47:
```ts
    // Intake Hero card should be rendered directly below with searchable Pattern Guide and NO sample presets
    const heroCard = panel.querySelector('.intake-hero-card');
    expect(heroCard).not.toBeNull();
    expect(heroCard?.textContent).toContain('Target Seed Resource Required');
    expect(heroCard?.querySelectorAll('.btn-preset-card').length).toBe(0);
    expect(heroCard?.querySelector('#pattern-guide-search')).not.toBeNull();
    expect(heroCard?.querySelectorAll('.pattern-guide-card').length).toBe(10);
```

Update `tests/triage-panel-intake.test.ts` line 22:
- Expect `RT-P06` in textContent (alongside `PT-06` in provenance or `RT-P06` in HUD/audit strip):
  `expect(panel.textContent).toContain('RT-P06');`

Update `tests/spotlight-tour.test.ts`:
```ts
// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { createSpotlightTour } from '../src/ui/components/spotlight-tour';

describe('Interactive UI Spotlight Tour', () => {
  it('should render spotlight overlay with 5 steps without preset jumpstart', () => {
    let closed = false;
    const tour = createSpotlightTour(() => { closed = true; });
    document.body.appendChild(tour);

    expect(tour.classList.contains('spotlight-tour-overlay')).toBe(true);
    expect(tour.querySelectorAll('.tour-step-dot').length).toBe(5);
    expect(tour.querySelector('#btn-spotlight-preset')).toBeNull();

    const nextBtn = tour.querySelector('#btn-spotlight-next') as HTMLButtonElement;
    nextBtn.click();
    expect(tour.innerHTML).toContain('Not every URI needs to conform');
    expect(tour.innerHTML).toContain('RT-P01');

    const closeBtn = tour.querySelector('#btn-spotlight-close') as HTMLButtonElement;
    closeBtn.click();
    expect(closed).toBe(true);
    tour.remove();
  });
});
```

Update `tests/tutorial-modal-tour.test.ts`:
```ts
// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { createTutorialModal } from '../src/ui/components/tutorial-modal';

describe('Interactive 5-Step Guided Tour Modal', () => {
  it('should render 5 step dots without sample preset launch button', () => {
    let closed = false;
    const modal = createTutorialModal(() => { closed = true; });

    expect(modal.querySelectorAll('.tour-step-dot').length).toBe(5);
    expect(modal.querySelector('#btn-launch-preset')).toBeNull();
    (modal.querySelector('#tutorial-close-btn') as HTMLButtonElement).click();
    expect(closed).toBe(true);
  });
});
```

Update `tests/e2e.test.ts` lines 1–38:
- Remove `import { SAMPLE_PRESETS } from '../src/core/rt/presets';`.
- Use inline fixture URIs:
```ts
  it('should initialize store, diagnose, prescribe, and persist to URL fragment', async () => {
    const store = new AppStore();
    const resourceUri = 'https://example.org/data/baseline-2026';
    const profileUri = 'https://w3id.org/ro/crate/1.1';
    const metadataUri = 'https://example.org/data/baseline-2026/ro-crate-metadata.json';
    store.setSeedUri(resourceUri);

    const initialReport = evaluateHealthAndGaps(resourceUri, store.getState().links);
    expect(initialReport.score).toBeLessThan(50);

    store.answerQuestion('q-profile-0', 'profile', profileUri);
    store.answerQuestion('q-describedby-1', 'describedby', metadataUri);

    const updatedReport = evaluateHealthAndGaps(resourceUri, store.getState().links);
    expect(updatedReport.score).toBeGreaterThanOrEqual(55);

    const ticket = generateSystemicItTicket(updatedReport, store.getState().links);
    expect(ticket).toContain('[Architecture / Interoperability]');
    expect(ticket).toContain(profileUri);

    const fragment = await encodeStateToFragment(store.getState());
    const restored = await decodeStateFromFragment(fragment);

    expect(restored).toBeDefined();
    expect(restored?.seedUri).toBe(resourceUri);
    expect(restored?.links?.some(l => l.target === profileUri)).toBe(true);
  });
```

- [ ] **Step 2: Run updated tests to verify failure**

Run: `npx vitest run tests/navbar-responsive.test.ts tests/triage-panel.test.ts tests/triage-panel-intake.test.ts tests/spotlight-tour.test.ts tests/tutorial-modal-tour.test.ts tests/e2e.test.ts`
Expected: FAIL (presets still present, `#btn-pattern-docs` missing, `RT-P06` not yet shown).

- [ ] **Step 3: Remove `presets.ts`, update `header.ts`, `layout.ts`, `spotlight-tour.ts`, `tutorial-modal.ts`, `triage-panel.ts`, and `style.css`**

1. Delete `src/core/rt/presets.ts`.
2. In `src/ui/components/header.ts`:
   - Remove `SAMPLE_PRESETS` import and `#preset-select` HTML + listener.
   - Accept optional 4th argument `onOpenPatternDocs?: () => void`.
   - Import `iconBookOpen` from `../icons` and add before `#btn-export`:
```html
      <button id="btn-pattern-docs" class="btn btn-secondary" title="Search Radical Transparency Pattern Reference">
        ${iconBookOpen('', 15)}
        <span class="btn-text-full">Pattern Docs</span>
        <span class="btn-text-short">Docs</span>
      </button>
```
   - Wire `header.querySelector('#btn-pattern-docs')?.addEventListener('click', () => onOpenPatternDocs?.());`.
3. In `src/ui/layout.ts`:
   - Remove `SAMPLE_PRESETS` and `showToast` imports.
   - Import `createPatternDocsModal` from `./components/pattern-docs`.
   - Wire `const openPatternDocs = (patternId?: string) => openModal(createPatternDocsModal(() => closeModal(), patternId));`.
   - Pass `openPatternDocs` to `createHeader(store, () => openModal(createSpotlightTour(() => closeModal())), () => openModal(createExportModal(store, () => closeModal())), () => openPatternDocs())` and `createTriagePanel(store, openPatternDocs)`.
4. In `src/ui/components/spotlight-tour.ts`:
   - Remove `onLaunchPreset` param and `#btn-spotlight-preset` button & listener.
   - Update step 1 body (remove marine preset mention), step 2 body (`RT-P01`, `RT-P03`, `RT-P04`, `RT-P05`, `RT-P06`, `RT-P07`, `RT-P09`), and step 4 body (describe the 60° Hex-Lace Topology with semantic honeycomb family zones, hex stations, and ghost gaps).
5. In `src/ui/components/tutorial-modal.ts`:
   - Remove `onLaunchPreset` param and `#btn-launch-preset` button & listener.
   - Update step 4 lead to `Full Coverage Across RT-P01 to RT-P09`.
6. In `src/ui/components/triage-panel.ts`:
   - Accept optional 2nd param `onOpenPatternDocs?: (patternId?: string) => void` (falling back to opening `createPatternDocsModal` directly on `document.body` if omitted).
   - Remove `SAMPLE_PRESETS` import, preset auto-injection in `runDiagnosisForUri`, and `.intake-hero-presets` markup/listeners.
   - In `runDiagnosisForUri`: pass `l.anchor`, `l.type`, `l.profile`, `l.source` into `store.answerQuestionWithProvenance('seed-link', l.rel, l.target, 'AUTO_LINK_HEADER', undefined, { anchor: l.anchor, type: l.type, profile: l.profile, linkSource: l.source })`, and add discovered `sitemap-xml` signposting links via `extraction.sitemap?.signpostingLinks`.
   - In empty state: render `<div id="inline-pattern-guide-host"></div>` inside `.intake-hero-card` and call `renderInlinePatternGuide(host, { onOpenModal: (pid) => openDocs(pid) })`.
   - Display `rtCode` (`RT-P01`–`RT-P09`) via `getPatternById` across the Telemetry HUD, Pattern Matrix Strip (`<span class="pattern-badge-id">${patternDef?.rtCode || p.patternId}</span>`), Provenance Audit Strip (`recommendedPatternCode`), Provenance Review Matrix switchers, Sitemap card, and Node Inspector.
   - In Active HUD: add `activePatternDef.summary`, `#btn-hud-pattern-docs` (`Pattern Docs` button), and `<a href="${activePatternDef.docUrl}" target="_blank" rel="noopener noreferrer" class="hud-standard-link">${activePatternDef.rtCode} on radical-transparency.net ↗</a>` inside `.hud-standards-list`.
   - In Node Inspector Save (`#btn-inspector-save`): call `store.updateLinkTarget(inspectedLink.target, inspectedLink.rel, val)` instead of `answerQuestionWithProvenance`.
7. In `src/style.css`:
   - Remove `.preset-dropdown` (lines 221–228 and responsive overrides at lines 278–310) and `.intake-hero-presets`, `.preset-cards-grid`, `.btn-preset-card*`, `.preset-card-*`, `.preset-target-tag` (lines 885–956).

- [ ] **Step 4: Run full test suite and production build**

Run: `npx vitest run; if ($LASTEXITCODE -eq 0) { npm run build }`
Expected: ALL Vitest suites PASS and `npm run build` (`tsc && vite build`) exits with code 0.

- [ ] **Step 5: Commit**

```powershell
git add -A
git commit -m "feat(ui): remove sample presets, integrate RT-P01..RT-P10 pattern docs and hex-lace UI"
```

---

## Self-Review Check

1. **Spec coverage:**
   - 60° Hex-Lace Engine (`tokens.ts`, `icons.ts`, `lattice.ts`, `topology-layout.ts`, `renderer.ts`) -> Tasks 3–6.
   - Interactive Graph Panel (pan/zoom, family legend, Non-RT toggle, tooltip, theme sync) -> Task 7.
   - Store multi-link preservation & `updateLinkTarget` -> Task 2.
   - Preset removal (`presets.ts`, header, triage panel, layout, tours, CSS) -> Tasks 1 & 9.
   - Enriched `RT-P01`–`RT-P10` catalog, `RT_CHANNELS`, `radical-transparency.net/#/patterns/rt-pXX` links, inline guide + searchable modal -> Tasks 1, 8, & 9.
2. **Placeholder scan:** No `TBD`, `TODO`, or omitted implementations; every code step includes exact interfaces and complete implementations.
3. **Type consistency:** `buildHexTopologyLayout`, `renderHexLaceGraph`, `resolveLinkFamily`, `inferStationType`, `computeHexHullZone`, `RT_CHANNELS`, `RT_ALL_PATTERNS`, `searchPatterns`, `renderInlinePatternGuide`, `createPatternDocsModal`, `store.setShowNonRtLinks`, `store.updateLinkTarget` all match across producers and consumers.
