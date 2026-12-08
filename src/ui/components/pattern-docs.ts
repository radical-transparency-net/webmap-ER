import {
  RT_ALL_PATTERNS,
  RT_CHANNELS,
  RTPatternDef,
  getPatternById,
  searchPatterns
} from '../../core/rt/patterns';
import { iconBookOpen, iconClose, iconCopy, iconExternalLink, iconSearch } from '../icons';
import { showToast } from './toast';

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const QUICK_FILTER_CHIPS = [
  'All',
  'profile',
  'describedby',
  'cite-as',
  'alternate',
  'service-desc',
  'sitemap',
  'linkset',
  'latest-version',
  'sidecar'
];

export function renderInlinePatternGuide(
  container: HTMLElement,
  options: { onOpenModal: (patternId?: string) => void }
): void {
  let query = '';

  function update() {
    const matches = searchPatterns(query, RT_ALL_PATTERNS);
    container.innerHTML = `
      <div class="inline-pattern-guide">
        <div class="pattern-guide-header">
          <div>
            <span class="hud-label" style="margin-bottom: 0.15rem;">RADICAL TRANSPARENCY PATTERN GUIDE (RT-P01 – RT-P10)</span>
            <p class="pattern-guide-subtitle">Search patterns by relation, RFC, or use case before inspecting a URI.</p>
          </div>
          <a href="${RT_CHANNELS.patterns}" target="_blank" rel="noopener noreferrer" class="hud-standard-link">
            <span>All Patterns on radical-transparency.net</span>
            ${iconExternalLink('', 12)}
          </a>
        </div>

        <div class="pattern-guide-search-row">
          <div class="terminal-input-group" style="flex: 1;">
            <span class="protocol-badge">${iconSearch('', 14)}</span>
            <input
              type="text"
              id="pattern-guide-search"
              class="form-control-bare"
              placeholder="Search patterns by keyword, relation (cite-as, alternate, linkset), or RFC..."
              value="${escapeHtml(query)}"
              aria-label="Search Radical Transparency patterns"
            />
          </div>
        </div>

        <div class="pattern-filter-chips">
          ${QUICK_FILTER_CHIPS.map(chip => {
            const isAll = chip === 'All';
            const active = (isAll && query.trim() === '') || (!isAll && query.trim().toLowerCase() === chip);
            return `<button class="pattern-filter-chip ${active ? 'active' : ''}" data-filter-chip="${isAll ? '' : chip}">${escapeHtml(chip)}</button>`;
          }).join('')}
        </div>

        ${matches.length > 0 ? `
          <div class="pattern-guide-grid">
            ${matches.map(p => `
              <article class="pattern-guide-card ${p.referenceOnly ? 'is-reference-only' : ''}" data-pattern-code="${p.rtCode}">
                <div class="pattern-guide-card-top">
                  <span class="pattern-code-pill">${p.rtCode}</span>
                  ${p.referenceOnly ? '<span class="pattern-ref-pill">Reference Only</span>' : ''}
                </div>
                <h4 class="pattern-guide-card-title">${escapeHtml(p.name)}</h4>
                <p class="pattern-guide-card-desc">${escapeHtml(p.summary)}</p>
                <div class="pattern-guide-rels">
                  ${p.requiredRelations.map(r => `<code class="rel-chip">${escapeHtml(r)}</code>`).join('')}
                </div>
                <div class="pattern-guide-card-actions">
                  <button class="btn btn-secondary btn-open-pattern-detail" data-pattern-id="${p.rtCode}" style="font-size: 0.72rem; padding: 0.25rem 0.55rem;">
                    ${iconBookOpen('', 13)}
                    <span>View Details</span>
                  </button>
                  <a href="${p.docUrl}" target="_blank" rel="noopener noreferrer" class="pattern-ext-link">
                    <span>radical-transparency.net</span>
                    ${iconExternalLink('', 12)}
                  </a>
                </div>
              </article>
            `).join('')}
          </div>
        ` : `
          <div class="pattern-guide-empty">
            <p>No patterns match "${escapeHtml(query)}".</p>
            <button id="btn-clear-pattern-search" class="btn btn-secondary">Clear Search</button>
          </div>
        `}

        <div class="rt-channels-bar">
          <span class="hud-sub-label" style="margin-bottom: 0;">RADICAL TRANSPARENCY CHANNELS:</span>
          <a href="${RT_CHANNELS.patterns}" target="_blank" rel="noopener noreferrer">Patterns</a>
          <a href="${RT_CHANNELS.semanticAssets}" target="_blank" rel="noopener noreferrer">Semantic Assets</a>
          <a href="${RT_CHANNELS.tools}" target="_blank" rel="noopener noreferrer">Tools</a>
          <a href="${RT_CHANNELS.community}" target="_blank" rel="noopener noreferrer">Community</a>
        </div>
      </div>
    `;

    const inputEl = container.querySelector('#pattern-guide-search') as HTMLInputElement | null;
    inputEl?.addEventListener('input', () => {
      const caret = inputEl.selectionStart ?? inputEl.value.length;
      query = inputEl.value;
      update();
      const nextInput = container.querySelector('#pattern-guide-search') as HTMLInputElement | null;
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(caret, caret);
      }
    });

    container.querySelectorAll('.pattern-filter-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        query = btn.getAttribute('data-filter-chip') || '';
        update();
      });
    });

    container.querySelector('#btn-clear-pattern-search')?.addEventListener('click', () => {
      query = '';
      update();
    });

    container.querySelectorAll('.btn-open-pattern-detail').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-pattern-id') || undefined;
        options.onOpenModal(pid);
      });
    });
  }

  update();
}

