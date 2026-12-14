import { getPatternById } from '../../../core/rt/patterns';

export type HexTheme = 'light' | 'dark';

export type LinkFamilyKey =
  | 'conformity'
  | 'conneg'
  | 'identity'
  | 'description'
  | 'structure'
  | 'lifecycle'
  | 'discovery'
  | 'transport'
  | 'deprecated'
  | 'other';

export type EdgeStyleKey = 'declared' | 'inferred' | 'transport' | 'deprecated';

export const HEX_GRID_TOKENS = {
  r: 26.0,
  node_r: 18.5,
  hub_r: 26.0,
  hub_outer_r: 34.0,
  lane_step: 13.5,
  fillet_r: 16.0,
  chevron_step: 45.0
} as const;

export interface SurfacePalette {
  bg: string;
  card_bg: string;
  ink: string;
  muted: string;
  mesh_stroke: string;
  mesh_opacity: number;
  mesh_pin_opacity: number;
  node_fill: string;
  node_rim: string;
  zone_fill: string;
  zone_opacities: [number, number, number];
  zone_border_opacity: number;
  halo: string;
}

export const SURFACE_TOKENS: Record<HexTheme, SurfacePalette> = {
  light: {
    bg: '#ffffff',
    card_bg: '#f8f9ff',
    ink: '#0b1c30',
    muted: '#455264',
    mesh_stroke: '#0b1c30',
    mesh_opacity: 0.085,
    mesh_pin_opacity: 0.135,
    node_fill: '#ffffff',
    node_rim: '#0b1c30',
    zone_fill: '#0b1c30',
    zone_opacities: [0.032, 0.062, 0.095],
    zone_border_opacity: 0.16,
    halo: '#ffffff'
  },
  dark: {
    bg: '#0b1c30',
    card_bg: '#0b1c30',
    ink: '#eef4ff',
    muted: '#9db0ca',
    mesh_stroke: '#dbe8ff',
    mesh_opacity: 0.10,
    mesh_pin_opacity: 0.155,
    node_fill: '#0b1c30',
    node_rim: '#eaf1ff',
    zone_fill: '#dbe8ff',
    zone_opacities: [0.045, 0.082, 0.125],
    zone_border_opacity: 0.24,
    halo: '#0b1c30'
  }
};

export interface EdgeStyleDef {
  label: string;
  stroke_width: number;
  dasharray: string | null;
  chevron_scale: number;
  opacity: number;
  label_opacity: number;
}

export const EDGE_STYLES: Record<EdgeStyleKey, EdgeStyleDef> = {
  declared: {
    label: 'Declared link (explicit)',
    stroke_width: 2.9,
    dasharray: null,
    chevron_scale: 1.0,
    opacity: 1.0,
    label_opacity: 1.0
  },
  inferred: {
    label: 'Projected missing / inferred link',
    stroke_width: 2.5,
    dasharray: '7 5',
    chevron_scale: 0.92,
    opacity: 0.58,
    label_opacity: 0.78
  },
  transport: {
    label: 'HTTP / crawl mechanics',
    stroke_width: 1.85,
    dasharray: '2.5 4.5',
    chevron_scale: 0.85,
    opacity: 1.0,
    label_opacity: 1.0
  },
  deprecated: {
    label: 'Deprecated anti-pattern',
    stroke_width: 2.1,
    dasharray: '3 4',
    chevron_scale: 0.9,
    opacity: 0.78,
    label_opacity: 0.85
  }
};

export interface LinkFamilyDef {
  key: LinkFamilyKey;
  label: string;
  shortLabel: string;
  relations: string[];
  light: string;
  dark: string;
}

