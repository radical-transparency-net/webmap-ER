import { DiagnosticReport, RTGap } from './diagnostics';
import { getPatternById } from '../rt/patterns';

export interface QuestionOption {
  label: string;
  uri: string;
  description?: string;
}

export interface TriageQuestion {
  id: string;
  rel: string;
  patternId: string;
  severity: RTGap['severity'];
  title: string;
  prompt: string;
  didacticText: string;
  implementationGuidance?: string;
  quickOptions: QuestionOption[];
  inputPlaceholder: string;
  currentValue?: string;
}

const COMMON_PROFILES: QuestionOption[] = [
  { label: 'RO-Crate 1.1', uri: 'https://w3id.org/ro/crate/1.1', description: 'Research Object Crate metadata specification' },
  { label: 'DCAT-AP 2.1', uri: 'http://data.europa.eu/r5r/', description: 'DCAT Application Profile for European data portals' },
  { label: 'Darwin Core (DwC)', uri: 'https://dwc.tdwg.org/terms/', description: 'Biodiversity occurrence and taxonomic standard' }
];

const COMMON_TYPES: QuestionOption[] = [
  { label: 'Schema.org Dataset', uri: 'http://schema.org/Dataset', description: 'Standard Schema.org structured dataset class' },
  { label: 'DCAT-3 Dataset', uri: 'http://www.w3.org/ns/dcat#Dataset', description: 'W3C Data Catalog vocabulary dataset entity' },
  { label: 'Schema.org DataCatalog', uri: 'http://schema.org/DataCatalog', description: 'Collection or catalog of multiple datasets' },
  { label: 'Schema.org WebAPI', uri: 'http://schema.org/WebAPI', description: 'Web API or service interface entity' }
];

function safeUrl(base: string, path: string): string {
  try {
    return new URL(path, base).href;
  } catch {
    return `https://example.org${path}`;
  }
}

export function generateTriageQuestions(
  report: DiagnosticReport,
  activePatternFilter?: string
): TriageQuestion[] {
  const questions: TriageQuestion[] = [];
  const inference = report.smartInference;

  // Proactive probe: missing linked data on seed URI
  if (inference && !inference.hasLinkedData && !report.presentRelations.includes('describedby')) {
    questions.push({
      id: 'q-proactive-missing-ld',
      rel: 'describedby',
      patternId: 'PT-01',
      severity: 'CRITICAL',
      title: 'Proactive Inquiry: External Linked Data Availability',
      prompt: 'The seed resource at this URI did not return any embedded or linked RDF/JSON-LD data. Does an external metadata endpoint, catalog record, or landing page exist for this resource?',
      didacticText: 'Radical Transparency requires harvesters to discover machine-actionable metadata. If this URI serves binary data or plain HTML, signpost its JSON-LD description or crawl the external catalog record directly.',
      implementationGuidance: 'To implement: Publish a JSON-LD description (or RO-Crate) and attach it to your resource using HTTP Header `Link: <https://example.org/metadata.jsonld>; rel="describedby"; type="application/ld+json"` or in HTML `<link rel="describedby" href="...">`.',
      quickOptions: [
        { label: 'Crawl Potential Catalog URL', uri: `${report.targetUrl}/metadata` },
        { label: 'Crawl OGC Records / CSW API', uri: safeUrl(report.targetUrl, '/api/records') }
      ],
      inputPlaceholder: 'https://catalog.example.org/records/123'
    });
  }

  // If a specific pattern filter is requested
  if (activePatternFilter && activePatternFilter !== 'ALL') {
    return getPatternSpecificQuestions(activePatternFilter, report);
  }

  // General gap-driven questions
  report.gaps.forEach((gap, index) => {
    // Avoid duplicate if proactive missing ld question already added
    if (gap.rel === 'describedby' && questions.some(q => q.id === 'q-proactive-missing-ld')) {
      return;
    }

    const q = buildQuestionForRel(gap.rel, gap.patternId, gap.severity, gap.didacticReason, report, index);
    if (q) {
      questions.push(q);
    }
  });

  return questions;
}

