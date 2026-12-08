import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('CSS Token System & Anti-AI Auditing', () => {
  const css = readFileSync(resolve(__dirname, '../src/style.css'), 'utf-8');

  it('should define dual themes [data-theme="light"] and [data-theme="dark"]', () => {
    expect(css).toContain('[data-theme="light"]');
    expect(css).toContain('[data-theme="dark"]');
    expect(css).toContain('--surface-canvas');
    expect(css).toContain('--clinical-crimson');
    expect(css).toContain('--clinical-emerald');
  });

  it('should not contain banned AI tells like glowing mint teal (#a7f3d0)', () => {
    expect(css).not.toContain('#a7f3d0');
  });

  it('should enforce tabular numbers on metrics', () => {
    expect(css).toContain('tabular-nums');
  });

  it('should ensure high readability for code and markdown in light mode', () => {
    // In light mode, code blocks must use light surface (#f8fafc) and dark text (#0f172a), not dark-on-dark
    expect(css).toContain('--surface-code: #f8fafc;');
    expect(css).toContain('--text-code: #0f172a;');
    expect(css).toContain('.code-block code');
    expect(css).toContain('.badge-ticket');
  });

  it('should support wrapping graph-toolbar, active btn-secondary, 9-col matrix strip, and responsive pattern-docs layout', () => {
    const toolbarMatch = css.match(/\.graph-toolbar\s*\{([^}]*)\}/s);
    expect(toolbarMatch).not.toBeNull();
    expect(toolbarMatch![1]).toContain('min-height: 48px;');
    expect(toolbarMatch![1]).toContain('height: auto;');
    expect(toolbarMatch![1]).toContain('flex-wrap: wrap;');
    expect(css).toMatch(/\.btn-secondary\.active\s*\{[^}]*var\(--clinical-cobalt-bg\)/s);
    expect(css).toMatch(/\.pattern-matrix-strip\s*\{[^}]*repeat\(9,\s*minmax\(0,\s*1fr\)\)/s);
    expect(css).toMatch(/@media\s*\(max-width:\s*640px\)\s*\{[^}]*\.pattern-matrix-strip\s*\{[^}]*repeat\(auto-fit,\s*minmax\(64px,\s*1fr\)\)/s);
    expect(css).toMatch(/\.pattern-docs-dialog\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*max-height:\s*85vh;/s);
    expect(css).toMatch(/\.pattern-docs-body\s*\{[^}]*flex:\s*1;[^}]*min-height:\s*0;/s);
    // Ensure @media (max-width: 760px) overrides come AFTER base .pattern-docs-sidebar and .pattern-docs-detail rules
    const sidebarBaseIdx = css.indexOf('.pattern-docs-sidebar {');
    const detailBaseIdx = css.indexOf('.pattern-docs-detail {');
    const mobileIdx = css.indexOf('@media (max-width: 760px)');
    expect(sidebarBaseIdx).toBeGreaterThan(-1);
    expect(detailBaseIdx).toBeGreaterThan(-1);
    expect(mobileIdx).toBeGreaterThan(detailBaseIdx);
  });
});
