import { AppStore } from '../../core/state/store';
import { evaluateHealthAndGaps } from '../../core/triage/diagnostics';
import { generateTriageQuestions } from '../../core/triage/questions';
import { subscribeTheme } from '../../core/theme/theme';
import { buildHexTopologyLayout } from '../graph/hex-lace/topology-layout';
import { renderHexLaceGraph } from '../graph/hex-lace/renderer';
import { getPatternColor, HexTheme, PatternGroupKey } from '../graph/hex-lace/tokens';
import { iconNetwork, iconZoomIn, iconZoomOut, iconMaximize } from '../icons';
import { showToast } from './toast';

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function createGraphPanel(store: AppStore): HTMLElement {
  const panel = document.createElement('div');
  panel.className = 'graph-panel';

  let manualPatternFilter: PatternGroupKey | 'NONE' | null = null;
  let pendingFocusPattern: PatternGroupKey | null = null;
  let lastSeedUri = '';
  let lastActivePatternId = '';
  let zoomScale = 1;
  let panX = 0;
  let panY = 0;

  function applyViewportTransform(svg: SVGSVGElement) {
    const vp = svg.querySelector('#hex-viewport') as SVGGElement | null;
    if (vp) {
      vp.setAttribute('transform', `translate(${panX.toFixed(1)}, ${panY.toFixed(1)}) scale(${zoomScale.toFixed(3)})`);
    }
  }

  function render() {
    const state = store.getState();
    const showMissingLinks = state.ui.showMissingLinks !== false;
    const showNonRtLinks = !!state.ui.showNonRtLinks;
    const report = evaluateHealthAndGaps(state.seedUri, state.links, state.smartInference);
    const theme: HexTheme =
      typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light'
        ? 'light'
        : 'dark';

    if (state.seedUri !== lastSeedUri) {
      lastSeedUri = state.seedUri;
      zoomScale = 1;
      panX = 0;
      panY = 0;
      manualPatternFilter = null;
    }

    if (state.activePatternId !== lastActivePatternId) {
      lastActivePatternId = state.activePatternId;
      manualPatternFilter = null;
    }

    const layout = buildHexTopologyLayout(state.seedUri, state.links, {
      showMissingLinks,
      showNonRtLinks,
      report,
      deducedPatternId: state.intakeSummary?.deducedPatternId ?? state.intakeSummary?.recommendedPatternId,
      provenanceHistory: state.provenanceHistory
    });

    if (
      manualPatternFilter &&
      manualPatternFilter !== 'NONE' &&
      !layout.activePatterns.some(p => p.patternKey === manualPatternFilter)
    ) {
      manualPatternFilter = null;
    }

    const storeHighlight =
      state.activePatternId && state.activePatternId !== 'ALL'
        ? (state.activePatternId as PatternGroupKey)
        : null;
    const effectiveHighlight: PatternGroupKey | null =
      manualPatternFilter === 'NONE' ? null : manualPatternFilter || storeHighlight;

    const totalDeclared = layout.activePatterns.reduce((sum, p) => sum + p.count, 0);

    panel.innerHTML = `
      <div class="graph-toolbar">
        <div style="display: flex; align-items: center; gap: 0.6rem; min-width: 0;">
          <span class="graph-title">RT Hex-Lace Topology</span>
          <span class="graph-stats-pill">${totalDeclared} links · ${layout.activePatterns.length} patterns</span>
        </div>
        <div class="graph-actions">
          <div class="zoom-controls" role="group" aria-label="Zoom Topology">
            <button id="btn-zoom-out" class="btn btn-icon" title="Zoom Out" aria-label="Zoom out">${iconZoomOut('', 14)}</button>
            <button id="btn-zoom-fit" class="btn btn-secondary" style="font-size: 0.7rem; padding: 0.25rem 0.45rem;" title="Reset View">${iconMaximize('', 12)} Fit</button>
            <button id="btn-zoom-in" class="btn btn-icon" title="Zoom In" aria-label="Zoom in">${iconZoomIn('', 14)}</button>
          </div>
          <button id="btn-toggle-non-rt" class="btn btn-secondary ${showNonRtLinks ? 'active' : ''}" aria-pressed="${showNonRtLinks}" style="font-size: 0.75rem; padding: 0.3rem 0.6rem;" title="Include non-RT web links (stylesheets, icons, etc.)">
            <span>Non-RT (${layout.nonRtCount})</span>
          </button>
          <button id="btn-toggle-ghost-links" class="btn btn-secondary ${showMissingLinks ? 'active' : ''}" aria-pressed="${showMissingLinks}" style="font-size: 0.75rem; padding: 0.3rem 0.65rem;" title="Project missing pattern links as ghost stations">
            ${iconNetwork('', 14)}
            <span>${showMissingLinks ? 'Hide Missing' : 'Show Missing'}</span>
          </button>
        </div>
      </div>
      <div class="graph-canvas-container" id="graph-container"></div>
      <div class="graph-legend-bar" id="graph-legend-bar">
        ${layout.activePatterns.length > 0 ? layout.activePatterns.map(pat => {
          const color = getPatternColor(pat.patternKey, theme);
          const isActive = effectiveHighlight === pat.patternKey;
          return `
            <button class="legend-family-pill ${isActive ? 'active' : ''}" data-legend-pattern="${pat.patternKey}" aria-pressed="${isActive}" title="Click to isolate ${escapeHtml(pat.rtCode)} (${escapeHtml(pat.label)})">
              <span class="legend-swatch" style="background: ${color};"></span>
              <span class="legend-name">${escapeHtml(pat.rtCode)} · ${escapeHtml(pat.headerLabel)}</span>
              <span class="legend-count tabular-numbers">${pat.count}${pat.missingCount > 0 ? `+${pat.missingCount}?` : ''}</span>
            </button>
          `;
        }).join('') : `<span class="legend-empty-hint">Enter a seed URI or prescribe relations to populate RT-Pattern zones.</span>`}
        <div class="graph-track-key" aria-label="Track status key">
          <span class="track-key-item"><i class="track-sample declared" aria-hidden="true"></i>Declared</span>
          <span class="track-key-item"><i class="track-sample inferred" aria-hidden="true"></i>Missing</span>
          <span class="track-key-item"><i class="track-sample transport" aria-hidden="true"></i>Transport</span>
        </div>
      </div>
    `;

    const container = panel.querySelector('#graph-container') as HTMLElement;
    if (!container) return;

    const tooltip = document.createElement('div');
    tooltip.className = 'graph-tooltip';
    tooltip.style.display = 'none';

    const updateTooltipPosition = (evt?: MouseEvent) => {
      if (!evt) return;
      const rect = container.getBoundingClientRect();
      tooltip.style.left = `${Math.max(8, evt.clientX - rect.left + 12)}px`;
      tooltip.style.top = `${Math.max(8, evt.clientY - rect.top + 12)}px`;
    };

    const svg = renderHexLaceGraph(
      container,
      layout,
      {
        onNodeClick: (nodeId) => {
          store.setSelectedNode(nodeId);
          const clickedNode = layout.nodes.find(n => n.id === nodeId);
          if (nodeId.startsWith('ghost-')) {
            const rel = nodeId.replace('ghost-', '');
            const activeFilter = state.activePatternId && state.activePatternId !== 'ALL' ? state.activePatternId : undefined;
            const questions = generateTriageQuestions(report, activeFilter);
            const qIdx = questions.findIndex(q => q.rel.toLowerCase() === rel.toLowerCase());
            if (qIdx >= 0) {
              store.setQuestionIndex(qIdx);
              showToast('Prescription Focused', `Navigated to question for rel="${escapeHtml(rel)}"`, 'info');
            } else {
              showToast('Missing Relation', `Prescription card opened for rel="${escapeHtml(rel)}"`, 'info');
            }
          } else if (clickedNode?.isSeed || nodeId === state.seedUri) {
            showToast('Seed Inspected', 'Inspecting root target seed resource.', 'info');
          } else {
            const relSummary = clickedNode?.incomingRels?.length
              ? clickedNode.incomingRels.join(', ')
              : state.links.find(l => l.target === nodeId || clickedNode?.allTargetUris.includes(l.target))?.rel || 'node';
            showToast('Node Inspected', `Inspecting rel="${escapeHtml(relSummary)}" in left panel.`, 'info');
          }
        },
        onNodeHover: (node, evt) => {
          if (!node) {
            tooltip.style.display = 'none';
            return;
          }
          const relHeading = node.isSeed
            ? 'SEED INTERCHANGE HUB'
            : node.incomingRels.length > 0
              ? `rel=${node.incomingRels.join(', ')}`
              : node.rel || node.stationType;
          const aliasNote = node.allTargetUris.length > 1 ? `+${node.allTargetUris.length - 1} merged alias URI(s)` : '';
          tooltip.innerHTML = `
            <div class="tooltip-rel">${escapeHtml(relHeading)}</div>
            <div class="tooltip-uri">${escapeHtml(node.fullUri)}</div>
            ${aliasNote ? `<div class="tooltip-meta">${escapeHtml(aliasNote)}</div>` : ''}
            ${node.provenance ? `<div class="tooltip-meta">Provenance: ${escapeHtml(node.provenance)}</div>` : ''}
          `;
          tooltip.style.display = 'block';
          updateTooltipPosition(evt);
        },
        onEdgeHover: (edge, evt) => {
          if (!edge) {
            tooltip.style.display = 'none';
            return;
          }
          tooltip.innerHTML = `
            <div class="tooltip-rel">rel="${escapeHtml(edge.rel)}"</div>
            <div class="tooltip-uri">${escapeHtml(edge.target)}</div>
            ${edge.linkType ? `<div class="tooltip-meta">type: ${escapeHtml(edge.linkType)}</div>` : ''}
          `;
          tooltip.style.display = 'block';
          updateTooltipPosition(evt);
        }
      },
      {
        theme,
        selectedNodeId: state.ui.selectedNodeId,
        highlightedPatternKey: effectiveHighlight
      }
    );

    container.appendChild(tooltip);
    svg.style.cursor = 'grab';
    applyViewportTransform(svg);

    // Pan & Zoom handlers
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let originPanX = 0;
    let originPanY = 0;

    svg.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.graph-node')) return;
      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      originPanX = panX;
      originPanY = panY;
      svg.style.cursor = 'grabbing';
    });

    svg.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      panX = originPanX + (e.clientX - dragStartX);
      panY = originPanY + (e.clientY - dragStartY);
      applyViewportTransform(svg);
    });

    const endDrag = () => {
      dragging = false;
      svg.style.cursor = 'grab';
    };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointerleave', endDrag);

    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        zoomScale = Math.min(3.0, Math.max(0.4, zoomScale * factor));
        applyViewportTransform(svg);
      },
      { passive: false }
    );

    panel.querySelector('#btn-zoom-in')?.addEventListener('click', () => {
      zoomScale = Math.min(3.0, zoomScale * 1.2);
      applyViewportTransform(svg);
    });
    panel.querySelector('#btn-zoom-out')?.addEventListener('click', () => {
      zoomScale = Math.max(0.4, zoomScale / 1.2);
      applyViewportTransform(svg);
    });
    panel.querySelector('#btn-zoom-fit')?.addEventListener('click', () => {
      zoomScale = 1;
      panX = 0;
      panY = 0;
      applyViewportTransform(svg);
    });

    panel.querySelector('#btn-toggle-non-rt')?.addEventListener('click', () => {
      store.setShowNonRtLinks(!showNonRtLinks);
    });

    panel.querySelector('#btn-toggle-ghost-links')?.addEventListener('click', () => {
      const next = !showMissingLinks;
      store.setShowMissingLinks(next);
      showToast(
        'Topology Projections',
        next ? 'Projecting missing pattern relations as ghost nodes.' : 'Showing discovered relations only.',
        'info'
      );
    });

    panel.querySelectorAll('.legend-family-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const pk = pill.getAttribute('data-legend-pattern') as PatternGroupKey | null;
        if (!pk) return;
        manualPatternFilter = effectiveHighlight === pk ? (storeHighlight ? 'NONE' : null) : pk;
        pendingFocusPattern = pk;
        render();
      });
    });

    if (pendingFocusPattern) {
      const target = panel.querySelector(`[data-legend-pattern="${pendingFocusPattern}"]`) as HTMLElement | null;
      pendingFocusPattern = null;
      target?.focus();
    }
  }

  subscribeTheme(render);
  store.subscribe(render);
  render();
  return panel;
}