function getPatternSpecificQuestions(patternId: string, report: DiagnosticReport): TriageQuestion[] {
  const def = getPatternById(patternId);
  if (!def) return [];

  const questions: TriageQuestion[] = [];
  const satisfiedRels = new Set(report.presentRelations.map(r => r.toLowerCase()));

  // 1. Check Required Relations first (CRITICAL / WARNING)
  for (const rel of def.requiredRelations) {
    if (!satisfiedRels.has(rel.toLowerCase())) {
      const severity = (rel === 'alternate' || rel === 'service-desc') ? 'WARNING' : 'CRITICAL';
      questions.push(buildQuestionForRelation(rel, patternId, report, severity));
    }
  }

  // 2. Check Recommended Relations next (RECOMMENDED / WARNING)
  for (const rel of def.recommendedRelations) {
    if (!satisfiedRels.has(rel.toLowerCase())) {
      const severity = rel === 'cite-as' ? 'WARNING' : 'RECOMMENDED';
      questions.push(buildQuestionForRelation(rel, patternId, report, severity));
    }
  }

  return questions;
}

function buildQuestionForRel(
  rel: string,
  patternId: string,
  severity: RTGap['severity'],
  didacticReason: string,
  report: DiagnosticReport,
  _index: number
): TriageQuestion | null {
  return buildQuestionForRelation(rel, patternId, report, severity, undefined, didacticReason);
}

