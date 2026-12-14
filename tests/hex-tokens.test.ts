import { describe, it, expect } from 'vitest';
import {
  HEX_GRID_TOKENS,
  SURFACE_TOKENS,
  EDGE_STYLES,
  LINK_FAMILIES,
  RT_RELS,
  resolveLinkFamily,
  PATTERN_GROUP_ORDER,
  PATTERN_GROUPS,
  resolvePrimaryPatternGroup,
  getRelationsForPattern
} from '../src/ui/graph/hex-lace/tokens';
import { STATION_ICONS, inferStationType } from '../src/ui/graph/hex-lace/icons';

describe('60-deg Hex-Lace Tokens & Icons', () => {
  it('matches upgraded metro-rhythm grid and surface tokens', () => {
    expect(HEX_GRID_TOKENS.r).toBe(26.0);
    expect(HEX_GRID_TOKENS.node_r).toBe(18.5);
    expect(HEX_GRID_TOKENS.hub_r).toBe(26.0);
    expect(HEX_GRID_TOKENS.hub_outer_r).toBe(34.0);
    expect(HEX_GRID_TOKENS.lane_step).toBe(13.5);
    expect(HEX_GRID_TOKENS.fillet_r).toBe(16.0);
    expect(HEX_GRID_TOKENS.chevron_step).toBe(45.0);
    expect(SURFACE_TOKENS.light.bg).toBe('#ffffff');
    expect(SURFACE_TOKENS.light.ink).toBe('#0b1c30');
    expect(SURFACE_TOKENS.dark.bg).toBe('#0b1c30');
    expect(SURFACE_TOKENS.dark.ink).toBe('#eef4ff');
    expect(Object.keys(EDGE_STYLES)).toEqual(['declared', 'inferred', 'transport', 'deprecated']);
  });

  it('classifies RT relations into semantic link families and marks non-RT as other', () => {
    expect(resolveLinkFamily('profile')).toEqual({ familyKey: 'conformity', isRt: true });
    expect(resolveLinkFamily('http://schema.org/hasPart')).toEqual({ familyKey: 'conformity', isRt: true });
    expect(resolveLinkFamily('alternate')).toEqual({ familyKey: 'conneg', isRt: true });
    expect(resolveLinkFamily('cite-as')).toEqual({ familyKey: 'identity', isRt: true });
    expect(resolveLinkFamily('describedby')).toEqual({ familyKey: 'description', isRt: true });
    expect(resolveLinkFamily('item')).toEqual({ familyKey: 'structure', isRt: true });
    expect(resolveLinkFamily('latest-version')).toEqual({ familyKey: 'lifecycle', isRt: true });
    expect(resolveLinkFamily('linkset')).toEqual({ familyKey: 'discovery', isRt: true });
    expect(resolveLinkFamily('redirect')).toEqual({ familyKey: 'transport', isRt: true });
    expect(resolveLinkFamily('deprecated')).toEqual({ familyKey: 'deprecated', isRt: true });
    expect(resolveLinkFamily('  PROFILE  ')).toEqual({ familyKey: 'conformity', isRt: true });
    expect(resolveLinkFamily('http://purl.org/dc/terms/conformsTo')).toEqual({ familyKey: 'conformity', isRt: true });
    expect(resolveLinkFamily('http://www.w3.org/ns/json-ld#context')).toEqual({ familyKey: 'description', isRt: true });
    expect(resolveLinkFamily('timemap')).toEqual({ familyKey: 'lifecycle', isRt: true });
    expect(resolveLinkFamily('stylesheet')).toEqual({ familyKey: 'other', isRt: false });
    expect(resolveLinkFamily('')).toEqual({ familyKey: 'other', isRt: false });
    expect(Object.keys(LINK_FAMILIES)).toContain('other');
    expect(RT_RELS.has('profile')).toBe(true);
    expect(RT_RELS.has('http://schema.org/haspart')).toBe(true);
    expect(RT_RELS.has('stylesheet')).toBe(false);
  });

  it('provides all 13 standardized station icons and infers station types', () => {
    expect(Object.keys(STATION_ICONS)).toHaveLength(13);
    expect(Object.keys(STATION_ICONS).sort()).toEqual([
      'api',
      'catalog',
      'concept',
      'linkset',
      'metadata',
      'pid',
      'profile',
      'representation',
      'resource',
      'robots',
      'sitemap',
      'subset',
      'version'
    ]);
    expect(inferStationType('profile', 'https://w3id.org/ro/crate/1.1')).toBe('profile');
    expect(inferStationType('cite-as', 'https://doi.org/10.14284/123')).toBe('pid');
    expect(inferStationType('service-desc', 'https://example.org/openapi.json')).toBe('api');
    expect(inferStationType('latest-version', 'https://example.org/v2')).toBe('version');
    expect(inferStationType('', 'https://example.org/catalog/main', true)).toBe('catalog');
    expect(inferStationType('', 'https://example.org/api/v1', true)).toBe('api');
    expect(inferStationType('', 'https://example.org/dataset', true)).toBe('resource');
    expect(inferStationType('alternate', 'https://example.org/doc.json')).toBe('representation');
    expect(inferStationType('describedby', 'https://example.org/meta.ttl')).toBe('metadata');
    expect(inferStationType('linkset', 'https://example.org/linkset.json')).toBe('linkset');
    expect(inferStationType('item', 'https://example.org/items?page=2')).toBe('subset');
    expect(inferStationType('sitemap', 'https://example.org/sitemap.xml')).toBe('sitemap');
    expect(inferStationType('robots', 'https://example.org/robots.txt')).toBe('robots');
    expect(inferStationType('custom-rel', 'https://example.org/thing')).toBe('resource');
  });

  it('maps relations to canonical primary RT-Pattern subgroups and resolves shared pattern relations', () => {
    expect(PATTERN_GROUP_ORDER).toEqual([
      'PT-01', 'PT-02', 'PT-03', 'PT-04', 'PT-05', 'PT-06', 'PT-07', 'PT-08', 'PT-09', 'OTHER'
    ]);
    expect(PATTERN_GROUPS['PT-01'].shortLabel).toBe('RT-P01 · PROFILE CONFORMITY');
    expect(resolvePrimaryPatternGroup('profile')).toBe('PT-01');
    expect(resolvePrimaryPatternGroup('http://schema.org/hasPart')).toBe('PT-02');
    expect(resolvePrimaryPatternGroup('alternate')).toBe('PT-03');
    expect(resolvePrimaryPatternGroup('self')).toBe('PT-03');
    expect(resolvePrimaryPatternGroup('describedby')).toBe('PT-04');
    expect(resolvePrimaryPatternGroup('cite-as')).toBe('PT-04');
    expect(resolvePrimaryPatternGroup('service-desc')).toBe('PT-05');
    expect(resolvePrimaryPatternGroup('sitemap')).toBe('PT-06');
    expect(resolvePrimaryPatternGroup('item')).toBe('PT-07');
    expect(resolvePrimaryPatternGroup('linkset')).toBe('PT-08');
    expect(resolvePrimaryPatternGroup('latest-version')).toBe('PT-09');
    expect(resolvePrimaryPatternGroup('stylesheet')).toBe('OTHER');
    expect(resolvePrimaryPatternGroup('deprecated')).toBe('OTHER');

    const pt01Rels = getRelationsForPattern('PT-01');
    expect(pt01Rels.has('profile')).toBe(true);
    expect(pt01Rels.has('describedby')).toBe(true);
    expect(pt01Rels.has('type')).toBe(true);
    expect(getRelationsForPattern('ALL').size).toBe(0);
  });

  it('assigns distinct WCAG-AA+ metro-line colors and inverse cap text per RT-Pattern', async () => {
    const { getPatternColor, getPatternOnAccent } = await import('../src/ui/graph/hex-lace/tokens');
    const relLum = (hex: string): number => {
      const nums = [1, 3, 5].map(i => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * nums[0] + 0.7152 * nums[1] + 0.0722 * nums[2];
    };
    const contrast = (a: string, b: string): number => {
      const l1 = Math.max(relLum(a), relLum(b));
      const l2 = Math.min(relLum(a), relLum(b));
      return (l1 + 0.05) / (l2 + 0.05);
    };

    const lightColors = PATTERN_GROUP_ORDER.map(k => getPatternColor(k, 'light'));
    const darkColors = PATTERN_GROUP_ORDER.map(k => getPatternColor(k, 'dark'));
    expect(new Set(lightColors).size).toBe(10);
    expect(new Set(darkColors).size).toBe(10);

    for (const k of PATTERN_GROUP_ORDER) {
      expect(PATTERN_GROUPS[k].headerLabel.length).toBeGreaterThan(2);
      const cLight = getPatternColor(k, 'light');
      const onLight = getPatternOnAccent(k, 'light');
      expect(contrast(cLight, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(cLight, onLight)).toBeGreaterThanOrEqual(4.5);

      const cDark = getPatternColor(k, 'dark');
      const onDark = getPatternOnAccent(k, 'dark');
      expect(contrast(cDark, '#0b1c30')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(cDark, onDark)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
