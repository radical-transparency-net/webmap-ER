// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderInlinePatternGuide, createPatternDocsModal } from '../src/ui/components/pattern-docs';

describe('Searchable Pattern Documentation UI', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('renders inline pattern guide with all 10 RT patterns and filters live by search query', () => {
    const container = document.createElement('div');
    const onOpenModal = vi.fn();
    renderInlinePatternGuide(container, { onOpenModal });

    expect(container.querySelectorAll('.pattern-guide-card').length).toBe(10);
    expect(container.textContent).toContain('RT-P10');
    expect(container.textContent).toContain('Reference Only');

    const input = container.querySelector('#pattern-guide-search') as HTMLInputElement;
    input.value = 'sitemap';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    const filteredCards = container.querySelectorAll('.pattern-guide-card');
    expect(filteredCards.length).toBeGreaterThanOrEqual(1);
    expect(filteredCards.length).toBeLessThan(10);
    expect(container.textContent).toContain('RT-P06');

    const detailBtn = container.querySelector('.btn-open-pattern-detail') as HTMLButtonElement;
    detailBtn.click();
    expect(onOpenModal).toHaveBeenCalled();
  });

  it('supports quick filter chips and empty-state clear search in inline pattern guide', () => {
    const container = document.createElement('div');
    renderInlinePatternGuide(container, { onOpenModal: vi.fn() });

    const citeAsChip = container.querySelector('.pattern-filter-chip[data-filter-chip="cite-as"]') as HTMLButtonElement;
    citeAsChip.click();
    const filteredCards = container.querySelectorAll('.pattern-guide-card');
    expect(filteredCards.length).toBeGreaterThanOrEqual(1);
    expect(filteredCards.length).toBeLessThan(10);
    expect(container.textContent).toContain('RT-P04');

    const input = container.querySelector('#pattern-guide-search') as HTMLInputElement;
    input.value = 'zzzz-no-such-pattern-xyz';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(container.querySelectorAll('.pattern-guide-card').length).toBe(0);

    const clearBtn = container.querySelector('#btn-clear-pattern-search') as HTMLButtonElement;
    expect(clearBtn).not.toBeNull();
    clearBtn.click();
    expect(container.querySelectorAll('.pattern-guide-card').length).toBe(10);
  });

  it('renders Pattern Docs modal with goal, motivation, snippet, related pattern jump, and radical-transparency.net links', () => {
    const onClose = vi.fn();
    const modal = createPatternDocsModal(onClose, 'PT-04');

    expect(modal.getAttribute('role')).toBe('dialog');
    expect(modal.getAttribute('aria-modal')).toBe('true');
    expect(modal.textContent).toContain('RT-P04');
    expect(modal.textContent).toContain('No Landing (Intermediate) Page Solution');
    const portalLink = modal.querySelector('a.btn-portal-doc') as HTMLAnchorElement;
    expect(portalLink.getAttribute('href')).toBe('https://radical-transparency.net/#/patterns/rt-p04');

    // Jump to RT-P10 via sidebar
    const p10Item = modal.querySelector('.pattern-docs-nav-item[data-pattern-code="RT-P10"]') as HTMLButtonElement;
    p10Item.click();
    expect(modal.textContent).toContain('Detached Local Storage');
    expect(modal.querySelector('.pattern-caution-banner')).not.toBeNull();

    // Jump via related pattern button
    const relatedP01 = modal.querySelector('.btn-related-pattern[data-pattern-code="RT-P01"]') as HTMLButtonElement;
    relatedP01.click();
    expect(modal.textContent).toContain('Profile Conformity Declarations');
  });

  it('filters modal sidebar, copies snippet, and closes on close button, backdrop click, or Escape', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    const onClose = vi.fn();
    const modal = createPatternDocsModal(onClose, 'PT-01');
    document.body.appendChild(modal);

    const modalSearch = modal.querySelector('#pattern-modal-search') as HTMLInputElement;
    modalSearch.value = 'sidecar';
    modalSearch.dispatchEvent(new Event('input', { bubbles: true }));
    expect(modal.querySelectorAll('.pattern-docs-nav-item').length).toBe(1);
    expect(modal.textContent).toContain('RT-P10');

    const copyBtn = modal.querySelector('#btn-copy-pattern-snippet') as HTMLButtonElement;
    copyBtn.click();
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).toContain('Snippet Copied');

    const closeBtn = modal.querySelector('#btn-pattern-docs-close') as HTMLButtonElement;
    closeBtn.click();
    expect(onClose).toHaveBeenCalledTimes(1);
    modal.remove();

    // Re-create to verify Escape key (when mounted) and backdrop click
    const onClose2 = vi.fn();
    const modal2 = createPatternDocsModal(onClose2);
    document.body.appendChild(modal2);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose2).toHaveBeenCalledTimes(1);
    modal2.remove();

    // Detached modal must ignore Escape and detach its listener
    const onCloseDetached = vi.fn();
    createPatternDocsModal(onCloseDetached);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onCloseDetached).not.toHaveBeenCalled();

    const onClose3 = vi.fn();
    const modal3 = createPatternDocsModal(onClose3);
    modal3.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClose3).toHaveBeenCalledTimes(1);
  });
});