export const LINK_FAMILIES: Record<LinkFamilyKey, LinkFamilyDef> = {
  conformity: {
    key: 'conformity',
    label: 'Conformity & Typing',
    shortLabel: 'CONFORMITY & TYPING',
    relations: ['profile', 'http://purl.org/dc/terms/conformsto', 'http://schema.org/haspart', 'schema:haspart', 'haspart', 'http://schema.org/ispartof', 'ispartof', 'type'],
    light: '#1c4ed8',
    dark: '#729eff'
  },
  conneg: {
    key: 'conneg',
    label: 'Content Negotiation',
    shortLabel: 'CONTENT NEGOTIATION',
    relations: ['alternate'],
    light: '#037599',
    dark: '#4cc9f0'
  },
  identity: {
    key: 'identity',
    label: 'Identity & Citation',
    shortLabel: 'IDENTITY & CITATION',
    relations: ['cite-as', 'self', 'canonical'],
    light: '#0e7c61',
    dark: '#43d1a8'
  },
  description: {
    key: 'description',
    label: 'Description & Service',
    shortLabel: 'DESCRIPTION & SERVICE',
    relations: ['describedby', 'describes', 'http://www.w3.org/ns/json-ld#context', 'service-desc', 'service-doc', 'service-meta', 'status', 'author', 'license'],
    light: '#527a26',
    dark: '#97c95c'
  },
  structure: {
    key: 'structure',
    label: 'Structure & Membership',
    shortLabel: 'STRUCTURE & MEMBERSHIP',
    relations: ['collection', 'item'],
    light: '#b85d19',
    dark: '#f09a4e'
  },
  lifecycle: {
    key: 'lifecycle',
    label: 'Lifecycle & Versioning',
    shortLabel: 'LIFECYCLE & VERSIONING',
    relations: ['latest-version', 'predecessor-version', 'successor-version', 'version-history', 'timemap'],
    light: '#a62c4b',
    dark: '#f07896'
  },
  discovery: {
    key: 'discovery',
    label: 'Linksets & Discovery',
    shortLabel: 'LINKSETS & DISCOVERY',
    relations: ['linkset', 'api-catalog', 'rs:ln', 'index', 'search'],
    light: '#7a3b8c',
    dark: '#c98bdb'
  },
  transport: {
    key: 'transport',
    label: 'HTTP & Crawl Mechanics',
    shortLabel: 'HTTP & CRAWL MECHANICS',
    relations: ['redirect', 'robots', 'loc', 'sitemap'],
    light: '#5c6778',
    dark: '#9aa6ba'
  },
  deprecated: {
    key: 'deprecated',
    label: 'Deprecated Anti-pattern',
    shortLabel: 'DEPRECATED',
    relations: ['deprecated'],
    light: '#b4232c',
    dark: '#f2747c'
  },
  other: {
    key: 'other',
    label: 'Other Relations',
    shortLabel: 'OTHER RELATIONS',
    relations: [],
    light: '#64748b',
    dark: '#94a3b8'
  }
};

const REL_TO_FAMILY = new Map<string, LinkFamilyKey>();
export const RT_RELS = new Set<string>();

(Object.values(LINK_FAMILIES) as LinkFamilyDef[]).forEach(fam => {
  if (fam.key === 'other') return;
  fam.relations.forEach(rel => {
    REL_TO_FAMILY.set(rel.toLowerCase(), fam.key);
    RT_RELS.add(rel.toLowerCase());
  });
});

/** Classifies a relation token into a semantic link family and marks non-RT relations as `other`. */
export function resolveLinkFamily(rel: string): { familyKey: LinkFamilyKey; isRt: boolean } {
  const norm = (rel || '').toLowerCase().trim();
  const matched = REL_TO_FAMILY.get(norm);
  if (matched) {
    return { familyKey: matched, isRt: true };
  }
  return { familyKey: 'other', isRt: false };
}

export type PatternGroupKey =
  | 'PT-01'
  | 'PT-02'
  | 'PT-03'
  | 'PT-04'
  | 'PT-05'
  | 'PT-06'
  | 'PT-07'
  | 'PT-08'
  | 'PT-09'
  | 'OTHER';

export interface PatternGroupDef {
  key: PatternGroupKey;
  rtCode: string;
  label: string;
  headerLabel: string;
  shortLabel: string;
  accentFamily: LinkFamilyKey;
  color: { light: string; dark: string };
  onAccent: { light: string; dark: string };
}

export const PATTERN_GROUP_ORDER: PatternGroupKey[] = [
  'PT-01',
  'PT-02',
  'PT-03',
  'PT-04',
  'PT-05',
  'PT-06',
  'PT-07',
  'PT-08',
  'PT-09',
  'OTHER'
];

