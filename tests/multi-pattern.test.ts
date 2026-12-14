import { describe, it, expect } from 'vitest';
import { evaluateHealthAndGaps } from '../src/core/triage/diagnostics';
import { DiscoveredLink } from '../src/core/wrx/types';

describe('Comprehensive 8-Pattern RT Diagnostic Engine', () => {
  it('should evaluate all 8 patterns and report conformity status for each', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/metadata.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://doi.org/10.1234/res', rel: 'cite-as', source: 'link-header' }
    ];

    const report = evaluateHealthAndGaps('https://example.org/dataset', links);
    expect(report.patterns.length).toBe(9);

    const pt01 = report.patterns.find(p => p.patternId === 'PT-01');
    expect(pt01?.status).toBe('SATISFIED');

    const pt04 = report.patterns.find(p => p.patternId === 'PT-04');
    expect(pt04?.status).toBe('SATISFIED');

    const pt05 = report.patterns.find(p => p.patternId === 'PT-05');
    expect(pt05?.status).toBe('PARTIAL');
    expect(pt05?.satisfiedRequired).toContain('cite-as');
    expect(pt05?.missingRequired).toContain('collection');

    const pt09 = report.patterns.find(p => p.patternId === 'PT-09');
    expect(pt09?.status).toBe('UNSATISFIED');
    expect(pt09?.missingRequired).toContain('latest-version');
  });

  it('should mark PT-05 as SATISFIED when collection and cite-as are present', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/api', rel: 'collection', source: 'link-header' },
      { target: 'https://doi.org/10.14284/170', rel: 'cite-as', source: 'link-header' },
      { target: 'https://example.org/api/openapi.json', rel: 'service-desc', source: 'link-header' }
    ];

    const report = evaluateHealthAndGaps('https://example.org/api/slice?q=1', links);
    const pt05 = report.patterns.find(p => p.patternId === 'PT-05');
    expect(pt05?.status).toBe('SATISFIED');
  });

  it('should mark PT-03 as SATISFIED when alternate is present alongside self/linkset', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/res.ttl', rel: 'alternate', type: 'text/turtle', source: 'linkset' },
      { target: 'https://example.org/res', rel: 'self', anchor: 'https://example.org/res.ttl', source: 'linkset' }
    ];

    const report = evaluateHealthAndGaps('https://example.org/res', links);
    const pt03 = report.patterns.find(p => p.patternId === 'PT-03');
    expect(pt03?.status).toBe('SATISFIED');
  });

  it('should mark PT-08 as SATISFIED when linkset is present', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/.well-known/linkset', rel: 'linkset', source: 'link-header' }
    ];

    const report = evaluateHealthAndGaps('https://example.org/res', links);
    const pt08 = report.patterns.find(p => p.patternId === 'PT-08');
    expect(pt08?.status).toBe('SATISFIED');
  });

  it('should mark PT-09 as SATISFIED when latest-version is present', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/dataset/v2.1', rel: 'latest-version', source: 'link-header' }
    ];

    const report = evaluateHealthAndGaps('https://example.org/dataset', links);
    const pt09 = report.patterns.find(p => p.patternId === 'PT-09');
    expect(pt09?.status).toBe('SATISFIED');
  });
});
