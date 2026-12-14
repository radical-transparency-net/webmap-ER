import { AggregatedHostExtraction } from '../wrx/host-prober';
import { PatternClassificationResult } from '../wrx/pattern-classifier';
import { getPatternById } from '../rt/patterns';

export type ResolutionSource =
  | 'AUTO_ROBOTS'
  | 'AUTO_SITEMAP'
  | 'AUTO_LINK_HEADER'
  | 'AUTO_JSONLD'
  | 'AUTO_HEURISTIC'
  | 'HUMAN'
  | 'UNRESOLVED';

export interface IntakeQuestionItem {
  id: string;
  tier: 1 | 2;
  patternId: string;
  rel?: string;
  title: string;
  prompt: string;
  didacticText: string;
  currentValue: string;
  source: ResolutionSource;
  confidence: 'high' | 'medium' | 'low';
  skipped: boolean;
  evidence?: string;
  quickOptions: Array<{ label: string; value: string }>;
}

export function buildIntakeQuestions(
  extraction: AggregatedHostExtraction,
  classification: PatternClassificationResult
): IntakeQuestionItem[] {
  const items: IntakeQuestionItem[] = [];
  const seedUrl = extraction.seedUrl;
  const seedLinks = extraction.seedExtraction.links;

  let origin = 'https://example.org';
  try {
    origin = new URL(seedUrl).origin;
  } catch {}

  // Tier 1: Archetype Classification
  const patternId = classification.recommendedPattern;
  const displayCode = getPatternById(patternId)?.rtCode || patternId;
  const displayRationale = classification.rationale.replace(
    /\bPT-0([1-9])\b/g,
    (m) => getPatternById(m)?.rtCode || m.replace('PT-', 'RT-P')
  );
  const isHighConfidenceArchetype = classification.confidence === 'high';

  items.push({
    id: 'q-intake-archetype',
    tier: 1,
    patternId,
    title: 'Resource Archetype & RT Pattern Focus',
    prompt: `Based on automated inspection, this resource conforms best to ${displayCode}. Is this classification accurate?`,
    didacticText: displayRationale,
    currentValue: patternId,
    source: isHighConfidenceArchetype ? 'AUTO_LINK_HEADER' : 'AUTO_HEURISTIC',
    confidence: classification.confidence,
    skipped: isHighConfidenceArchetype,
    evidence: classification.detectedSignals.join('; '),
    quickOptions: [
      { label: 'RT-P01: Profile Conformity Declaration', value: 'PT-01' },
      { label: 'RT-P02: Profile Composition', value: 'PT-02' },
      { label: 'RT-P03: Content Negotiation Menu', value: 'PT-03' },
      { label: 'RT-P04: Direct Metadata / No Landing Page', value: 'PT-04' },
      { label: 'RT-P05: Subsetting API Integration', value: 'PT-05' },
      { label: 'RT-P06: Hostwide Resource Discovery (Sitemaps)', value: 'PT-06' },
      { label: 'RT-P07: Catalog Assistance', value: 'PT-07' },
      { label: 'RT-P08: Large Linkset Split-up', value: 'PT-08' },
      { label: 'RT-P09: Release Linking', value: 'PT-09' }
    ]
  });

  // Tier 2: Key pattern-specific endpoints
  if (patternId === 'PT-06') {
    const sitemapUrl = extraction.sitemapUrl || (extraction.robotsTxt?.sitemaps[0]);
    const hasSitemapFromRobots = !!(extraction.robotsTxt?.sitemaps && extraction.robotsTxt.sitemaps.length > 0);
    const hasSitemapDoc = !!extraction.sitemap;

    items.push({
      id: 'q-intake-sitemap',
      tier: 2,
      patternId: 'PT-06',
      rel: 'item',
      title: 'Hostwide XML Sitemap Location',
      prompt: 'Where is the machine-harvestable XML sitemap located for this host?',
      didacticText: 'RT-P06 embeds signposting links directly into sitemap.xml to enable bulk harvesting.',
      currentValue: sitemapUrl || `${origin}/sitemap.xml`,
      source: hasSitemapFromRobots ? 'AUTO_ROBOTS' : hasSitemapDoc ? 'AUTO_SITEMAP' : 'AUTO_HEURISTIC',
      confidence: (hasSitemapFromRobots || hasSitemapDoc) ? 'high' : 'medium',
      skipped: hasSitemapFromRobots || hasSitemapDoc,
      evidence: hasSitemapFromRobots ? 'Discovered in /robots.txt' : 'Probed default /sitemap.xml',
      quickOptions: [
        { label: 'Root Sitemap XML', value: `${origin}/sitemap.xml` },
        { label: 'Well-Known Sitemap', value: `${origin}/.well-known/sitemap.xml` }
      ]
    });
  } else if (patternId === 'PT-05') {
    const serviceDescLink = seedLinks.find(l => l.rel === 'service-desc');
    const isHighDesc = !!serviceDescLink;
    const descUrl = serviceDescLink?.target || `${seedUrl}/openapi.json`;

    items.push({
      id: 'q-intake-service-desc',
      tier: 2,
      patternId: 'PT-05',
      rel: 'service-desc',
      title: 'Machine-Readable Service Description (OpenAPI / OGC API)',
      prompt: 'Where is the OpenAPI / service description contract located?',
      didacticText: 'RT-P05 enables automated harvesters to query sub-collections without scraping HTML.',
      currentValue: descUrl,
      source: isHighDesc ? 'AUTO_LINK_HEADER' : 'AUTO_HEURISTIC',
      confidence: isHighDesc ? 'high' : 'medium',
      skipped: isHighDesc,
      evidence: isHighDesc ? 'Found rel="service-desc" in HTTP headers' : 'Derived from API URL heuristic',
      quickOptions: [
        { label: 'OpenAPI JSON', value: `${seedUrl}/openapi.json` },
        { label: 'OGC API Features Collections', value: `${seedUrl}/collections` }
      ]
    });
  } else if (patternId === 'PT-01') {
    const profileLink = seedLinks.find(l => l.rel === 'profile');
    const hasProfile = !!profileLink;
    const profileVal = profileLink?.target || 'https://w3id.org/ro/crate/1.1';

    items.push({
      id: 'q-intake-profile',
      tier: 2,
      patternId: 'PT-01',
      rel: 'profile',
      title: 'Functional Profile Conformance Specification',
      prompt: 'Which profile or metadata schema specification does this resource adhere to?',
      didacticText: 'Signposting functional profiles tells crawlers which semantic rules govern this asset.',
      currentValue: profileVal,
      source: hasProfile ? 'AUTO_LINK_HEADER' : 'AUTO_HEURISTIC',
      confidence: hasProfile ? 'high' : 'medium',
      skipped: hasProfile,
      evidence: hasProfile ? 'Extracted from HTTP Link profile header' : 'Suggested default profile',
      quickOptions: [
        { label: 'RO-Crate 1.1', value: 'https://w3id.org/ro/crate/1.1' },
        { label: 'DCAT-AP 2.1', value: 'http://data.europa.eu/r5r/' },
        { label: 'Darwin Core (DwC)', value: 'https://dwc.tdwg.org/terms/' }
      ]
    });
  } else if (patternId === 'PT-04') {
    const descLink = seedLinks.find(l => l.rel === 'describedby');
    const hasDesc = !!descLink;
    items.push({
      id: 'q-intake-describedby',
      tier: 2,
      patternId: 'PT-04',
      rel: 'describedby',
      title: 'Direct Descriptive Metadata URI',
      prompt: 'Where is the direct JSON-LD or Turtle metadata representation located?',
      didacticText: 'RT-P04 provides direct access to machine-readable metadata without intermediate HTML wrappers.',
      currentValue: descLink?.target || `${seedUrl}.jsonld`,
      source: hasDesc ? 'AUTO_LINK_HEADER' : 'AUTO_HEURISTIC',
      confidence: hasDesc ? 'high' : 'medium',
      skipped: hasDesc,
      evidence: hasDesc ? 'Found rel="describedby" header' : 'Generated default JSON-LD path',
      quickOptions: [
        { label: 'JSON-LD Endpoint', value: `${seedUrl}.jsonld` },
        { label: 'Turtle Endpoint', value: `${seedUrl}.ttl` }
      ]
    });
  } else if (patternId === 'PT-03') {
    const altLink = seedLinks.find(l => l.rel.toLowerCase() === 'alternate');
    const hasAlt = !!altLink;
    items.push({
      id: 'q-intake-alternate',
      tier: 2,
      patternId: 'PT-03',
      rel: 'alternate',
      title: 'Negotiable Representation Variant URI',
      prompt: 'Which alternate format variant (Turtle, JSON-LD, HTML) is exposed in the content negotiation menu?',
      didacticText: 'RT-P03 exposes all available serializations and anchors variants back to their conceptual URI with rel="self".',
      currentValue: altLink?.target || `${seedUrl}.ttl`,
      source: hasAlt ? 'AUTO_LINK_HEADER' : 'AUTO_HEURISTIC',
      confidence: hasAlt ? 'high' : 'medium',
      skipped: hasAlt,
      evidence: hasAlt ? 'Discovered rel="alternate" in linkset or HTML' : 'Suggested Turtle serialization variant',
      quickOptions: [
        { label: 'Turtle Serialization', value: `${seedUrl}.ttl` },
        { label: 'JSON-LD Serialization', value: `${seedUrl}.jsonld` }
      ]
    });
  } else if (patternId === 'PT-07') {
    const catLink = seedLinks.find(l => l.rel.toLowerCase() === 'api-catalog');
    const hasCat = !!catLink;
    items.push({
      id: 'q-intake-api-catalog',
      tier: 2,
      patternId: 'PT-07',
      rel: 'api-catalog',
      title: 'RFC 9727 API Catalog Endpoint',
      prompt: 'Where is the domain API catalog linkset located?',
      didacticText: 'RT-P07 delegates large-scale discovery to typed catalogs and RFC 9727 api-catalog documents.',
      currentValue: catLink?.target || `${origin}/.well-known/api-catalog`,
      source: hasCat ? 'AUTO_LINK_HEADER' : 'AUTO_HEURISTIC',
      confidence: hasCat ? 'high' : 'medium',
      skipped: hasCat,
      evidence: hasCat ? 'Found rel="api-catalog" link' : 'Suggested well-known API catalog path',
      quickOptions: [
        { label: 'Well-Known API Catalog', value: `${origin}/.well-known/api-catalog` }
      ]
    });
  } else if (patternId === 'PT-08') {
    const lsLink = seedLinks.find(l => l.rel.toLowerCase() === 'linkset');
    const hasLs = !!lsLink;
    items.push({
      id: 'q-intake-linkset',
      tier: 2,
      patternId: 'PT-08',
      rel: 'linkset',
      title: 'Master RFC 9264 Linkset URI',
      prompt: 'Where is the master or external RFC 9264 linkset document located?',
      didacticText: 'RT-P08 splits large linksets into cacheable fragments linked via rel="item" and rel="collection".',
      currentValue: lsLink?.target || `${seedUrl}.linkset.json`,
      source: hasLs ? 'AUTO_LINK_HEADER' : 'AUTO_HEURISTIC',
      confidence: hasLs ? 'high' : 'medium',
      skipped: hasLs,
      evidence: hasLs ? 'Discovered rel="linkset" pointer' : 'Suggested external JSON linkset path',
      quickOptions: [
        { label: 'JSON Linkset', value: `${seedUrl}.linkset.json` },
        { label: 'Well-Known Linkset', value: `${origin}/.well-known/linkset` }
      ]
    });
  } else if (patternId === 'PT-09') {
    const verLink = seedLinks.find(l => l.rel.toLowerCase() === 'latest-version');
    const hasVer = !!verLink;
    items.push({
      id: 'q-intake-latest-version',
      tier: 2,
      patternId: 'PT-09',
      rel: 'latest-version',
      title: 'Canonical Latest Release URI',
      prompt: 'What is the URI of the latest authoritative release for this resource series?',
      didacticText: 'RT-P09 connects conceptual series URIs to immutable snapshots via RFC 5829 versioning relations.',
      currentValue: verLink?.target || `${seedUrl}/latest`,
      source: hasVer ? 'AUTO_LINK_HEADER' : 'AUTO_HEURISTIC',
      confidence: hasVer ? 'high' : 'medium',
      skipped: hasVer,
      evidence: hasVer ? 'Found rel="latest-version" link' : 'Suggested latest release path',
      quickOptions: [
        { label: 'Latest Release', value: `${seedUrl}/latest` }
      ]
    });
  }

  return items;
}
