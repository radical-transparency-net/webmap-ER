import { describe, it, expect } from 'vitest';
import { buildHexTopologyLayout } from '../src/ui/graph/hex-lace/topology-layout';
import { pointyHexRingVertices } from '../src/ui/graph/hex-lace/lattice';
import { evaluateHealthAndGaps } from '../src/core/triage/diagnostics';
import { DiscoveredLink } from '../src/core/wrx/types';

describe('Hex-Lace Dynamic Topology Layout', () => {
  it('places seed URI as central hub at (0,0) and creates L0 zones only for populated RT-pattern subgroups', () => {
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

    // Only PT-01 and PT-04 subgroups should have zones
    const zonePatterns = layout.zones.map(z => z.patternKey).sort();
    expect(zonePatterns).toEqual(['PT-01', 'PT-04']);
    expect(layout.activePatterns.map(p => p.patternKey).sort()).toEqual(['PT-01', 'PT-04']);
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
    expect(shown.zones.some(z => z.patternKey === 'OTHER')).toBe(true);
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

  it('places high-fanout targets at distinct non-overlapping coordinates and projects missing gaps inside matching pattern zones', () => {
    const links: DiscoveredLink[] = Array.from({ length: 8 }, (_, i) => ({
      target: `https://example.org/item/${i + 1}`,
      rel: 'item',
      source: 'linkset' as const
    }));
    const report = evaluateHealthAndGaps('https://example.org/catalog', links);
    const layout = buildHexTopologyLayout('https://example.org/catalog', links, {
      showMissingLinks: true,
      report,
      deducedPatternId: 'PT-01'
    });

    const coords = new Set(layout.nodes.map(n => `${Math.round(n.x)},${Math.round(n.y)}`));
    expect(coords.size).toBe(layout.nodes.length);

    const ghostProfile = layout.nodes.find(n => n.isGhost && n.rel === 'profile');
    expect(ghostProfile).toBeDefined();
    expect(ghostProfile?.style).toBe('missing');
    expect(ghostProfile?.familyKey).toBe('conformity');
    expect(ghostProfile?.patternKey).toBe('PT-01');
    expect(layout.zones.some(z => z.patternKey === 'PT-01')).toBe(true);
  });

  it('promotes disconnected anchor cycles so nodes and edges remain reachable without infinite loops', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/a', rel: 'describedby', anchor: 'https://example.org/b', source: 'linkset' },
      { target: 'https://example.org/b', rel: 'describes', anchor: 'https://example.org/a', source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    expect(layout.nodes.some(n => n.id === 'https://example.org/a')).toBe(true);
    expect(layout.nodes.some(n => n.id === 'https://example.org/b')).toBe(true);
    expect(layout.edges).toHaveLength(2);
  });

  it('caps multi-hop anchor chains at maxDepth = 3 and omits depth-4 nodes', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/d1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/d2', rel: 'http://schema.org/hasPart', anchor: 'https://example.org/d1', source: 'linkset' },
      { target: 'https://example.org/d3', rel: 'http://schema.org/hasPart', anchor: 'https://example.org/d2', source: 'linkset' },
      { target: 'https://example.org/d4', rel: 'http://schema.org/hasPart', anchor: 'https://example.org/d3', source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    expect(layout.nodes.some(n => n.id === 'https://example.org/d1')).toBe(true);
    expect(layout.nodes.some(n => n.id === 'https://example.org/d2')).toBe(true);
    expect(layout.nodes.some(n => n.id === 'https://example.org/d3')).toBe(true);
    expect(layout.nodes.some(n => n.id === 'https://example.org/d4')).toBe(false);
    expect(layout.edges).toHaveLength(3);
  });

  it('separates bidirectional edges onto opposite sides of the centerline with distinct spans and labelPos', () => {
    const seed = 'https://example.org/ds';
    const meta = 'https://example.org/meta';
    const links: DiscoveredLink[] = [
      { target: meta, rel: 'describedby', source: 'link-header' },
      { target: seed, rel: 'describes', anchor: meta, source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout(seed, links, { showMissingLinks: false });

    expect(layout.edges).toHaveLength(2);
    const eForward = layout.edges.find(e => e.source === seed && e.target === meta)!;
    const eReverse = layout.edges.find(e => e.source === meta && e.target === seed)!;
    expect(eForward).toBeDefined();
    expect(eReverse).toBeDefined();

    // Midpoints of spans must sit on opposite sides of the centerline (distinct coordinates)
    const mid = (span: [[number, number], [number, number]]) => [
      0.5 * (span[0][0] + span[1][0]),
      0.5 * (span[0][1] + span[1][1])
    ];
    const m1 = mid(eForward.spans[0]);
    const m2 = mid(eReverse.spans[0]);
    expect(Math.hypot(m1[0] - m2[0], m1[1] - m2[1])).toBeGreaterThan(10);

    // Label positions must be well-separated
    expect(
      Math.hypot(eForward.labelPos[0] - eReverse.labelPos[0], eForward.labelPos[1] - eReverse.labelPos[1])
    ).toBeGreaterThan(10);
  });

  it('applies transport/deprecated styles, attaches provenanceHistory, and summarizes all edge families', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/sitemap.xml', rel: 'sitemap', source: 'sitemap-xml' },
      { target: 'https://example.org/old', rel: 'deprecated', source: 'html-link' },
      { target: 'https://doi.org/10.14284/99', rel: 'cite-as', anchor: 'https://example.org/old', source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, {
      showMissingLinks: false,
      provenanceHistory: [
        {
          rel: 'sitemap',
          targetUri: 'https://example.org/sitemap.xml',
          source: 'sitemap-probe',
          timestamp: 1000
        }
      ]
    });

    const sitemapEdge = layout.edges.find(e => e.rel === 'sitemap');
    const depEdge = layout.edges.find(e => e.rel === 'deprecated');
    const depNode = layout.nodes.find(n => n.id === 'https://example.org/old');
    const sitemapNode = layout.nodes.find(n => n.id === 'https://example.org/sitemap.xml');

    expect(sitemapEdge?.style).toBe('transport');
    expect(sitemapEdge?.dashed).toBe(false);
    expect(depEdge?.style).toBe('deprecated');
    expect(depEdge?.dashed).toBe(true);
    expect(depNode?.style).toBe('deprecated');
    expect(sitemapNode?.provenance).toBe('sitemap-probe');

    // Anchored cite-as belongs to 'identity' family (PT-04) and must appear in activeFamilies and activePatterns
    expect(layout.activeFamilies.map(f => f.familyKey)).toContain('identity');
    expect(layout.activePatterns.map(p => p.patternKey)).toContain('PT-04');
  });

  it('falls back unmatched anchors to rootId, skips self-loops, and computes bounds containing all nodes and zones', () => {
    const seed = 'https://example.org/ds';
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/doc', rel: 'describedby', anchor: 'https://example.org/not-in-links', source: 'linkset' },
      { target: seed, rel: 'self', source: 'link-header' },
      { target: 'https://example.org/doc', rel: 'canonical', anchor: 'https://example.org/doc', source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout(seed, links, { showMissingLinks: false });

    // Self-loops (seed -> seed and doc -> doc) must be skipped; unmatched anchor attaches from seed
    expect(layout.edges).toHaveLength(1);
    expect(layout.edges[0].source).toBe(seed);
    expect(layout.edges[0].target).toBe('https://example.org/doc');
    expect(layout.edges[0].rel).toBe('describedby');

    // Valid bounds containing every node and zone hull vertex
    expect(layout.bounds.width).toBeGreaterThan(0);
    expect(layout.bounds.height).toBeGreaterThan(0);
    const maxX = layout.bounds.minX + layout.bounds.width;
    const maxY = layout.bounds.minY + layout.bounds.height;

    for (const node of layout.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(layout.bounds.minX);
      expect(node.x).toBeLessThanOrEqual(maxX);
      expect(node.y).toBeGreaterThanOrEqual(layout.bounds.minY);
      expect(node.y).toBeLessThanOrEqual(maxY);
    }
    for (const zone of layout.zones) {
      for (const [zx, zy] of zone.points) {
        expect(zx).toBeGreaterThanOrEqual(layout.bounds.minX);
        expect(zx).toBeLessThanOrEqual(maxX);
        expect(zy).toBeGreaterThanOrEqual(layout.bounds.minY);
        expect(zy).toBeLessThanOrEqual(maxY);
      }
    }
  });

  it('defaults 0-link fresh URIs to PT-01 and PT-04 subgroups and includes deducedPatternId', () => {
    const emptyReport = evaluateHealthAndGaps('https://example.org/fresh', []);
    const baseline = buildHexTopologyLayout('https://example.org/fresh', [], {
      showMissingLinks: true,
      report: emptyReport
    });
    expect(baseline.activePatterns.map(p => p.patternKey)).toEqual(['PT-01', 'PT-04']);
    expect(baseline.zones.map(z => z.patternKey)).toEqual(['PT-01', 'PT-04']);

    const withDeduced = buildHexTopologyLayout('https://example.org/api', [], {
      showMissingLinks: true,
      report: evaluateHealthAndGaps('https://example.org/api', []),
      deducedPatternId: 'PT-05'
    });
    expect(withDeduced.activePatterns.map(p => p.patternKey)).toContain('PT-05');
  });

  it('produces identical geometry regardless of activePatternId changes', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' }
    ];
    const report = evaluateHealthAndGaps('https://example.org/dataset', links);

    const layoutAll = buildHexTopologyLayout('https://example.org/dataset', links, {
      showMissingLinks: true,
      report,
      activePatternId: 'ALL'
    });
    const layoutPt01 = buildHexTopologyLayout('https://example.org/dataset', links, {
      showMissingLinks: true,
      report,
      activePatternId: 'PT-01'
    });
    const layoutPt09 = buildHexTopologyLayout('https://example.org/dataset', links, {
      showMissingLinks: true,
      report,
      activePatternId: 'PT-09'
    });

    expect(layoutPt01.nodes).toEqual(layoutAll.nodes);
    expect(layoutPt09.nodes).toEqual(layoutAll.nodes);
    expect(layoutPt01.edges).toEqual(layoutAll.edges);
    expect(layoutPt09.edges).toEqual(layoutAll.edges);
    expect(layoutPt01.zones).toEqual(layoutAll.zones);
    expect(layoutPt09.zones).toEqual(layoutAll.zones);
    expect(layoutPt01.labelBoxes).toEqual(layoutAll.labelBoxes);
    expect(layoutPt09.labelBoxes).toEqual(layoutAll.labelBoxes);
    expect(layoutPt01.activePatterns).toEqual(layoutAll.activePatterns);
    expect(layoutPt09.activePatterns).toEqual(layoutAll.activePatterns);
    expect(layoutPt01.bounds).toEqual(layoutAll.bounds);
    expect(layoutPt09.bounds).toEqual(layoutAll.bounds);
  });

  it('does not stretch secondary L0 zone hulls when a target URI is shared across two patterns', () => {
    const shared = 'https://example.org/shared-target';
    const links: DiscoveredLink[] = [
      { target: shared, rel: 'profile', source: 'link-header' },
      { target: shared, rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/other-meta', rel: 'cite-as', source: 'link-header' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    const pt01Zone = layout.zones.find(z => z.patternKey === 'PT-01')!;
    const pt04Zone = layout.zones.find(z => z.patternKey === 'PT-04')!;
    expect(pt01Zone).toBeDefined();
    expect(pt04Zone).toBeDefined();
    expect(layout.edges).toHaveLength(3);

    // PT-04 zone must only bound its own station, not the shared PT-01 station
    const sharedNode = layout.nodes.find(n => n.id === shared)!;
    const pt04xs = pt04Zone.points.map(p => p[0]);
    const pt04ys = pt04Zone.points.map(p => p[1]);
    const insidePt04 =
      sharedNode.x >= Math.min(...pt04xs) &&
      sharedNode.x <= Math.max(...pt04xs) &&
      sharedNode.y >= Math.min(...pt04ys) &&
      sharedNode.y <= Math.max(...pt04ys);
    expect(insidePt04).toBe(false);
  });

  it('keeps deducedPatternId PT-06 visible with rel="item" and avoids materializing unselected ghost zones', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/item/1', rel: 'item', source: 'linkset' }
    ];
    const report = evaluateHealthAndGaps('https://example.org/host', links);
    const layout = buildHexTopologyLayout('https://example.org/host', links, {
      showMissingLinks: true,
      report,
      deducedPatternId: 'PT-06'
    });

    const patternKeys = layout.activePatterns.map(p => p.patternKey);
    expect(patternKeys).toContain('PT-06');
    expect(patternKeys).toContain('PT-07');
    expect(patternKeys).not.toContain('PT-01');
    expect(patternKeys).not.toContain('PT-04');
    expect(layout.zones.some(z => z.patternKey === 'PT-06')).toBe(true);
    expect(layout.zones.some(z => z.patternKey === 'PT-01')).toBe(false);
    expect(layout.zones.some(z => z.patternKey === 'PT-04')).toBe(false);
  });

  it('keeps depth-3 multi-hop chains crossing patterns inside the parent zone and sector', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/d1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/d2', rel: 'describedby', anchor: 'https://example.org/d1', source: 'linkset' },
      { target: 'https://example.org/d3', rel: 'cite-as', anchor: 'https://example.org/d2', source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    const d1 = layout.nodes.find(n => n.id === 'https://example.org/d1')!;
    const d2 = layout.nodes.find(n => n.id === 'https://example.org/d2')!;
    const d3 = layout.nodes.find(n => n.id === 'https://example.org/d3')!;
    expect(d1.patternKey).toBe('PT-01');
    expect(d2.patternKey).toBe('PT-01');
    expect(d3.patternKey).toBe('PT-01');
    expect(d2.preferredDir).toBe(d1.preferredDir);
    expect(d3.preferredDir).toBe(d1.preferredDir);

    const e2 = layout.edges.find(e => e.target === 'https://example.org/d2')!;
    const e3 = layout.edges.find(e => e.target === 'https://example.org/d3')!;
    expect(e2.patternKey).toBe('PT-04');
    expect(e3.patternKey).toBe('PT-04');
    expect(layout.zones.map(z => z.patternKey)).toEqual(['PT-01']);
  });

  it('deduplicates http/https and trailing-slash target URIs onto one station with merged incomingRels and smart labels', () => {
    const links: DiscoveredLink[] = [
      { target: 'http://vliz.be:80/arms-mbon.provenance.linkset.json/', rel: 'linkset', source: 'link-header' },
      { target: 'https://VLIZ.BE/arms-mbon.provenance.linkset.json', rel: 'describedby', source: 'linkset' },
      { target: 'https://marineinfo.org/id/dataset/578', rel: 'cite-as', source: 'link-header' },
      { target: 'https://other.org/catalog', rel: 'item', source: 'link-header' },
      { target: 'https://marineinfo.org/catalog', rel: 'collection', source: 'link-header' }
    ];
    const layout = buildHexTopologyLayout('https://vliz.be/id/arms-mbon', links, { showMissingLinks: false });

    const provNodes = layout.nodes.filter(n => n.fullUri.includes('arms-mbon.provenance.linkset.json'));
    expect(provNodes).toHaveLength(1);
    expect(provNodes[0].id).toBe('https://VLIZ.BE/arms-mbon.provenance.linkset.json');
    expect(provNodes[0].allTargetUris).toHaveLength(2);
    expect(provNodes[0].incomingRels).toEqual(['describedby', 'linkset']);
    expect(provNodes[0].labelLines.join('')).toBe('·provenance.linkset.json');

    const numNode = layout.nodes.find(n => n.fullUri.includes('578'));
    expect(numNode?.labelLines).toEqual(['dataset: 578']);

    const catNodes = layout.nodes.filter(n => n.fullUri.endsWith('/catalog'));
    expect(catNodes).toHaveLength(2);
    expect(catNodes.every(n => n.labelLines.length === 2)).toBe(true);
  });

  it('places stations on strictly increasing concentric hexagonal hop rings and bundles sibling rels into single horizontal pills', () => {
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/alt-1', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/alt-2', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/alt-3', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/hop2', rel: 'http://schema.org/hasPart', anchor: 'https://example.org/alt-1', source: 'linkset' },
      { target: 'https://example.org/hop3', rel: 'http://schema.org/hasPart', anchor: 'https://example.org/hop2', source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    const r1Nodes = layout.nodes.filter(n => n.hopDepth === 1);
    const r2Nodes = layout.nodes.filter(n => n.hopDepth === 2);
    const r3Nodes = layout.nodes.filter(n => n.hopDepth === 3);
    const dist = (n: typeof r1Nodes[number]) => Math.hypot(n.x, n.y);

    expect(Math.max(...r1Nodes.map(dist))).toBeLessThan(Math.min(...r2Nodes.map(dist)));
    expect(Math.max(...r2Nodes.map(dist))).toBeLessThan(Math.min(...r3Nodes.map(dist)));

    const altBundle = layout.edgeBundles.find(b => b.rel === 'alternate');
    expect(altBundle).toBeDefined();
    expect(altBundle?.count).toBe(3);
    expect(altBundle?.labelText).toBe('rel=alternate ×3');
  });

  it('ignores self-loop-only anchors without materializing phantom stations and promotes anchored children to root', () => {
    const seed = 'https://example.org/ds';
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/self', rel: 'self', anchor: 'https://example.org/self', source: 'link-header' },
      { target: 'https://example.org/child', rel: 'describedby', anchor: 'https://example.org/self', source: 'linkset' }
    ];
    const layout = buildHexTopologyLayout(seed, links, { showMissingLinks: false });

    expect(layout.nodes.some(n => n.id === 'https://example.org/self')).toBe(false);
    const childNode = layout.nodes.find(n => n.id === 'https://example.org/child');
    expect(childNode).toBeDefined();
    expect(childNode?.hopDepth).toBe(1);

    expect(layout.edges).toHaveLength(1);
    expect(layout.edges[0].source).toBe(seed);
    expect(layout.edges[0].target).toBe('https://example.org/child');
    expect(layout.edges[0].rel).toBe('describedby');
  });

  it('spreads Hop-2 and Hop-3 children of a boundary Hop-1 node cleanly inside narrow multi-pattern sectors', () => {
    const seed = 'https://example.org/narrow-ds';
    const otherPatternRels = [
      'http://schema.org/hasPart',
      'alternate',
      'describedby',
      'service-desc',
      'sitemap',
      'item',
      'linkset',
      'latest-version'
    ];
    const links: DiscoveredLink[] = [
      { target: 'https://example.org/p1-a', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/p1-b', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/p1-a-part-1', rel: 'schema:hasPart', anchor: 'https://example.org/p1-a', source: 'linkset' },
      { target: 'https://example.org/p1-a-part-2', rel: 'schema:hasPart', anchor: 'https://example.org/p1-a', source: 'linkset' },
      { target: 'https://example.org/p1-a-part-3', rel: 'schema:hasPart', anchor: 'https://example.org/p1-a', source: 'linkset' },
      { target: 'https://example.org/p1-a-leaf-1', rel: 'schema:hasPart', anchor: 'https://example.org/p1-a-part-1', source: 'linkset' },
      { target: 'https://example.org/p1-a-leaf-2', rel: 'schema:hasPart', anchor: 'https://example.org/p1-a-part-1', source: 'linkset' },
      { target: 'https://example.org/p1-a-leaf-3', rel: 'schema:hasPart', anchor: 'https://example.org/p1-a-part-1', source: 'linkset' }
    ];
    otherPatternRels.forEach((rel, pIdx) => {
      for (let i = 0; i < 6; i++) {
        links.push({
          target: `https://example.org/pat-${pIdx + 2}-${i + 1}`,
          rel,
          source: 'link-header'
        });
      }
    });

    const layout = buildHexTopologyLayout(seed, links, { showMissingLinks: false });
    const pt01Zone = layout.zones.find(z => z.patternKey === 'PT-01')!;
    const pt02Zone = layout.zones.find(z => z.patternKey === 'PT-02')!;
    expect(pt01Zone).toBeDefined();
    expect(pt02Zone).toBeDefined();

    const hop2Nodes = layout.nodes.filter(n => n.hopDepth === 2 && n.patternKey === 'PT-01');
    const hop3Nodes = layout.nodes.filter(n => n.hopDepth === 3 && n.patternKey === 'PT-01');
    expect(hop2Nodes).toHaveLength(3);
    expect(hop3Nodes).toHaveLength(3);

    for (const tierNodes of [hop2Nodes, hop3Nodes]) {
      for (let i = 0; i < tierNodes.length; i++) {
        for (let j = i + 1; j < tierNodes.length; j++) {
          const dist = Math.hypot(tierNodes[i].x - tierNodes[j].x, tierNodes[i].y - tierNodes[j].y);
          expect(dist).toBeGreaterThanOrEqual(20);
        }
        // Must remain within PT-01's narrow sector rather than bleeding into adjacent PT-02
        const angDeltaToOwn = Math.abs(tierNodes[i].preferredAngleDeg - pt01Zone.sectorMidDeg);
        const angDeltaToNext = Math.abs(tierNodes[i].preferredAngleDeg - pt02Zone.sectorMidDeg);
        expect(angDeltaToOwn).toBeLessThan(angDeltaToNext);
      }
    }
  });

  it('maintains strictly increasing Euclidean hop-ring clearance when r1 >= 900', () => {
    const seed = 'https://example.org/dense-ds';
    const links: DiscoveredLink[] = [];
    const rels = ['profile', 'alternate', 'describedby', 'item'];
    // 18 Hop-1 targets per pattern (72 total) drives r1 >= 900 via sibling spacing & circumference
    for (const rel of rels) {
      for (let i = 0; i < 18; i++) {
        links.push({
          target: `https://example.org/${rel}-target-${i + 1}`,
          rel,
          source: 'link-header'
        });
      }
    }
    // Attach 1 Hop-2 node on the flat-edge (60 deg) sector ('alternate') and 1 Hop-3 node on it
    links.push({
      target: 'https://example.org/dense-hop2',
      rel: 'http://schema.org/hasPart',
      anchor: 'https://example.org/alternate-target-10',
      source: 'linkset'
    });
    links.push({
      target: 'https://example.org/dense-hop3',
      rel: 'http://schema.org/hasPart',
      anchor: 'https://example.org/dense-hop2',
      source: 'linkset'
    });

    const layout = buildHexTopologyLayout(seed, links, { showMissingLinks: false });
    expect(layout.hopRings[0]).toBeGreaterThanOrEqual(900);
    expect(layout.hopRings).toHaveLength(3);
    expect(0.866025 * layout.hopRings[1]).toBeGreaterThan(layout.hopRings[0]);
    expect(0.866025 * layout.hopRings[2]).toBeGreaterThan(layout.hopRings[1]);

    const dist = (n: (typeof layout.nodes)[number]) => Math.hypot(n.x, n.y);
    const r1Nodes = layout.nodes.filter(n => n.hopDepth === 1);
    const r2Nodes = layout.nodes.filter(n => n.hopDepth === 2);
    const r3Nodes = layout.nodes.filter(n => n.hopDepth === 3);

    expect(r2Nodes).toHaveLength(1);
    expect(r3Nodes).toHaveLength(1);
    expect(Math.max(...r1Nodes.map(dist))).toBeLessThan(Math.min(...r2Nodes.map(dist)));
    expect(Math.max(...r2Nodes.map(dist))).toBeLessThan(Math.min(...r3Nodes.map(dist)));

    // Bounds must enclose every vertex of all concentric hop rings
    const maxX = layout.bounds.minX + layout.bounds.width;
    const maxY = layout.bounds.minY + layout.bounds.height;
    for (const ringR of layout.hopRings) {
      for (const [vx, vy] of pointyHexRingVertices(ringR)) {
        expect(vx).toBeGreaterThanOrEqual(layout.bounds.minX);
        expect(vx).toBeLessThanOrEqual(maxX);
        expect(vy).toBeGreaterThanOrEqual(layout.bounds.minY);
        expect(vy).toBeLessThanOrEqual(maxY);
      }
    }
  });
});
