// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { buildGraphModel } from '../src/ui/graph/renderer';
import { AppStore } from '../src/core/state/store';
import { createGraphPanel } from '../src/ui/components/graph-panel';

describe('Graph Visualizer Model', () => {
  it('should transform app state links into graph nodes and colored edges', () => {
    const links = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' as const }
    ];
    const graph = buildGraphModel('https://example.org/data', links);
    expect(graph.nodes.length).toBeGreaterThanOrEqual(2);
    expect(graph.edges.length).toBe(1);
    expect(graph.edges[0].familyKey).toBe('conformity');
  });

  it('should default to showMissingLinks = true in AppStore and graph panel', () => {
    const store = new AppStore();
    expect(store.getState().ui.showMissingLinks).toBe(true);

    const panel = createGraphPanel(store);
    const toggleBtn = panel.querySelector('#btn-toggle-ghost-links');
    expect(toggleBtn).not.toBeNull();
    // In default state, button allows hiding missing links
    expect(toggleBtn?.textContent).toContain('Hide Missing');

    (toggleBtn as HTMLElement)?.click();
    expect(store.getState().ui.showMissingLinks).toBe(false);
    const updatedBtn = panel.querySelector('#btn-toggle-ghost-links');
    expect(updatedBtn?.textContent).toContain('Show Missing');
  });

  it('should select a graph node on click and render Node Inspector in the triage panel', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'profile', 'https://w3id.org/ro/crate/1.1', 'HUMAN', 'Research Object Crate');

    const graphPanel = createGraphPanel(store);
    const nodeEl = graphPanel.querySelector('[data-node-id="https://w3id.org/ro/crate/1.1"]') as HTMLElement;
    expect(nodeEl).not.toBeNull();

    nodeEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(store.getState().ui.selectedNodeId).toBe('https://w3id.org/ro/crate/1.1');
  });

  it('toggles Non-RT links, renders active family legend pills, and supports zoom controls', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'profile', 'https://w3id.org/ro/crate/1.1', 'HUMAN');
    store.answerQuestionWithProvenance('q2', 'stylesheet', 'https://example.org/app.css', 'AUTO_LINK_HEADER');

    const panel = createGraphPanel(store);
    const ghostBtn = panel.querySelector('#btn-toggle-ghost-links') as HTMLButtonElement;
    expect(ghostBtn).not.toBeNull();
    expect(ghostBtn.getAttribute('aria-pressed')).toBe('true');
    ghostBtn.click();
    expect(panel.querySelector('#btn-toggle-ghost-links')?.getAttribute('aria-pressed')).toBe('false');

    const nonRtBtn = panel.querySelector('#btn-toggle-non-rt') as HTMLButtonElement;
    expect(nonRtBtn).not.toBeNull();
    expect(nonRtBtn.textContent).toContain('1');
    expect(nonRtBtn.getAttribute('aria-pressed')).toBe('false');

    nonRtBtn.click();
    expect(store.getState().ui.showNonRtLinks).toBe(true);
    const activeNonRtBtn = panel.querySelector('#btn-toggle-non-rt') as HTMLButtonElement;
    expect(activeNonRtBtn.classList.contains('active')).toBe(true);
    expect(activeNonRtBtn.getAttribute('aria-pressed')).toBe('true');
    expect(panel.querySelector('[data-legend-family="other"]')).not.toBeNull();

    // Family legend filtering
    const confPill = panel.querySelector('[data-legend-family="conformity"]') as HTMLButtonElement;
    expect(confPill).not.toBeNull();
    expect(confPill.getAttribute('aria-pressed')).toBe('false');
    confPill.click();
    const activeConfPill = panel.querySelector('[data-legend-family="conformity"]') as HTMLButtonElement;
    expect(activeConfPill).not.toBeNull();
    expect(activeConfPill.classList.contains('active')).toBe(true);
    expect(activeConfPill.getAttribute('aria-pressed')).toBe('true');
    activeConfPill.click();
    expect(panel.querySelector('[data-legend-family="conformity"]')?.getAttribute('aria-pressed')).toBe('false');

    // Zoom buttons
    expect(panel.querySelector('#btn-zoom-in')).not.toBeNull();
    expect(panel.querySelector('#btn-zoom-out')).not.toBeNull();
    expect(panel.querySelector('#btn-zoom-fit')).not.toBeNull();
  });

  it('applies zoom transforms, shows node hover tooltip, and syncs with theme changes', async () => {
    const { setTheme } = await import('../src/core/theme/theme');
    setTheme('dark');

    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'profile', 'https://w3id.org/ro/crate/1.1', 'HUMAN');

    const panel = createGraphPanel(store);
    const zoomInBtn = panel.querySelector('#btn-zoom-in') as HTMLButtonElement;
    const zoomFitBtn = panel.querySelector('#btn-zoom-fit') as HTMLButtonElement;
    expect(zoomInBtn).not.toBeNull();
    expect(zoomFitBtn).not.toBeNull();

    zoomInBtn.click();
    const vpAfterIn = panel.querySelector('#hex-viewport');
    expect(vpAfterIn?.getAttribute('transform')).toContain('scale(1.200)');

    zoomFitBtn.click();
    const vpAfterFit = panel.querySelector('#hex-viewport');
    expect(vpAfterFit?.getAttribute('transform')).toBe('translate(0.0, 0.0) scale(1.000)');

    // Tooltip on node hover
    const nodeEl = panel.querySelector('[data-node-id="https://w3id.org/ro/crate/1.1"]') as SVGElement;
    expect(nodeEl).not.toBeNull();
    nodeEl.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false, clientX: 50, clientY: 60 }));
    const tooltip = panel.querySelector('.graph-tooltip') as HTMLElement;
    expect(tooltip).not.toBeNull();
    expect(tooltip.style.display).toBe('block');
    expect(tooltip.textContent).toContain('profile');
    nodeEl.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
    expect(tooltip.style.display).toBe('none');

    // Theme sync
    setTheme('light');
    const styleEl = panel.querySelector('svg style');
    expect(styleEl?.textContent).toContain('#ffffff');
    setTheme('dark');
  });
});
