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