export const PATTERN_GROUPS: Record<PatternGroupKey, PatternGroupDef> = {
  'PT-01': {
    key: 'PT-01',
    rtCode: 'RT-P01',
    label: 'Profile Conformity',
    headerLabel: 'Profiles',
    shortLabel: 'RT-P01 · PROFILE CONFORMITY',
    accentFamily: 'conformity',
    color: { light: '#1d4ed8', dark: '#60a5fa' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-02': {
    key: 'PT-02',
    rtCode: 'RT-P02',
    label: 'Profile Composition',
    headerLabel: 'Composition',
    shortLabel: 'RT-P02 · PROFILE COMPOSITION',
    accentFamily: 'conformity',
    color: { light: '#6d28d9', dark: '#a78bfa' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-03': {
    key: 'PT-03',
    rtCode: 'RT-P03',
    label: 'Content Negotiation',
    headerLabel: 'Content Neg.',
    shortLabel: 'RT-P03 · CONTENT NEGOTIATION',
    accentFamily: 'conneg',
    color: { light: '#0e7490', dark: '#22d3ee' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-04': {
    key: 'PT-04',
    rtCode: 'RT-P04',
    label: 'Direct Metadata',
    headerLabel: 'Metadata',
    shortLabel: 'RT-P04 · DIRECT METADATA',
    accentFamily: 'description',
    color: { light: '#047857', dark: '#34d399' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-05': {
    key: 'PT-05',
    rtCode: 'RT-P05',
    label: 'Subsetting API',
    headerLabel: 'Subsetting API',
    shortLabel: 'RT-P05 · SUBSETTING API',
    accentFamily: 'description',
    color: { light: '#b45309', dark: '#fbbf24' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-06': {
    key: 'PT-06',
    rtCode: 'RT-P06',
    label: 'Hostwide Discovery',
    headerLabel: 'Discovery',
    shortLabel: 'RT-P06 · HOSTWIDE DISCOVERY',
    accentFamily: 'transport',
    color: { light: '#a21caf', dark: '#e879f9' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-07': {
    key: 'PT-07',
    rtCode: 'RT-P07',
    label: 'Catalog Assistance',
    headerLabel: 'Catalog',
    shortLabel: 'RT-P07 · CATALOG ASSISTANCE',
    accentFamily: 'structure',
    color: { light: '#c2410c', dark: '#fb923c' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-08': {
    key: 'PT-08',
    rtCode: 'RT-P08',
    label: 'Large Linksets',
    headerLabel: 'Linksets',
    shortLabel: 'RT-P08 · LARGE LINKSETS',
    accentFamily: 'discovery',
    color: { light: '#0f766e', dark: '#2dd4bf' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  'PT-09': {
    key: 'PT-09',
    rtCode: 'RT-P09',
    label: 'Release Linking',
    headerLabel: 'Releases',
    shortLabel: 'RT-P09 · RELEASE LINKING',
    accentFamily: 'lifecycle',
    color: { light: '#be123c', dark: '#fb7185' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  },
  OTHER: {
    key: 'OTHER',
    rtCode: 'OTHER',
    label: 'Other Relations',
    headerLabel: 'Other Links',
    shortLabel: 'OTHER RELATIONS',
    accentFamily: 'other',
    color: { light: '#475569', dark: '#94a3b8' },
    onAccent: { light: '#ffffff', dark: '#081426' }
  }
};

const REL_TO_PRIMARY_PATTERN = new Map<string, PatternGroupKey>([
  ['profile', 'PT-01'],
  ['http://purl.org/dc/terms/conformsto', 'PT-01'],
  ['type', 'PT-01'],
  ['http://schema.org/haspart', 'PT-02'],
  ['schema:haspart', 'PT-02'],
  ['haspart', 'PT-02'],
  ['http://schema.org/ispartof', 'PT-02'],
  ['ispartof', 'PT-02'],
  ['alternate', 'PT-03'],
  ['self', 'PT-03'],
  ['canonical', 'PT-03'],
  ['describedby', 'PT-04'],
  ['describes', 'PT-04'],
  ['http://www.w3.org/ns/json-ld#context', 'PT-04'],
  ['cite-as', 'PT-04'],
  ['author', 'PT-04'],
  ['license', 'PT-04'],
  ['service-desc', 'PT-05'],
  ['service-doc', 'PT-05'],
  ['service-meta', 'PT-05'],
  ['status', 'PT-05'],
  ['robots', 'PT-06'],
  ['sitemap', 'PT-06'],
  ['loc', 'PT-06'],
  ['rs:ln', 'PT-06'],
  ['redirect', 'PT-06'],
  ['item', 'PT-07'],
  ['collection', 'PT-07'],
  ['api-catalog', 'PT-07'],
  ['index', 'PT-07'],
  ['search', 'PT-07'],
  ['linkset', 'PT-08'],
  ['latest-version', 'PT-09'],
  ['predecessor-version', 'PT-09'],
  ['successor-version', 'PT-09'],
  ['version-history', 'PT-09'],
  ['timemap', 'PT-09']
]);

/** Maps any link relation token to its single canonical primary RT-Pattern subgroup key. */
export function resolvePrimaryPatternGroup(rel: string): PatternGroupKey {
  const norm = (rel || '').toLowerCase().trim();
  return REL_TO_PRIMARY_PATTERN.get(norm) || 'OTHER';
}

/** Returns all normalized lowercase required and recommended relations belonging to an RT pattern. */
export function getRelationsForPattern(patternId: string): Set<string> {
  if (!patternId || patternId === 'ALL' || patternId === 'OTHER') return new Set();
  const def = getPatternById(patternId);
  if (!def) return new Set();
  return new Set(
    [...def.requiredRelations, ...def.recommendedRelations].map(r => r.toLowerCase().trim())
  );
}

/** Return the WCAG-checked stroke/fill color for an RT-Pattern metro line. */
export function getPatternColor(key: PatternGroupKey, theme: HexTheme): string {
  return (PATTERN_GROUPS[key] || PATTERN_GROUPS.OTHER).color[theme];
}

/** Return the accessible foreground text color rendered inside a solid RT-Pattern badge cap. */
export function getPatternOnAccent(key: PatternGroupKey, theme: HexTheme): string {
  return (PATTERN_GROUPS[key] || PATTERN_GROUPS.OTHER).onAccent[theme];
}
