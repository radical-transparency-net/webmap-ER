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
