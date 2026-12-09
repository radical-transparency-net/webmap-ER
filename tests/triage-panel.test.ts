// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { AppStore } from '../src/core/state/store';
import { createTriagePanel } from '../src/ui/components/triage-panel';

describe('Triage Panel Telemetry HUD & Questionnaire', () => {
  it('should render the Telemetry HUD with score meter and no emojis when seed URI is provided', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    const panel = createTriagePanel(store);

    expect(panel.querySelector('.telemetry-hud')).not.toBeNull();
    expect(panel.querySelector('.hud-score-value')).not.toBeNull();
    expect(panel.querySelector('.hud-meter-bar')).not.toBeNull();
    
    // Check no emojis in panel
    expect(panel.innerHTML).not.toContain('💡');
    expect(panel.innerHTML).not.toContain('🎉');
    expect(panel.innerHTML).not.toContain('←');
    expect(panel.innerHTML).not.toContain('Next →');
    expect(panel.innerHTML).not.toContain('↶');
  });

  it('should highlight seed URI on top and hide Telemetry HUD and Pattern Matrix when no seed URI is provided', () => {
    const store = new AppStore();
    const panel = createTriagePanel(store);

    // Target Seed Resource URI input must be on top and highlighted
    const highlightedSeedCard = panel.querySelector('.seed-card.highlighted');
    expect(highlightedSeedCard).not.toBeNull();
    expect(panel.firstElementChild?.classList.contains('seed-card')).toBe(true);

    // Global vital sign score HUD and pattern strip must be hidden
    expect(panel.querySelector('.telemetry-hud')).toBeNull();
    expect(panel.querySelector('.pattern-matrix-strip')).toBeNull();

    // No questionnaire card because there is no URI yet
    expect(panel.querySelector('.question-card')).toBeNull();

    // Intake Hero card should be rendered directly below with searchable Pattern Guide and NO sample presets
    const heroCard = panel.querySelector('.intake-hero-card');
    expect(heroCard).not.toBeNull();
    expect(heroCard?.textContent).toContain('Target Seed Resource Required');
    expect(heroCard?.querySelectorAll('.btn-preset-card').length).toBe(0);
    expect(heroCard?.querySelector('#pattern-guide-search')).not.toBeNull();
    expect(heroCard?.querySelectorAll('.pattern-guide-card').length).toBe(10);
  });

  it('should render clickable standards specifications for the active pattern when seed URI is provided', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.setActivePatternId('PT-01');
    const panel = createTriagePanel(store);

    const standardLinks = panel.querySelectorAll('a.hud-standard-link');
    expect(standardLinks.length).toBeGreaterThan(0);
    const rfc6906 = Array.from(standardLinks).find(l => l.textContent?.includes('RFC 6906'));
    expect(rfc6906).toBeDefined();
    expect(rfc6906?.getAttribute('href')).toContain('datatracker.ietf.org');
    expect(rfc6906?.getAttribute('target')).toBe('_blank');
  });

  it('should render clinical guidance and question card when seed URI is provided', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    const panel = createTriagePanel(store);

    expect(panel.querySelector('.question-card')).not.toBeNull();
    expect(panel.querySelector('.clinical-guidance-panel')).not.toBeNull();
    expect(panel.querySelector('.guidance-icon svg')).not.toBeNull();
  });

  it('should display concrete missing relation chips with pattern attribution', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.setActivePatternId('PT-01');
    const panel = createTriagePanel(store);

    // In PT-01, profile is required and missing
    const missingReqChips = panel.querySelectorAll('.hud-rel-chip.missing-req');
    expect(missingReqChips.length).toBeGreaterThan(0);
    expect(panel.textContent).toContain('profile');
    expect(panel.textContent).toContain('REQUIRED');
  });

  it('should render the Node Inspector card when a discovered link node is selected and allow closing it', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'profile', 'https://w3id.org/ro/crate/1.1', 'HUMAN', 'RO-Crate spec');
    const panel = createTriagePanel(store);

    // Initially questionnaire is shown
    expect(panel.querySelector('.node-inspector-card')).toBeNull();

    // Select the node
    store.setSelectedNode('https://w3id.org/ro/crate/1.1');
    expect(panel.querySelector('.node-inspector-card')).not.toBeNull();
    expect(panel.textContent).toContain('Inspected Node: rel="profile"');
    expect(panel.textContent).toContain('https://w3id.org/ro/crate/1.1');

    // Click Back to Questionnaire
    const backBtn = panel.querySelector('#btn-inspector-close') as HTMLElement;
    expect(backBtn).not.toBeNull();
    backBtn.click();

    expect(store.getState().ui.selectedNodeId).toBeNull();
    expect(panel.querySelector('.node-inspector-card')).toBeNull();
  });

  it('should allow skipping questions in the questionnaire queue without error', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    const panel = createTriagePanel(store);

    const initialIdx = store.getState().ui.activeQuestionIndex;
    const skipBtn = panel.querySelector('#btn-skip-q') as HTMLElement;
    expect(skipBtn).not.toBeNull();

    skipBtn.click();
    expect(store.getState().ui.activeQuestionIndex).toBe(initialIdx + 1);
  });

  it('should navigate to question without closing Provenance Review Matrix accordion and scroll down', () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.setActivePatternId('PT-04');
    store.toggleIntakeReview(true);
    const panel = createTriagePanel(store);

    expect(panel.querySelector('.provenance-review-matrix')).not.toBeNull();
    const relBtn = panel.querySelector('.btn-goto-rel[data-rel="describedby"]') as HTMLElement;
    expect(relBtn).not.toBeNull();

    relBtn.click();
    // Accordion must NOT close; showIntakeReview remains true
    expect(store.getState().ui.showIntakeReview).toBe(true);
    expect(panel.querySelector('.provenance-review-matrix')).not.toBeNull();
    expect(store.getState().ui.selectedNodeId).toBe('ghost-describedby');

    const questionCard = panel.querySelector('#active-question-card, .question-card') as HTMLElement;
    expect(questionCard).not.toBeNull();
    expect(questionCard.getAttribute('data-question-rel')).toBe('describedby');
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });

    // Also test clicking interactive row directly for cite-as
    const citeRow = panel.querySelector('.provenance-row-interactive[data-rel="cite-as"]') as HTMLElement;
    expect(citeRow).not.toBeNull();
    citeRow.click();

    expect(store.getState().ui.showIntakeReview).toBe(true);
    expect(store.getState().ui.selectedNodeId).toBe('ghost-cite-as');
    const updatedCard = panel.querySelector('#active-question-card, .question-card') as HTMLElement;
    expect(updatedCard.getAttribute('data-question-rel')).toBe('cite-as');
    expect(scrollSpy).toHaveBeenCalledTimes(2);
  });

  it('should wire #btn-hud-pattern-docs and include active pattern docUrl in .hud-standards-list', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.setActivePatternId('PT-01');
    const onOpenDocs = vi.fn();
    const panel = createTriagePanel(store, onOpenDocs);

    const hudDocsBtn = panel.querySelector('#btn-hud-pattern-docs') as HTMLButtonElement | null;
    expect(hudDocsBtn).not.toBeNull();
    hudDocsBtn?.click();
    expect(onOpenDocs).toHaveBeenCalledWith('PT-01');

    const standardsList = panel.querySelector('.hud-standards-list');
    const rtDocLink = standardsList?.querySelector('a[href="https://radical-transparency.net/#/patterns/rt-p01"]');
    expect(rtDocLink).not.toBeNull();
    expect(rtDocLink?.textContent).toContain('RT-P01 on radical-transparency.net');
  });

  it('should wire inline .btn-open-pattern-detail in empty state to open Pattern Docs for that pattern', () => {
    const store = new AppStore();
    const onOpenDocs = vi.fn();
    const panel = createTriagePanel(store, onOpenDocs);

    const detailBtn = panel.querySelector('.btn-open-pattern-detail[data-pattern-id="RT-P04"]') as HTMLButtonElement | null;
    expect(detailBtn).not.toBeNull();
    detailBtn?.click();
    expect(onOpenDocs).toHaveBeenCalledWith('RT-P04');
  });

  it('should update selected link target in place via #btn-inspector-save without losing sibling links sharing the same rel', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.answerQuestionWithProvenance('q1', 'describedby', 'https://example.org/meta-a.jsonld', 'HUMAN');
    store.answerQuestionWithProvenance('q2', 'describedby', 'https://example.org/meta-b.ttl', 'HUMAN');
    const panel = createTriagePanel(store);

    store.setSelectedNode('https://example.org/meta-a.jsonld');
    const input = panel.querySelector('#inspector-uri-input') as HTMLInputElement | null;
    const saveBtn = panel.querySelector('#btn-inspector-save') as HTMLButtonElement | null;
    expect(input).not.toBeNull();
    expect(saveBtn).not.toBeNull();

    if (input) input.value = 'https://example.org/meta-a-updated.jsonld';
    saveBtn?.click();

    const links = store.getState().links;
    expect(links.filter(l => l.rel === 'describedby').length).toBe(2);
    expect(links.some(l => l.target === 'https://example.org/meta-a-updated.jsonld')).toBe(true);
    expect(links.some(l => l.target === 'https://example.org/meta-b.ttl')).toBe(true);
    expect(links.some(l => l.target === 'https://example.org/meta-a.jsonld')).toBe(false);
  });

  it('should display rtCode in #btn-apply-and-sync toast rather than PT-XX', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.setActivePatternId('PT-04');
    store.toggleIntakeReview(true);
    const panel = createTriagePanel(store);

    const syncBtn = panel.querySelector('#btn-apply-and-sync') as HTMLButtonElement | null;
    expect(syncBtn).not.toBeNull();
    syncBtn?.click();

    const toasts = Array.from(document.body.querySelectorAll('.toast-desc')).map(el => el.textContent || '');
    expect(toasts.some(t => t.includes('RT-P04') && !t.includes('PT-04'))).toBe(true);
  });

  it('should display RT-P01 (and not PT-01) in active Question Card title/text when PT-01 is active', () => {
    const store = new AppStore();
    store.setSeedUri('https://example.org/dataset');
    store.setActivePatternId('PT-01');
    const panel = createTriagePanel(store);

    const card = panel.querySelector('#active-question-card, .question-card');
    expect(card).not.toBeNull();
    expect(card?.querySelector('.card-title')?.textContent).toContain('RT-P01');
    expect(card?.textContent).not.toMatch(/\bPT-0[1-9]\b/);
  });

  it('should preserve Link header metadata and ingest sitemap signposting links during runDiagnosisForUri', async () => {
    const seedUrl = 'https://example.org/datasets/marine-1';
    const fetchSpy = vi.spyOn(window, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url === seedUrl) {
        return new Response('<html></html>', {
          status: 200,
          headers: {
            'content-type': 'text/html',
            'Link': '<https://example.org/meta/marine-1.jsonld>; rel="describedby"; type="application/ld+json"; profile="https://w3id.org/ro/crate/1.1"'
          }
        });
      }
      if (url === 'https://example.org/robots.txt') {
        return new Response('User-agent: *\nSitemap: https://example.org/sitemap.xml\n', {
          status: 200,
          headers: { 'content-type': 'text/plain' }
        });
      }
      if (url === 'https://example.org/sitemap.xml') {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>
           <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
             <url>
               <loc>${seedUrl}</loc>
               <xhtml:link rel="item" href="https://example.org/datasets/marine-1/part.csv" type="text/csv" />
             </url>
           </urlset>`,
          { status: 200, headers: { 'content-type': 'application/xml' } }
        );
      }
      return new Response('', { status: 404 });
    });

    try {
      const store = new AppStore();
      const panel = createTriagePanel(store);
      const seedInput = panel.querySelector('#seed-uri-input') as HTMLInputElement;
      seedInput.value = seedUrl;
      const extractBtn = panel.querySelector('#btn-extract') as HTMLButtonElement;
      extractBtn.click();

      await vi.waitFor(() => {
        const links = store.getState().links;
        expect(links.some(l => l.target === 'https://example.org/meta/marine-1.jsonld')).toBe(true);
        expect(links.some(l => l.target === 'https://example.org/datasets/marine-1/part.csv')).toBe(true);
      });

      const links = store.getState().links;
      const headerLink = links.find(l => l.target === 'https://example.org/meta/marine-1.jsonld');
      expect(headerLink?.source).toBe('link-header');
      expect(headerLink?.type).toBe('application/ld+json');
      expect(headerLink?.profile).toBe('https://w3id.org/ro/crate/1.1');

      const sitemapLink = links.find(l => l.target === 'https://example.org/datasets/marine-1/part.csv');
      expect(sitemapLink?.rel).toBe('item');
      expect(sitemapLink?.source).toBe('sitemap-xml');
      expect(sitemapLink?.type).toBe('text/csv');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('should display all incoming rel badges and merged alias URIs in Node Inspector and update both on #btn-inspector-save', () => {
    const store = new AppStore();
    store.setSeedUri('https://vliz.be/arms-mbon');
    store.answerQuestionWithProvenance('q1', 'alternate', 'http://vliz.be/arms-mbon.jsonld/', 'AUTO_LINK_HEADER');
    store.answerQuestionWithProvenance('q2', 'describedby', 'https://vliz.be/arms-mbon.jsonld', 'AUTO_HTML_LINK');
    store.answerQuestionWithProvenance('q3', 'alternate', 'https://vliz.be/other.xml', 'HUMAN');
    const panel = createTriagePanel(store);

    store.setSelectedNode('https://vliz.be/arms-mbon.jsonld');

    const inspector = panel.querySelector('.node-inspector-card');
    expect(inspector).not.toBeNull();
    const titleText = inspector!.querySelector('.card-title')?.textContent || '';
    expect(titleText).toContain('Inspected Node:');
    expect(titleText).toContain('rel="alternate"');
    expect(titleText).toContain('rel="describedby"');
    const badges = Array.from(inspector!.querySelectorAll('.hud-condition-badge')).map(el => el.textContent?.trim());
    expect(badges).toContain('rel="alternate"');
    expect(badges).toContain('rel="describedby"');
    expect(inspector!.textContent).toContain('Merged URIs:');
    expect(inspector!.textContent).toContain('http://vliz.be/arms-mbon.jsonld/');
    expect(inspector!.textContent).toContain('https://vliz.be/arms-mbon.jsonld');

    const input = panel.querySelector('#inspector-uri-input') as HTMLInputElement | null;
    const saveBtn = panel.querySelector('#btn-inspector-save') as HTMLButtonElement | null;
    expect(input).not.toBeNull();
    expect(saveBtn).not.toBeNull();

    if (input) input.value = 'https://vliz.be/arms-mbon-v2.jsonld';
    saveBtn?.click();

    const links = store.getState().links;
    expect(links.length).toBe(3);
    expect(links.some(l => l.rel === 'alternate' && l.target === 'https://vliz.be/arms-mbon-v2.jsonld')).toBe(true);
    expect(links.some(l => l.rel === 'describedby' && l.target === 'https://vliz.be/arms-mbon-v2.jsonld')).toBe(true);
    expect(links.some(l => l.rel === 'alternate' && l.target === 'https://vliz.be/other.xml')).toBe(true);
    expect(links.some(l => l.target === 'http://vliz.be/arms-mbon.jsonld/' || l.target === 'https://vliz.be/arms-mbon.jsonld')).toBe(false);
    expect(store.getState().ui.selectedNodeId).toBe('https://vliz.be/arms-mbon-v2.jsonld');
  });

  it('should remove all canonical alias links of a merged station via #btn-inspector-remove while preserving unrelated siblings', () => {
    const store = new AppStore();
    store.setSeedUri('https://vliz.be/arms-mbon');
    store.answerQuestionWithProvenance('q1', 'alternate', 'http://vliz.be/arms-mbon.jsonld/', 'AUTO_LINK_HEADER');
    store.answerQuestionWithProvenance('q2', 'describedby', 'https://vliz.be/arms-mbon.jsonld', 'AUTO_HTML_LINK');
    store.answerQuestionWithProvenance('q3', 'alternate', 'https://vliz.be/other.xml', 'HUMAN');
    const panel = createTriagePanel(store);

    store.setSelectedNode('https://vliz.be/arms-mbon.jsonld');

    const removeBtn = panel.querySelector('#btn-inspector-remove') as HTMLButtonElement | null;
    expect(removeBtn).not.toBeNull();
    removeBtn?.click();

    const links = store.getState().links;
    expect(links.length).toBe(1);
    expect(links[0].target).toBe('https://vliz.be/other.xml');
    expect(links[0].rel).toBe('alternate');
    expect(store.getState().ui.selectedNodeId).toBeNull();
  });
});
