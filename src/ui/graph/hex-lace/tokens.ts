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
  hub_r: 21.5,
  hub_outer_r: 26.0,
  lane_step: 9.5,
  fillet_r: 14.0,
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
    relations: ['profile', 'http://schema.org/haspart', 'schema:haspart', 'haspart', 'http://schema.org/ispartof', 'ispartof', 'type'],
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
    relations: ['describedby', 'describes', 'service-desc', 'service-doc', 'service-meta', 'status', 'author', 'license'],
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
    relations: ['latest-version', 'predecessor-version', 'successor-version', 'version-history'],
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
