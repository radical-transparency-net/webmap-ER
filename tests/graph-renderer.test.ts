// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { buildGraphModel, renderSvgGraph } from '../src/ui/graph/renderer';

describe('Graph Visualizer SVG Enhancements', () => {
  it('should render 60-deg tullegrond mesh mask, honeycomb zones, and transit chevrons', () => {
    const container = document.createElement('div');
    const model = buildGraphModel('https://example.org/res', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' }
    ]);
    const svg = renderSvgGraph(container, model);

    expect(svg.querySelector('defs mask#hex-mesh-mask')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-zones polygon.zone-box')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-edges path.transit-thread')).not.toBeNull();
    expect(svg.querySelector('.hex-layer-labels .rel-label')).not.toBeNull();
  });
});