export function buildQuestionForRelation(
  rel: string,
  patternId: string,
  report: DiagnosticReport,
  severity?: RTGap['severity'],
  currentValue?: string,
  customDidactic?: string
): TriageQuestion {
  const normRel = rel.toLowerCase();
  const inference = report.smartInference;
  const qId = `q-${patternId.toLowerCase()}-${normRel.replace(/[^a-z0-9]/g, '-')}`;
  const displayCode = getPatternById(patternId)?.rtCode || patternId;

  switch (normRel) {
    case 'profile': {
      const profileOptions: QuestionOption[] = [];
      if (inference?.detectedProfiles && inference.detectedProfiles.length > 0) {
        inference.detectedProfiles.forEach(p => {
          profileOptions.push({
            label: `${p.label} (Auto-detected)`,
            uri: p.uri,
            description: `Auto-detected from ${p.source} (${p.confidence} confidence)`
          });
        });
      }
      profileOptions.push(...COMMON_PROFILES);

      return {
        id: qId,
        rel: 'profile',
        patternId,
        severity: severity || 'CRITICAL',
        title: `Prescribe Functional Profile Conformance (${displayCode})`,
        prompt: 'Does this resource adhere to an established domain profile or specification?',
        didacticText: customDidactic || 'Signposting a functional profile allows automated harvesters to determine what schema rules and semantic constraints apply.',
        implementationGuidance: 'To implement: Configure your web server to return `Link: <https://w3id.org/ro/crate/1.1>; rel="profile"` in the HTTP response headers, or embed `<link rel="profile" href="https://w3id.org/ro/crate/1.1">` inside your HTML <head>.',
        quickOptions: profileOptions,
        inputPlaceholder: 'https://example.org/my-profile',
        currentValue
      };
    }

    case 'describedby':
      return {
        id: qId,
        rel: 'describedby',
        patternId,
        severity: severity || 'CRITICAL',
        title: `Attach Descriptive Metadata Document (${displayCode})`,
        prompt: 'Where is the machine-readable metadata (JSON-LD, Turtle, RDF/XML) located?',
        didacticText: customDidactic || 'Harvesters need direct links to structured RDF metadata to ingest dataset attributes without parsing unpredictable HTML.',
        implementationGuidance: 'To implement: Host machine-actionable metadata and send `Link: <https://example.org/dataset.jsonld>; rel="describedby"; type="application/ld+json"`.',
        quickOptions: [
          { label: 'Auto JSON-LD Endpoint', uri: `${report.targetUrl}.jsonld` },
          { label: 'Auto Turtle Endpoint', uri: `${report.targetUrl}.ttl` }
        ],
        inputPlaceholder: 'https://example.org/dataset.jsonld',
        currentValue
      };

    case 'cite-as': {
      const citeOptions: QuestionOption[] = [];
      if (inference?.detectedPids && inference.detectedPids.length > 0) {
        inference.detectedPids.forEach(p => {
          citeOptions.push({
            label: `${p.label} (Auto-detected)`,
            uri: p.uri,
            description: `Auto-detected ${(p.scheme || 'PID').toUpperCase()} identifier`
          });
        });
      }

      return {
        id: qId,
        rel: 'cite-as',
        patternId,
        severity: severity || 'WARNING',
        title: `Assign Persistent Citation Identifier (PID) (${displayCode})`,
        prompt: 'What permanent identifier (DOI, Handle, or URN) should machines cite this dataset with?',
        didacticText: customDidactic || 'Providing a permanent DOI or Handle via rel="cite-as" ensures persistent scholarly attribution and disambiguation in research catalogs.',
        implementationGuidance: 'To implement: Register your DOI/Handle with DataCite or your institution and declare it using `Link: <https://doi.org/10.1234/example>; rel="cite-as"`.',
        quickOptions: citeOptions,
        inputPlaceholder: 'https://doi.org/10.1234/example-dataset',
        currentValue
      };
    }

    case 'type':
      return {
        id: qId,
        rel: 'type',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Declare Resource Conceptual Type (${displayCode})`,
        prompt: 'What machine-readable entity type or class represents this resource (e.g. Dataset, DataCatalog, WebAPI)?',
        didacticText: customDidactic || 'Declaring rel="type" (RFC 6906) provides explicit semantic typing, enabling harvesters to classify resources without analyzing payload schemas.',
        implementationGuidance: 'To implement: Send `Link: <http://schema.org/Dataset>; rel="type"` in HTTP headers or `<link rel="type" href="http://schema.org/Dataset">` in HTML.',
        quickOptions: COMMON_TYPES,
        inputPlaceholder: 'http://schema.org/Dataset',
        currentValue
      };

    case 'alternate':
      return {
        id: qId,
        rel: 'alternate',
        patternId,
        severity: severity || 'WARNING',
        title: `Advertise Alternate Representations & Formats (${displayCode})`,
        prompt: 'Does this resource have other format variants (CSV, NetCDF, GeoJSON, Parquet, or RDF) at alternate URIs?',
        didacticText: customDidactic || 'Pattern 3 (Content Negotiation Menu) advertises all available data representations so clients can negotiate format without guessing extensions.',
        implementationGuidance: 'To implement: Advertise format variants via RFC 8288 Link headers: `Link: <https://example.org/data.csv>; rel="alternate"; type="text/csv"`, `Link: <https://example.org/data.jsonld>; rel="alternate"; type="application/ld+json"`.',
        quickOptions: [
          { label: 'CSV Distribution', uri: `${report.targetUrl}.csv` },
          { label: 'GeoJSON Distribution', uri: `${report.targetUrl}.geojson` },
          { label: 'NetCDF / HDF5 Distribution', uri: `${report.targetUrl}.nc` },
          { label: 'Parquet Distribution', uri: `${report.targetUrl}.parquet` },
          { label: 'Turtle (RDF) Distribution', uri: `${report.targetUrl}.ttl` }
        ],
        inputPlaceholder: 'https://example.org/dataset.nc',
        currentValue
      };

    case 'http://schema.org/haspart':
    case 'haspart':
      return {
        id: qId,
        rel: 'http://schema.org/hasPart',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Declare Profile Composition Sub-parts (${displayCode})`,
        prompt: 'Are child profiles, constituent vocabularies, or sub-specifications composed within this parent profile?',
        didacticText: customDidactic || 'RT-P02 Profile Composition allows composite standards to express component modularity via schema:hasPart.',
        implementationGuidance: 'To implement: In your composite profile metadata, declare constituent sub-profiles using schema:hasPart in JSON-LD, or send `Link: <https://example.org/sub-part>; rel="http://schema.org/hasPart"` in HTTP headers.',
        quickOptions: [
          { label: 'Vocabulary Sub-part', uri: safeUrl(report.targetUrl, '#terms') },
          { label: 'Shapes Sub-part (SHACL)', uri: safeUrl(report.targetUrl, '#shapes') }
        ],
        inputPlaceholder: 'https://example.org/profile/sub-part',
        currentValue
      };

    case 'http://schema.org/ispartof':
    case 'ispartof':
      return {
        id: qId,
        rel: 'http://schema.org/isPartOf',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Link to Parent Composite Profile (${displayCode})`,
        prompt: 'What parent composite standard or profile is this specification a constituent part of?',
        didacticText: customDidactic || 'Declaring schema:isPartOf establishes upstream traceability to parent standards or umbrella profiles.',
        implementationGuidance: 'To implement: Declare the parent profile via `Link: <https://example.org/parent-profile>; rel="http://schema.org/isPartOf"` in HTTP headers.',
        quickOptions: [
          { label: 'Parent Specification', uri: safeUrl(report.targetUrl, '/profile') }
        ],
        inputPlaceholder: 'https://example.org/parent-profile',
        currentValue
      };

    case 'service-desc': {
      const apiOptions: QuestionOption[] = [];
      if (inference?.detectedApis && inference.detectedApis.length > 0) {
        inference.detectedApis.forEach(a => {
          const ep = a.endpoint || a.serviceDesc || safeUrl(report.targetUrl, '/api');
          apiOptions.push({
            label: `${a.label || 'API'} (Auto-detected)`,
            uri: ep,
            description: `Auto-detected API (${a.type || a.apiType})`
          });
        });
      }
      apiOptions.push(
        { label: 'OpenAPI Specification', uri: safeUrl(report.targetUrl, '/openapi.json') },
        { label: 'OGC API Features Collections', uri: safeUrl(report.targetUrl, '/api/collections') }
      );

      return {
        id: qId,
        rel: 'service-desc',
        patternId,
        severity: severity || 'WARNING',
        title: `Link Machine-Readable API Contract (${displayCode})`,
        prompt: 'Where is the machine-actionable API specification (OpenAPI, OGC API Features/Records) located?',
        didacticText: customDidactic || 'Declaring OpenAPI or OGC API descriptions allows harvesters to query sub-collections without downloading entire archives.',
        implementationGuidance: 'To implement: Link your OpenAPI or OGC API specification using `Link: <https://example.org/api/openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"`.',
        quickOptions: apiOptions,
        inputPlaceholder: 'https://example.org/api/openapi.json',
        currentValue
      };
    }

    case 'service-doc':
      return {
        id: qId,
        rel: 'service-doc',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Attach Human-Readable API Documentation (${displayCode})`,
        prompt: 'Where can developers find human-readable documentation or interactive console (Swagger UI, ReDoc) for this API?',
        didacticText: customDidactic || 'Linking human-readable developer documentation via rel="service-doc" enables researchers to explore endpoints before integrating machine clients.',
        implementationGuidance: 'To implement: Link documentation using `Link: <https://example.org/docs>; rel="service-doc"; type="text/html"`.',
        quickOptions: [
          { label: 'Interactive API Docs (Swagger/Docs)', uri: safeUrl(report.targetUrl, '/api/docs') },
          { label: 'Developer Portal', uri: safeUrl(report.targetUrl, '/docs') }
        ],
        inputPlaceholder: 'https://example.org/api/docs',
        currentValue
      };

    case 'item':
      return {
        id: qId,
        rel: 'item',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: patternId === 'PT-06' ? `Declare Hostwide Discovery Endpoint (${displayCode})` : `Link Catalog Member Resources (${displayCode})`,
        prompt: patternId === 'PT-06'
          ? 'Where is the root sitemap.xml providing hostwide catalog traversal with ResourceSync <rs:ln> signposting?'
          : 'Does this catalog or collection link to its member resources via rel="item"?',
        didacticText: customDidactic || (patternId === 'PT-06'
          ? 'Embedding ResourceSync <rs:ln> signposting links inside sitemap.xml enables crawler harvesting across thousands of resources in a single pass.'
          : 'RT-P07 Catalog Assistance enables bidirectional item-collection navigation between datasets and repositories.'),
        implementationGuidance: patternId === 'PT-06'
          ? 'To implement: Add `<rs:ln rel="linkset" href="https://example.org/item.ls.json" type="application/linkset+json" />` inside each `<url>` block in `/sitemap.xml` (xmlns:rs="http://www.openarchives.org/rs/terms/"), and add `Sitemap: https://example.org/sitemap.xml` to `/robots.txt`.'
          : 'To implement: Expose member items from your catalog page via `Link: <https://example.org/items/item-01>; rel="item"`.',
        quickOptions: patternId === 'PT-06'
          ? [
              { label: 'Root Sitemap XML', uri: safeUrl(report.targetUrl, '/sitemap.xml') },
              { label: 'Well-Known Sitemap', uri: safeUrl(report.targetUrl, '/.well-known/sitemap.xml') }
            ]
          : [
              { label: 'Member Resource List', uri: safeUrl(report.targetUrl, '/items') }
            ],
        inputPlaceholder: patternId === 'PT-06' ? 'https://example.org/sitemap.xml' : 'https://example.org/catalog/item-01',
        currentValue
      };

    case 'collection':
      return {
        id: qId,
        rel: 'collection',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Link to Parent Catalog / Collection (${displayCode})`,
        prompt: 'What catalog, repository, or collection holds or aggregates this dataset?',
        didacticText: customDidactic || 'Linking to the parent collection via rel="collection" enables bidirectional navigation from dataset to catalog.',
        implementationGuidance: 'To implement: Expose parent collection link via `Link: <https://example.org/catalog>; rel="collection"`.',
        quickOptions: [
          { label: 'Parent Catalog Landing Page', uri: safeUrl(report.targetUrl, '/catalog') },
          { label: 'Repository Root', uri: safeUrl(report.targetUrl, '/') }
        ],
        inputPlaceholder: 'https://example.org/catalog',
        currentValue
      };

    case 'linkset':
      return {
        id: qId,
        rel: 'linkset',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Attach RFC 9264 External Linkset (${displayCode})`,
        prompt: 'Would you like to advertise an external or decoupled linkset document for this resource?',
        didacticText: customDidactic || 'RFC 9264 Linksets offload extensive relationship graphs to dedicated discovery documents without overloading HTTP headers.',
        implementationGuidance: 'To implement: Generate a JSON linkset document at `/.well-known/linkset` and announce it using `Link: <https://example.org/.well-known/linkset>; rel="linkset"; type="application/linkset+json"`.',
        quickOptions: [
          { label: 'Well-Known Linkset', uri: safeUrl(report.targetUrl, '/.well-known/linkset') },
          { label: 'Linkset JSON Document', uri: safeUrl(report.targetUrl, '/linkset.json') }
        ],
        inputPlaceholder: 'https://example.org/.well-known/linkset',
        currentValue
      };

    case 'self':
      return {
        id: qId,
        rel: 'self',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Anchor Representation to Conceptual Identity (${displayCode})`,
        prompt: 'What is the canonical conceptual URI that this negotiated representation variant represents?',
        didacticText: customDidactic || 'RT-P03 prevents the Broken Chain across 303 redirects by anchoring every format variant back to its conceptual URI via rel="self".',
        implementationGuidance: 'To implement: Include `Link: <https://example.org/id/resource>; rel="self"` on each negotiated variant and in the variant-menu linkset.',
        quickOptions: [
          { label: 'Seed Conceptual URI', uri: report.targetUrl }
        ],
        inputPlaceholder: 'https://example.org/id/resource',
        currentValue
      };

    case 'canonical':
      return {
        id: qId,
        rel: 'canonical',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Declare Search-Preferred Canonical URI (${displayCode})`,
        prompt: 'Which URI should search engines treat as the preferred canonical URL for this resource?',
        didacticText: customDidactic || 'RFC 6596 rel="canonical" guides search engines to a preferred representation (often the conceptual URI or HTML view) without conflating it with rel="self".',
        implementationGuidance: 'To implement: Declare `Link: <https://example.org/resource.html>; rel="canonical"` or `<link rel="canonical" href="...">` in HTML.',
        quickOptions: [
          { label: 'Conceptual Resource URI', uri: report.targetUrl },
          { label: 'HTML Representation', uri: `${report.targetUrl}.html` }
        ],
        inputPlaceholder: 'https://example.org/resource.html',
        currentValue
      };

    case 'describes':
      return {
        id: qId,
        rel: 'describes',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Link Back to Described Core Content (${displayCode})`,
        prompt: 'Which core digital asset or dataset payload does this metadata resource describe?',
        didacticText: customDidactic || 'RFC 6892 rel="describes" completes the symmetric RT-P04 loop so agents landing on metadata can jump directly to the raw content.',
        implementationGuidance: 'To implement: Expose `Link: <https://example.org/data.csv>; rel="describes"` on the metadata description resource.',
        quickOptions: [
          { label: 'Core Data Payload', uri: safeUrl(report.targetUrl, '/data') }
        ],
        inputPlaceholder: 'https://example.org/data.csv',
        currentValue
      };

    case 'api-catalog':
      return {
        id: qId,
        rel: 'api-catalog',
        patternId,
        severity: severity || 'CRITICAL',
        title: `Register in RFC 9727 API Catalog (${displayCode})`,
        prompt: 'Where is the hostwell-known RFC 9727 API Catalog linkset listing this service?',
        didacticText: customDidactic || 'RFC 9727 rel="api-catalog" provides a standardized registry entry point so autonomous clients discover all APIs on a domain.',
        implementationGuidance: 'To implement: Publish an `application/linkset+json` catalog at `/.well-known/api-catalog` and advertise it with `Link: </.well-known/api-catalog>; rel="api-catalog"`.',
        quickOptions: [
          { label: 'Well-Known API Catalog', uri: safeUrl(report.targetUrl, '/.well-known/api-catalog') }
        ],
        inputPlaceholder: 'https://example.org/.well-known/api-catalog',
        currentValue
      };

    case 'service-meta':
      return {
        id: qId,
        rel: 'service-meta',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Attach Machine-Readable Service Metadata (${displayCode})`,
        prompt: 'Where is the machine-readable service context metadata (RFC 8631 service-meta) hosted?',
        didacticText: customDidactic || 'RFC 8631 rel="service-meta" exposes structured governance, licensing, and operational metadata about the web service.',
        implementationGuidance: 'To implement: Advertise `Link: <https://example.org/api/service-meta.jsonld>; rel="service-meta"`.',
        quickOptions: [
          { label: 'Service Metadata JSON-LD', uri: safeUrl(report.targetUrl, '/service-meta.jsonld') }
        ],
        inputPlaceholder: 'https://example.org/api/service-meta.jsonld',
        currentValue
      };

    case 'status':
      return {
        id: qId,
        rel: 'status',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Expose API Availability & Status Endpoint (${displayCode})`,
        prompt: 'Where can automated clients check availability, uptime, or health metrics for this service?',
        didacticText: customDidactic || 'RFC 8631 rel="status" gives harvesters a standard health endpoint before scheduling bulk downloads.',
        implementationGuidance: 'To implement: Expose `Link: <https://example.org/api/status>; rel="status"`.',
        quickOptions: [
          { label: 'API Status Endpoint', uri: safeUrl(report.targetUrl, '/status') }
        ],
        inputPlaceholder: 'https://example.org/api/status',
        currentValue
      };

    case 'latest-version':
      return {
        id: qId,
        rel: 'latest-version',
        patternId,
        severity: severity || 'CRITICAL',
        title: `Declare Canonical Latest Version (${displayCode})`,
        prompt: 'What is the URI of the most recent, authoritative release or latest version of this dataset series?',
        didacticText: customDidactic || 'RFC 5829 latest-version allows automated harvesting pipelines to identify and jump directly to the freshest dataset iteration.',
        implementationGuidance: 'To implement: Announce the latest iteration using `Link: <https://example.org/dataset/v2.1>; rel="latest-version"`.',
        quickOptions: [
          { label: 'Latest Release Endpoint', uri: safeUrl(report.targetUrl, '/latest') }
        ],
        inputPlaceholder: 'https://example.org/dataset/v2.1',
        currentValue
      };

    case 'predecessor-version':
      return {
        id: qId,
        rel: 'predecessor-version',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Link Prior Release / Predecessor Version (${displayCode})`,
        prompt: 'What was the immediately preceding release or version of this dataset?',
        didacticText: customDidactic || 'RFC 5829 predecessor-version forms an immutable provenance chain tracing historical revisions.',
        implementationGuidance: 'To implement: Point to the ancestor release via `Link: <https://example.org/dataset/v1.0>; rel="predecessor-version"`.',
        quickOptions: [],
        inputPlaceholder: 'https://example.org/dataset/v1.0',
        currentValue
      };

    case 'successor-version':
      return {
        id: qId,
        rel: 'successor-version',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Link Subsequent Release / Successor Version (${displayCode})`,
        prompt: 'What newer revision superseded this version?',
        didacticText: customDidactic || 'RFC 5829 successor-version warns agents and researchers that a newer revision supersedes this record.',
        implementationGuidance: 'To implement: Declare superseding release via `Link: <https://example.org/dataset/v2.0>; rel="successor-version"`.',
        quickOptions: [],
        inputPlaceholder: 'https://example.org/dataset/v2.0',
        currentValue
      };

    case 'version-history':
      return {
        id: qId,
        rel: 'version-history',
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Attach Changelog / Version History (${displayCode})`,
        prompt: 'Where is the machine-readable version history, changelog, or release ledger located?',
        didacticText: customDidactic || 'RFC 5829 version-history directs consumers to complete release ledgers detailing schema and data alterations.',
        implementationGuidance: 'To implement: Expose version history via `Link: <https://example.org/dataset/history>; rel="version-history"`.',
        quickOptions: [
          { label: 'Release History Endpoint', uri: safeUrl(report.targetUrl, '/history') }
        ],
        inputPlaceholder: 'https://example.org/dataset/history',
        currentValue
      };

    default:
      return {
        id: qId,
        rel,
        patternId,
        severity: severity || 'RECOMMENDED',
        title: `Prescribe Relation rel="${rel}" (${displayCode})`,
        prompt: `What resource or document should be linked with relation "${rel}"?`,
        didacticText: customDidactic || `Specifying rel="${rel}" ensures compliance with pattern requirements.`,
        implementationGuidance: `To implement: Provide a valid target URI for rel="${rel}".`,
        quickOptions: [],
        inputPlaceholder: 'https://example.org/resource',
        currentValue
      };
  }
}
