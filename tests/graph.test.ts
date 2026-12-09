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

  it('toggles Non-RT links, renders active pattern legend pills, and supports zoom controls', () => {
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
    expect(panel.querySelector('[data-legend-pattern="OTHER"]')).not.toBeNull();

    // Pattern legend highlighting (store defaults activePatternId to PT-01, so PT-01 starts active)
    document.body.appendChild(panel);
    const pt01Pill = panel.querySelector('[data-legend-pattern="PT-01"]') as HTMLButtonElement;
    expect(pt01Pill).not.toBeNull();
    expect(pt01Pill.getAttribute('aria-pressed')).toBe('true');
    pt01Pill.click();
    const unpressedPill = panel.querySelector('[data-legend-pattern="PT-01"]') as HTMLButtonElement;
    expect(unpressedPill).not.toBeNull();
    expect(document.activeElement).toBe(unpressedPill);
    expect(unpressedPill.classList.contains('active')).toBe(false);
    expect(unpressedPill.getAttribute('aria-pressed')).toBe('false');
    unpressedPill.click();
    expect(panel.querySelector('[data-legend-pattern="PT-01"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(panel.querySelector('[data-legend-pattern="PT-01"]'));
    panel.remove();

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

  it('keeps graph node coordinates identical when activePatternId changes in triage store', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'profile', 'https://w3id.org/ro/crate/1.1', 'HUMAN');
    store.answerQuestionWithProvenance('q2', 'describedby', 'https://example.org/meta.jsonld', 'HUMAN');

    const panel = createGraphPanel(store);
    const getPos = (id: string) =>
      panel.querySelector(`[data-node-id="${id}"]`)?.getAttribute('transform');

    const initialProfilePos = getPos('https://w3id.org/ro/crate/1.1');
    const initialMetaPos = getPos('https://example.org/meta.jsonld');

    store.setActivePatternId('PT-09');
    expect(getPos('https://w3id.org/ro/crate/1.1')).toBe(initialProfilePos);
    expect(getPos('https://example.org/meta.jsonld')).toBe(initialMetaPos);
  });

  it('preserves deducedPatternId invariance and node/edge/zone counts when activePatternId changes after setIntakeSummary', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'describedby', 'https://example.org/meta.jsonld', 'HUMAN');
    store.setIntakeSummary({
      recommendedPatternId: 'PT-01',
      confidence: 'high',
      scorePercent: 80,
      rationale: 'Deduced',
      skippedCount: 0,
      totalCount: 1,
      auditLog: []
    });

    const panel = createGraphPanel(store);
    const snapshot = () => ({
      nodes: Array.from(panel.querySelectorAll('[data-node-id]')).map(el => ({
        id: el.getAttribute('data-node-id'),
        transform: el.getAttribute('transform')
      })),
      edgeCount: panel.querySelectorAll('.transit-edge-group').length,
      zoneCount: panel.querySelectorAll('[data-zone-pattern]').length
    });

    const initial = snapshot();
    expect(initial.nodes.some(n => n.id === 'ghost-profile')).toBe(true);

    store.setActivePatternId('PT-09');
    expect(store.getState().intakeSummary?.deducedPatternId).toBe('PT-01');
    expect(snapshot()).toEqual(initial);

    store.setActivePatternId('ALL');
    expect(snapshot()).toEqual(initial);
  });

  it('renders inline Track Status Key and merged station incoming rels in hover tooltip', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/arms-mbon');
    store.answerQuestionWithProvenance('q1', 'alternate', 'http://example.org/arms-mbon.jsonld/', 'HUMAN');
    store.answerQuestionWithProvenance('q2', 'describedby', 'https://example.org/arms-mbon.jsonld', 'HUMAN');

    const panel = createGraphPanel(store);
    const trackKey = panel.querySelector('.graph-track-key');
    expect(trackKey).not.toBeNull();
    expect(trackKey?.textContent).toContain('Declared');
    expect(trackKey?.textContent).toContain('Missing');
    expect(trackKey?.textContent).toContain('Transport');

    const mergedNode = panel.querySelector('[data-node-id="https://example.org/arms-mbon.jsonld"]') as SVGElement;
    expect(mergedNode).not.toBeNull();
    mergedNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false, clientX: 40, clientY: 50 }));
    const tooltip = panel.querySelector('.graph-tooltip') as HTMLElement;
    expect(tooltip.textContent).toContain('alternate');
    expect(tooltip.textContent).toContain('describedby');

    // Track status key decorative swatches carry aria-hidden="true"
    const samples = Array.from(panel.querySelectorAll('.graph-track-key i.track-sample'));
    expect(samples).toHaveLength(3);
    for (const sample of samples) {
      expect(sample.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('escapes XSS payloads in rel inside toast notifications and inspects fallback empty-seed hubs as Seed Hub', () => {
    document.body.innerHTML = '';
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.setShowNonRtLinks(true);
    store.answerQuestionWithProvenance('q-xss', '<img src=x>', 'https://example.org/target-xss', 'HUMAN');

    const panel = createGraphPanel(store);
    const targetNode = panel.querySelector('[data-node-id="https://example.org/target-xss"]') as SVGElement;
    expect(targetNode).not.toBeNull();
    targetNode.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    const toastDescs = Array.from(document.querySelectorAll('#toast-root .toast-desc'));
    expect(toastDescs.length).toBeGreaterThan(0);
    const lastToast = toastDescs[toastDescs.length - 1];
    expect(lastToast.querySelector('img')).toBeNull();
    expect(lastToast.innerHTML).toContain('&lt;img src=x&gt;');

    // Empty seedUri fallback hub click still inspects as Seed Hub
    document.body.innerHTML = '';
    const emptySeedStore = new AppStore();
    emptySeedStore.setSeedUri('');
    const emptyPanel = createGraphPanel(emptySeedStore);
    const hubNode = emptyPanel.querySelector('.hex-layer-nodes .graph-node') as SVGElement;
    expect(hubNode).not.toBeNull();
    hubNode.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const seedToastTitle = document.querySelector('#toast-root .toast-title');
    expect(seedToastTitle?.textContent).toBe('Seed Inspected');
  });
});
