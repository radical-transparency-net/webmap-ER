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
