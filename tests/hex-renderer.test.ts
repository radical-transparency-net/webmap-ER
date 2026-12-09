// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { buildHexTopologyLayout } from '../src/ui/graph/hex-lace/topology-layout';
import { renderHexLaceGraph } from '../src/ui/graph/hex-lace/renderer';
import { measureSeedPillObb } from '../src/ui/graph/hex-lace/label-placer';
import { fmt } from '../src/ui/graph/hex-lace/lattice';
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
      deducedPatternId: 'PT-01'
    });

    const onNodeClick = vi.fn();
    const svg = renderHexLaceGraph(container, layout, { onNodeClick }, { theme: 'light', selectedNodeId: 'https://w3id.org/ro/crate/1.1' });

    expect(svg.querySelector('.hex-layer-zones polygon.zone-box')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-zones [data-zone-header]')).not.toBeNull();
    expect(svg.querySelector('defs mask#hex-mesh-mask')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-mesh path.mesh-line')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-mesh polygon.hex-tier-ring')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges path.transit-thread')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges .transit-chevron')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges circle.dock-bead')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-nodes .hub-ring')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-nodes .node-selected-halo')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels [data-rel-bundle]')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels [data-seed-pill]')).not.toBeNull();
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

  it('highlights matching pattern zone and shared relations without dimming when highlighted pattern is absent', () => {
    const container = document.createElement('div');
    const links = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' as const },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' as const },
      { target: 'https://example.org/api/openapi.json', rel: 'service-desc', source: 'link-header' as const }
    ];
    const layout = buildHexTopologyLayout('https://example.org/ds', links, { showMissingLinks: false });

    // Highlight PT-01: PT-01 zone + describedby (shared by PT-01) stay at opacity 1; PT-05 dims
    const svgPt01 = renderHexLaceGraph(container, layout, {}, { highlightedPatternKey: 'PT-01' });
    expect(svgPt01.querySelector('[data-zone-pattern="PT-01"]')?.getAttribute('opacity')).toBe('1');
    expect(svgPt01.querySelector('[data-zone-pattern="PT-01"] .zone-highlighted')).not.toBeNull();
    expect(svgPt01.querySelector('[data-zone-pattern="PT-05"]')?.getAttribute('opacity')).toBe('0.3');
    expect(svgPt01.querySelector('[data-rel="describedby"]')?.getAttribute('opacity')).toBe('1');
    expect(svgPt01.querySelector('[data-rel="service-desc"]')?.getAttribute('opacity')).toBe('0.22');
    expect(svgPt01.querySelector('[data-rel-label="service-desc"]')?.getAttribute('opacity')).toBe('0.22');
    expect(svgPt01.querySelector('[data-node-id="https://example.org/api/openapi.json"]')?.getAttribute('opacity')).toBe('0.28');
    expect(svgPt01.querySelector('[data-node-label="https://example.org/api/openapi.json"]')?.getAttribute('opacity')).toBe('0.28');

    // Absent pattern PT-09: nothing dims
    const svgAbsent = renderHexLaceGraph(container, layout, {}, { highlightedPatternKey: 'PT-09' });
    expect(svgAbsent.querySelector('[data-zone-pattern="PT-05"]')?.getAttribute('opacity')).toBe('1');

    // 'ALL' and null keep all zones and edges at opacity 1
    const svgAll = renderHexLaceGraph(container, layout, {}, { highlightedPatternKey: 'ALL' });
    expect(svgAll.querySelector('[data-zone-pattern="PT-05"]')?.getAttribute('opacity')).toBe('1');
    expect(svgAll.querySelector('[data-rel="service-desc"]')?.getAttribute('opacity')).toBe('1');

    const svgNull = renderHexLaceGraph(container, layout, {}, { highlightedPatternKey: null });
    expect(svgNull.querySelector('[data-zone-pattern="PT-05"]')?.getAttribute('opacity')).toBe('1');
    expect(svgNull.querySelector('[data-rel="service-desc"]')?.getAttribute('opacity')).toBe('1');

    // Pattern header caps and bundles remain horizontal (zero rotate(...) on headers and edge pills)
    const headers = Array.from(svgPt01.querySelectorAll('[data-zone-header]'));
    expect(headers.length).toBeGreaterThan(0);
    for (const h of headers) {
      expect(h.getAttribute('transform')).not.toContain('rotate(');
    }
    const bundles = Array.from(svgPt01.querySelectorAll('[data-rel-bundle]'));
    expect(bundles.length).toBeGreaterThan(0);
    for (const b of bundles) {
      expect(b.getAttribute('transform')).not.toContain('rotate(');
    }
  });

  it('aligns g[data-seed-pill] rect center and dimensions 1:1 with measureSeedPillObb for short 2-char seed and start/end anchors', () => {
    const container = document.createElement('div');
    const layout = buildHexTopologyLayout('https://example.org/ds', [], { showMissingLinks: false });
    const seedNode = layout.nodes.find(n => n.isSeed)!;
    expect(seedNode).toBeDefined();
    expect(seedNode.labelLines.join(' ')).toBe('ds');

    for (const anchor of ['start', 'end', 'middle'] as const) {
      seedNode.labelAnchor = anchor;
      const svg = renderHexLaceGraph(container, layout);
      const pillGroup = svg.querySelector('g[data-seed-pill]') as SVGGElement;
      const pillRect = pillGroup.querySelector('rect') as SVGRectElement;
      expect(pillGroup).not.toBeNull();
      expect(pillRect).not.toBeNull();

      const lx = seedNode.x + seedNode.labelOffset[0];
      const ly = seedNode.y + seedNode.labelOffset[1];
      const expected = measureSeedPillObb('ds', lx, ly, anchor);

      expect(pillGroup.getAttribute('transform')).toBe(`translate(${fmt(expected.cx)}, ${fmt(expected.cy)})`);
      expect(pillRect.getAttribute('width')).toBe(fmt(expected.width));
      expect(pillRect.getAttribute('height')).toBe(fmt(expected.height));
      expect(pillRect.getAttribute('x')).toBe(fmt(-expected.width * 0.5));
      expect(pillRect.getAttribute('y')).toBe(fmt(-expected.height * 0.5));
    }
  });
});
