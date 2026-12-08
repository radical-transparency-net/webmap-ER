// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { AppStore } from '../src/core/state/store';
import { initLayout } from '../src/ui/layout';

describe('UI Layout & View Mode Switching', () => {
  it('should initialize split-pane layout and apply view mode classes', () => {
    const container = document.createElement('div');
    const store = new AppStore();
    initLayout(container, store);

    expect(container.querySelector('.split-container')).toBeDefined();
    store.setViewMode('extended-triage');
    expect(container.querySelector('.split-container')?.classList.contains('mode-extended-triage')).toBe(true);
  });

  it('should open Pattern Reference modal when #btn-pattern-docs is clicked in layout', () => {
    const container = document.createElement('div');
    const store = new AppStore();
    initLayout(container, store);

    const docsBtn = container.querySelector('#btn-pattern-docs') as HTMLButtonElement | null;
    expect(docsBtn).not.toBeNull();
    docsBtn?.click();

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('RT-P01');
  });

  it('should not let a replaced SpotlightTour or PatternDocsModal close a newly opened modal on Escape', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    try {
      const store = new AppStore();
      initLayout(container, store);

      // 1. Open SpotlightTour, then replace it with ExportModal
      const tutorialBtn = container.querySelector('#btn-tutorial') as HTMLButtonElement;
      const exportBtn = container.querySelector('#btn-export') as HTMLButtonElement;
      expect(tutorialBtn).not.toBeNull();
      expect(exportBtn).not.toBeNull();

      tutorialBtn.click();
      expect(container.querySelector('.spotlight-tour-overlay')).not.toBeNull();

      exportBtn.click();
      expect(container.querySelector('.spotlight-tour-overlay')).toBeNull();
      expect(container.querySelector('#modal-title')?.textContent).toContain('Remediation Artifacts');

      // Dispatch Escape on window: detached SpotlightTour must NOT close ExportModal
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(container.querySelector('#active-modal')).not.toBeNull();
      expect(container.querySelector('#modal-title')?.textContent).toContain('Remediation Artifacts');

      // Clicking close on ExportModal should close it cleanly
      const exportCloseBtn = container.querySelector('#modal-close-btn') as HTMLButtonElement;
      exportCloseBtn.click();
      expect(container.querySelector('#active-modal')).toBeNull();

      // 2. Open PatternDocsModal, then replace it with ExportModal
      const docsBtn = container.querySelector('#btn-pattern-docs') as HTMLButtonElement;
      docsBtn.click();
      expect(container.querySelector('.pattern-docs-dialog')).not.toBeNull();

      exportBtn.click();
      expect(container.querySelector('.pattern-docs-dialog')).toBeNull();
      expect(container.querySelector('#modal-title')?.textContent).toContain('Remediation Artifacts');

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(container.querySelector('#active-modal')).not.toBeNull();
      expect(container.querySelector('#modal-title')?.textContent).toContain('Remediation Artifacts');

      (container.querySelector('#modal-close-btn') as HTMLButtonElement).click();
      expect(container.querySelector('#active-modal')).toBeNull();
    } finally {
      container.remove();
    }
  });
});
