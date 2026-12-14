import { AggregatedHostExtraction } from './host-prober';

export interface PatternClassificationResult {
  recommendedPattern: string;
  confidence: 'high' | 'medium' | 'low';
  scorePercent: number;
  rationale: string;
  detectedSignals: string[];
}

export function classifyResourcePattern(extraction: AggregatedHostExtraction): PatternClassificationResult {
  const signals: string[] = [];
  const seedLinks = extraction.seedExtraction.links;
  const rels = new Set(seedLinks.map(l => l.rel.toLowerCase().trim()));
  const urlLower = extraction.seedUrl.toLowerCase();

  // 1. PT-06 / PT-07 Hostwide Sitemaps & Catalogue Sitemapindex Evaluation
  if (extraction.sitemap && extraction.sitemap.signpostingLinks.length > 0) {
    const smRels = new Set(extraction.sitemap.signpostingLinks.map(l => l.rel.toLowerCase().trim()));
    if (extraction.sitemap.isSitemapIndex && (smRels.has('api-catalog') || smRels.has('self'))) {
      signals.push('Sitemap index delegates to API catalog or typed service feeds via <rs:ln>');
      return {
        recommendedPattern: 'PT-07',
        confidence: 'high',
        scorePercent: 92,
        rationale: 'Catalogue-assisted exposure detected: sitemapindex delegates via <rs:ln> to an API catalog or feed.',
        detectedSignals: signals
      };
    }

    signals.push(`Sitemap contains ${extraction.sitemap.signpostingLinks.length} embedded signposting links`);
    return {
      recommendedPattern: 'PT-06',
      confidence: 'high',
      scorePercent: 95,
      rationale: 'Hostwide discovery active: XML sitemap with ResourceSync <rs:ln> or <xhtml:link> signposting relations discovered.',
      detectedSignals: signals
    };
  }

  // 2. PT-05 Subsetting API Evaluation
  const hasApiServiceRel =
    rels.has('service-desc') ||
    rels.has('service-doc') ||
    rels.has('service-meta') ||
    rels.has('status');
  const isApiUrl = urlLower.includes('/api') || urlLower.includes('openapi.json') || urlLower.includes('swagger.json');
  const hasFragmentAnchorPattern = rels.has('collection') && rels.has('cite-as');
  if (hasApiServiceRel || (isApiUrl && hasFragmentAnchorPattern)) {
    signals.push('Explicit service-desc, service-doc, service-meta, or API subsetting relations present');
    return {
      recommendedPattern: 'PT-05',
      confidence: 'high',
      scorePercent: 90,
      rationale: 'Subsetting API detected via explicit machine-readable service contract or fragment-to-API anchoring.',
      detectedSignals: signals
    };
  }
  if (isApiUrl) {
    signals.push('Seed URI path heuristics match web API conventions (/api)');
    return {
      recommendedPattern: 'PT-05',
      confidence: 'medium',
      scorePercent: 70,
      rationale: 'URL structure indicates an API endpoint; RT-P05 Subsetting API Integration recommended.',
      detectedSignals: signals
    };
  }

  // 3. PT-09 Release Linking Evaluation
  if (
    rels.has('latest-version') ||
    rels.has('version-history') ||
    rels.has('predecessor-version') ||
    rels.has('successor-version') ||
    rels.has('timemap')
  ) {
    signals.push('RFC 5829 / Memento release lifecycle relations detected');
    return {
      recommendedPattern: 'PT-09',
      confidence: 'high',
      scorePercent: 90,
      rationale: 'Series and release version navigation detected via RFC 5829 versioning relations.',
      detectedSignals: signals
    };
  }

  // 4. PT-02 Profile Composition Evaluation
  if (rels.has('http://schema.org/haspart') || rels.has('schema:haspart') || rels.has('haspart')) {
    signals.push('Profile composition relation schema:hasPart detected');
    return {
      recommendedPattern: 'PT-02',
      confidence: 'high',
      scorePercent: 90,
      rationale: 'Composite profile hierarchy declared via rel="http://schema.org/hasPart".',
      detectedSignals: signals
    };
  }

  // 5. PT-03 Content Negotiation Menu Evaluation
  if (rels.has('alternate')) {
    const hasConnegMenu = rels.has('self') || rels.has('linkset');
    signals.push(
      hasConnegMenu
        ? 'Content negotiation menu detected (rel="alternate" paired with rel="self" / rel="linkset")'
        : 'Alternate representation variants detected via rel="alternate"'
    );
    return {
      recommendedPattern: 'PT-03',
      confidence: 'high',
      scorePercent: hasConnegMenu ? 92 : 86,
      rationale: 'Content negotiation menu exposed with alternate representations and conceptual identity anchoring.',
      detectedSignals: signals
    };
  }

  // 6. PT-07 Catalog Assistance Evaluation
  if (
    rels.has('api-catalog') ||
    rels.has('item') ||
    rels.has('collection') ||
    urlLower.includes('/catalog') ||
    urlLower.includes('/records')
  ) {
    signals.push('Catalog navigation links (api-catalog/item/collection) or catalog URL paths detected');
    const highConf = rels.has('api-catalog') || rels.has('item') || rels.has('collection');
    return {
      recommendedPattern: 'PT-07',
      confidence: highConf ? 'high' : 'medium',
      scorePercent: highConf ? 88 : 68,
      rationale: 'Catalog collection or API catalog resource structure identified; RT-P07 recommended.',
      detectedSignals: signals
    };
  }

  // 7. PT-08 Large Linkset Split-up Evaluation
  if (rels.has('linkset')) {
    signals.push('External RFC 9264 linkset relation detected on seed resource');
    return {
      recommendedPattern: 'PT-08',
      confidence: 'high',
      scorePercent: 86,
      rationale: 'Resource offloads discovery relations into an external RFC 9264 linkset document.',
      detectedSignals: signals
    };
  }

  // 8. PT-01 Profile Conformity Evaluation
  if (rels.has('profile') || rels.has('http://purl.org/dc/terms/conformsto')) {
    signals.push('rel="profile" (or dct:conformsTo) declared on seed resource');
    return {
      recommendedPattern: 'PT-01',
      confidence: 'high',
      scorePercent: 92,
      rationale: 'Resource explicitly declares functional profile conformance via rel="profile".',
      detectedSignals: signals
    };
  }

  // 9. PT-04 Direct Metadata Evaluation
  if (rels.has('describedby') || rels.has('describes')) {
    signals.push('rel="describedby" or rel="describes" metadata link discovered on seed');
    return {
      recommendedPattern: 'PT-04',
      confidence: 'high',
      scorePercent: 86,
      rationale: 'Direct machine-readable metadata linked without separate landing page.',
      detectedSignals: signals
    };
  }

  // Fallback: PT-01 Baseline
  signals.push('Standard web resource without specialized API or catalog indicators');
  return {
    recommendedPattern: 'PT-01',
    confidence: 'low',
    scorePercent: 45,
    rationale: 'Baseline dataset triage: recommend establishing functional profile conformance (RT-P01).',
    detectedSignals: signals
  };
}
