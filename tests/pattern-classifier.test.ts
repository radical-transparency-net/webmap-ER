import { describe, it, expect } from 'vitest';
import { classifyResourcePattern } from '../src/core/wrx/pattern-classifier';
import { AggregatedHostExtraction } from '../src/core/wrx/host-prober';

describe('wrx pattern-classifier', () => {
  it('classifies PT-06 with high confidence when sitemap signposting is found', () => {
    const extraction: AggregatedHostExtraction = {
      seedUrl: 'https://example.org/dataset',
      seedExtraction: { url: 'https://example.org/dataset', status: 200, contentType: 'text/html', links: [], rdfBodies: [], trace: [], corsBlocked: false },
      sitemap: {
        isSitemapIndex: false,
        childSitemaps: [],
        urls: ['https://example.org/dataset'],
        signpostingLinks: [{ rel: 'describedby', target: 'https://example.org/d1.jsonld', source: 'sitemap-xml' }],
        detectedRelations: ['describedby']
      },
      auditLog: []
    };

    const result = classifyResourcePattern(extraction);
    expect(result.recommendedPattern).toBe('PT-06');
    expect(result.confidence).toBe('high');
    expect(result.scorePercent).toBeGreaterThanOrEqual(85);
  });

  it('classifies PT-05 when service-desc or OpenAPI endpoint is present', () => {
    const extraction: AggregatedHostExtraction = {
      seedUrl: 'https://example.org/api/v1/collections',
      seedExtraction: {
        url: 'https://example.org/api/v1/collections',
        status: 200,
        contentType: 'application/json',
        links: [{ rel: 'service-desc', target: 'https://example.org/openapi.json', source: 'link-header' }],
        rdfBodies: [],
        trace: [],
        corsBlocked: false
      },
      auditLog: []
    };

    const result = classifyResourcePattern(extraction);
    expect(result.recommendedPattern).toBe('PT-05');
    expect(result.confidence).toBe('high');
  });

  it('classifies PT-01 when rel="profile" is present on seed resource', () => {
    const extraction: AggregatedHostExtraction = {
      seedUrl: 'https://example.org/dataset',
      seedExtraction: {
        url: 'https://example.org/dataset',
        status: 200,
        contentType: 'text/html',
        links: [{ rel: 'profile', target: 'https://w3id.org/ro/crate/1.1', source: 'link-header' }],
        rdfBodies: [],
        trace: [],
        corsBlocked: false
      },
      auditLog: []
    };

    const result = classifyResourcePattern(extraction);
    expect(result.recommendedPattern).toBe('PT-01');
    expect(result.confidence).toBe('high');
  });

  it('classifies PT-03 with high confidence for content negotiation menu resources like w3id.org/rt/ns/weblink', () => {
    const extraction: AggregatedHostExtraction = {
      seedUrl: 'https://w3id.org/rt/ns/weblink',
      seedExtraction: {
        url: 'https://w3id.org/rt/ns/weblink',
        status: 200,
        contentType: 'text/html',
        links: [
          { rel: 'alternate', target: 'https://radical-transparency.net/semantic-assets/weblink/weblink.ttl', type: 'text/turtle', source: 'linkset' },
          { rel: 'self', target: 'https://w3id.org/rt/ns/weblink', anchor: 'https://radical-transparency.net/semantic-assets/weblink/weblink.ttl', source: 'linkset' },
          { rel: 'linkset', target: 'https://w3id.org/rt/ns/weblink.linkset.json', source: 'linkset' }
        ],
        rdfBodies: [],
        trace: [],
        corsBlocked: false
      },
      auditLog: []
    };

    const result = classifyResourcePattern(extraction);
    expect(result.recommendedPattern).toBe('PT-03');
    expect(result.confidence).toBe('high');
    expect(result.scorePercent).toBeGreaterThanOrEqual(90);
  });

  it('classifies PT-02, PT-07 (sitemapindex), PT-08, and PT-09 patterns accurately', () => {
    const pt02 = classifyResourcePattern({
      seedUrl: 'https://example.org/profile/composite',
      seedExtraction: {
        url: 'https://example.org/profile/composite',
        status: 200,
        contentType: 'text/turtle',
        links: [{ rel: 'http://schema.org/hasPart', target: 'https://example.org/profile/base', source: 'link-header' }],
        rdfBodies: [],
        trace: [],
        corsBlocked: false
      },
      auditLog: []
    });
    expect(pt02.recommendedPattern).toBe('PT-02');

    const pt07 = classifyResourcePattern({
      seedUrl: 'https://example.org/',
      seedExtraction: { url: 'https://example.org/', status: 200, contentType: 'text/html', links: [], rdfBodies: [], trace: [], corsBlocked: false },
      sitemap: {
        isSitemapIndex: true,
        childSitemaps: ['https://example.org/sitemaps/dataset.xml'],
        urls: [],
        signpostingLinks: [{ rel: 'api-catalog', target: 'https://example.org/.well-known/api-catalog', source: 'sitemap-xml' }],
        detectedRelations: ['api-catalog']
      },
      auditLog: []
    });
    expect(pt07.recommendedPattern).toBe('PT-07');

    const pt08 = classifyResourcePattern({
      seedUrl: 'https://example.org/res',
      seedExtraction: {
        url: 'https://example.org/res',
        status: 200,
        contentType: 'text/html',
        links: [{ rel: 'linkset', target: 'https://example.org/res.ls.json', source: 'link-header' }],
        rdfBodies: [],
        trace: [],
        corsBlocked: false
      },
      auditLog: []
    });
    expect(pt08.recommendedPattern).toBe('PT-08');

    const pt09 = classifyResourcePattern({
      seedUrl: 'https://example.org/dataset',
      seedExtraction: {
        url: 'https://example.org/dataset',
        status: 200,
        contentType: 'text/html',
        links: [{ rel: 'latest-version', target: 'https://example.org/dataset/v2', source: 'link-header' }],
        rdfBodies: [],
        trace: [],
        corsBlocked: false
      },
      auditLog: []
    });
    expect(pt09.recommendedPattern).toBe('PT-09');
  });
});