export function createPatternDocsModal(onClose: () => void, initialPatternId?: string): HTMLElement {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Radical Transparency Pattern Reference');

  let query = '';
  let selected: RTPatternDef = (initialPatternId ? getPatternById(initialPatternId) : undefined) || RT_ALL_PATTERNS[0];

  const onKeyDown = (e: KeyboardEvent) => {
    if (!backdrop.isConnected) {
      cleanup();
      return;
    }
    if (e.key === 'Escape') {
      cleanup();
      onClose();
    }
  };
  function cleanup() {
    window.removeEventListener('keydown', onKeyDown);
  }
  (backdrop as HTMLElement & { __cleanup?: () => void }).__cleanup = cleanup;
  window.addEventListener('keydown', onKeyDown);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      cleanup();
      onClose();
    }
  });

  function render() {
    const matches = searchPatterns(query, RT_ALL_PATTERNS);
    if (matches.length > 0 && !matches.some(m => m.rtCode === selected.rtCode)) {
      selected = matches[0];
    }

    backdrop.innerHTML = `
      <div class="modal-dialog pattern-docs-dialog" style="max-width: 960px;">
        <div class="modal-header">
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            ${iconBookOpen('', 18)}
            <h2 style="font-size: 1.05rem; font-weight: 700; margin: 0;">Radical Transparency Pattern Reference</h2>
          </div>
          <button id="btn-pattern-docs-close" class="btn btn-icon" aria-label="Close pattern reference">${iconClose('', 18)}</button>
        </div>

        <div class="pattern-docs-body">
          <aside class="pattern-docs-sidebar">
            <div class="terminal-input-group" style="margin-bottom: 0.65rem;">
              <span class="protocol-badge">${iconSearch('', 14)}</span>
              <input
                type="text"
                id="pattern-modal-search"
                class="form-control-bare"
                placeholder="Filter RT-P01–RT-P10..."
                value="${escapeHtml(query)}"
                aria-label="Filter pattern list"
              />
            </div>
            <div class="pattern-docs-nav">
              ${matches.length > 0 ? matches.map(p => `
                <button
                  class="pattern-docs-nav-item ${p.rtCode === selected.rtCode ? 'active' : ''}"
                  data-pattern-code="${p.rtCode}"
                >
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.35rem;">
                    <strong>${p.rtCode}</strong>
                    ${p.referenceOnly ? '<span class="pattern-ref-pill">Ref</span>' : ''}
                  </div>
                  <span class="nav-item-name">${escapeHtml(p.name)}</span>
                </button>
              `).join('') : `
                <div style="padding: 0.75rem; font-size: 0.8rem; color: var(--text-secondary);">
                  No matches. <button id="btn-modal-clear-search" class="btn btn-secondary" style="margin-top: 0.4rem;">Clear</button>
                </div>
              `}
            </div>
          </aside>

          <section class="pattern-docs-detail">
            <div class="pattern-detail-header">
              <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                <span class="pattern-code-pill">${selected.rtCode}</span>
                ${selected.referenceOnly ? '<span class="pattern-ref-pill">Reference Only</span>' : `<span class="hud-condition-badge status-healthy">GRMP ${selected.id}</span>`}
              </div>
              <h3 style="font-size: 1.15rem; font-weight: 700; margin: 0.4rem 0 0.25rem 0;">${escapeHtml(selected.name)}</h3>
              <p style="font-size: 0.875rem; color: var(--text-secondary); margin: 0;">${escapeHtml(selected.summary)}</p>
            </div>

            ${selected.cautionNote ? `
              <div class="pattern-caution-banner">${escapeHtml(selected.cautionNote)}</div>
            ` : ''}

            <div class="pattern-detail-section">
              <span class="hud-sub-label">GOAL</span>
              <p>${escapeHtml(selected.goal)}</p>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">MOTIVATION</span>
              <p>${escapeHtml(selected.motivation)}</p>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">WHEN TO USE</span>
              <ul class="pattern-when-list">
                ${selected.whenToUse.map(w => `<li>${escapeHtml(w)}</li>`).join('')}
              </ul>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">LINK RELATIONS</span>
              <div class="pattern-guide-rels">
                ${selected.requiredRelations.map(r => `<code class="rel-chip rel-req">${escapeHtml(r)} (REQ)</code>`).join('')}
                ${selected.recommendedRelations.map(r => `<code class="rel-chip">${escapeHtml(r)} (REC)</code>`).join('')}
              </div>
            </div>

            <div class="pattern-detail-section">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span class="hud-sub-label">${escapeHtml(selected.encodingTitle)}</span>
                <button id="btn-copy-pattern-snippet" class="btn btn-secondary" style="font-size: 0.72rem; padding: 0.2rem 0.5rem;">
                  ${iconCopy('', 12)}
                  <span>Copy Snippet</span>
                </button>
              </div>
              <pre class="code-preview"><code>${escapeHtml(selected.encodingSnippet)}</code></pre>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">RELATED PATTERNS</span>
              <div class="pattern-guide-rels">
                ${selected.relatedPatterns.map(code => `
                  <button class="btn btn-secondary btn-related-pattern" data-pattern-code="${code}" style="font-size: 0.72rem; padding: 0.2rem 0.5rem;">${code}</button>
                `).join('')}
              </div>
            </div>

            <div class="pattern-detail-section">
              <span class="hud-sub-label">STANDARDS &amp; AUTHORITATIVE CHANNELS</span>
              <div class="hud-standards-list" style="margin-bottom: 0.75rem;">
                ${selected.standards.map(s => `
                  <a href="${s.url}" target="_blank" rel="noopener noreferrer" class="hud-standard-link">
                    <span>${escapeHtml(s.label)}</span>
                    <span class="ext-icon">↗</span>
                  </a>
                `).join('')}
              </div>
              <div class="pattern-portal-links">
                <a href="${selected.docUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-portal-doc">
                  <span>Open ${selected.rtCode} on radical-transparency.net</span>
                  ${iconExternalLink('', 13)}
                </a>
                <a href="${selected.respecUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
                  <span>Formal ReSpec Section</span>
                  ${iconExternalLink('', 13)}
                </a>
                <a href="${selected.specSourceUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
                  <span>Spec Source</span>
                  ${iconExternalLink('', 13)}
                </a>
              </div>
            </div>
          </section>
        </div>

        <div class="modal-footer rt-channels-bar" style="padding: 0.75rem 1.25rem; border-top: 1px solid var(--border-subtle);">
          <span class="hud-sub-label" style="margin-bottom: 0;">RADICAL TRANSPARENCY NETWORK:</span>
          <a href="${RT_CHANNELS.home}" target="_blank" rel="noopener noreferrer">Home</a>
          <a href="${RT_CHANNELS.patterns}" target="_blank" rel="noopener noreferrer">Patterns</a>
          <a href="${RT_CHANNELS.semanticAssets}" target="_blank" rel="noopener noreferrer">Semantic Assets</a>
          <a href="${RT_CHANNELS.tools}" target="_blank" rel="noopener noreferrer">Tools</a>
          <a href="${RT_CHANNELS.community}" target="_blank" rel="noopener noreferrer">Community</a>
        </div>
      </div>
    `;

    backdrop.querySelector('#btn-pattern-docs-close')?.addEventListener('click', () => {
      cleanup();
      onClose();
    });

    const searchInput = backdrop.querySelector('#pattern-modal-search') as HTMLInputElement | null;
    searchInput?.addEventListener('input', () => {
      const caret = searchInput.selectionStart ?? searchInput.value.length;
      query = searchInput.value;
      render();
      const next = backdrop.querySelector('#pattern-modal-search') as HTMLInputElement | null;
      if (next) {
        next.focus();
        next.setSelectionRange(caret, caret);
      }
    });

    backdrop.querySelector('#btn-modal-clear-search')?.addEventListener('click', () => {
      query = '';
      render();
    });

    backdrop.querySelectorAll('.pattern-docs-nav-item, .btn-related-pattern').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-pattern-code');
        const target = code ? getPatternById(code) : undefined;
        if (target) {
          selected = target;
          render();
        }
      });
    });

    backdrop.querySelector('#btn-copy-pattern-snippet')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(selected.encodingSnippet)?.catch(() => {});
      showToast('Snippet Copied', `Copied ${selected.rtCode} example snippet.`, 'success');
    });
  }

  render();
  return backdrop;
}
