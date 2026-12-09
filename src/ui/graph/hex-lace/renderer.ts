import {
  HEX_GRID_TOKENS,
  SURFACE_TOKENS,
  EDGE_STYLES,
  LINK_FAMILIES,
  HexTheme,
  PatternGroupKey,
  getPatternColor,
  getPatternOnAccent,
  getRelationsForPattern
} from './tokens';
import { STATION_ICONS } from './icons';
import { Point, fmt, hexToPx, pointyHexVertices, pointyHexRingVertices } from './lattice';
import { measureZoneHeaderSize, measureSeedPillObb } from './label-placer';
import { HexStationNode, HexTransitEdge, HexTopologyLayout } from './topology-layout';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface HexRenderCallbacks {
  onNodeClick?: (nodeId: string) => void;
  onNodeHover?: (node: HexStationNode | null, event?: MouseEvent) => void;
  onEdgeHover?: (edge: HexTransitEdge | null, event?: MouseEvent) => void;
}

export interface HexRenderOptions {
  theme?: HexTheme;
  selectedNodeId?: string | null;
  highlightedPatternKey?: PatternGroupKey | 'ALL' | null;
}

function el(tag: string, attrs: Record<string, string | number> = {}): SVGElement {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function detectTheme(explicit?: HexTheme): HexTheme {
  if (explicit) return explicit;
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light') {
    return 'light';
  }
  return 'dark';
}

function buildCss(theme: HexTheme): string {
  const surf = SURFACE_TOKENS[theme];
  const deprecatedCol = LINK_FAMILIES.deprecated[theme];
  const mono = "'JetBrains Mono', ui-monospace, monospace";
  const sans = "'Plus Jakarta Sans', system-ui, sans-serif";

  return [
    `.canvas-bg { fill: ${surf.bg}; }`,
    `.mesh-line { fill: none; stroke: ${surf.mesh_stroke}; stroke-opacity: ${surf.mesh_opacity}; stroke-width: 0.7; stroke-linecap: round; stroke-linejoin: round; }`,
    `.mesh-pin { fill: ${surf.mesh_stroke}; fill-opacity: ${surf.mesh_pin_opacity}; }`,
    `.hex-tier-ring { fill: none; stroke: ${surf.mesh_stroke}; stroke-opacity: ${theme === 'dark' ? '0.16' : '0.12'}; stroke-width: 1.05; stroke-dasharray: 4 6; }`,
    `.zone-box { fill-opacity: ${theme === 'dark' ? '0.07' : '0.045'}; stroke-opacity: 0.36; stroke-dasharray: 6 4; stroke-width: 1.25; stroke-linejoin: round; }`,
    `.zone-box.zone-highlighted { fill-opacity: ${theme === 'dark' ? '0.14' : '0.10'}; stroke-opacity: 0.88; stroke-dasharray: none; stroke-width: 2.1; }`,
    `.zone-tag-cap-text { font-family: ${mono}; font-size: 9.5px; font-weight: 700; letter-spacing: 0.04em; text-anchor: middle; }`,
    `.zone-tag { font-family: ${sans}; font-size: 10px; font-weight: 700; fill: ${surf.ink}; }`,
    `.node-hex { fill: ${surf.node_fill}; stroke: ${surf.node_rim}; stroke-width: 2.1; stroke-linejoin: round; }`,
    `.node-hex-missing { fill: ${surf.node_fill}; fill-opacity: 0.78; stroke-width: 2.1; stroke-dasharray: 4 3; stroke-linejoin: round; }`,
    `.node-hex-deprecated { fill: ${surf.node_fill}; stroke: ${deprecatedCol}; stroke-width: 2.1; stroke-dasharray: 4 3; stroke-linejoin: round; }`,
    `.hub-ring { fill: none; stroke: ${surf.node_rim}; stroke-width: 2.4; stroke-opacity: 0.92; stroke-linejoin: round; }`,
    `.hub-ring-halo { fill: none; stroke: ${surf.node_rim}; stroke-width: 1.1; stroke-opacity: 0.32; stroke-linejoin: round; }`,
    `.hub-pin { fill: ${surf.node_rim}; fill-opacity: 0.85; }`,
    `.icon-stroke { fill: none; stroke: ${surf.node_rim}; stroke-linecap: round; stroke-linejoin: round; }`,
    `.icon-fill { fill: ${surf.node_rim}; }`,
    `.uri-label-halo { font-family: ${mono}; font-size: 11px; font-weight: 600; fill: none; stroke: ${surf.halo}; stroke-width: 4.8px; stroke-linejoin: round; stroke-linecap: round; }`,
    `.uri-label { font-family: ${mono}; font-size: 11px; font-weight: 600; fill: ${surf.ink}; }`,
    `.seed-pill-bg { fill: ${surf.card_bg}; stroke: ${surf.node_rim}; stroke-width: 1.6; }`,
    `.seed-pill-text { font-family: ${mono}; font-size: 12px; font-weight: 700; fill: ${surf.ink}; text-anchor: middle; }`,
    `.rel-bundle-pill-bg { fill: ${surf.card_bg}; stroke-width: 1.25; }`,
    `.rel-bundle-pill-text { font-family: ${mono}; font-size: 10px; font-weight: 700; text-anchor: middle; }`,
    `.node-badge-bg { fill: ${surf.ink}; }`,
    `.node-badge-text { font-family: ${mono}; font-size: 9px; font-weight: 700; fill: ${surf.node_fill}; text-anchor: middle; }`
  ].join('\n');
}

function appendTullegrondMesh(meshLayer: SVGElement, bounds: HexTopologyLayout['bounds'], hopRings: number[]): void {
  const gridR = HEX_GRID_TOKENS.r;
  const dx = Math.sqrt(3) * gridR;
  const dy = 1.5 * gridR;
  const cMin = Math.floor((bounds.minX - dx) / dx) - 1;
  const cMax = Math.ceil((bounds.minX + bounds.width + dx) / dx) + 1;
  const rMin = Math.floor((bounds.minY - dy) / dy) - 1;
  const rMax = Math.ceil((bounds.minY + bounds.height + dy) / dy) + 1;

  const seen = new Set<string>();
  const cmds: string[] = [];
  const pins = new Map<string, Point>();
  const vKey = (p: Point) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;

  for (let r = rMin; r <= rMax; r++) {
    for (let c = cMin; c <= cMax; c++) {
      const [cx, cy] = hexToPx(c, r, gridR);
      const verts = pointyHexVertices(cx, cy, gridR);
      for (let k = 0; k < 6; k++) {
        const p1 = verts[k];
        const p2 = verts[(k + 1) % 6];
        const k1 = vKey(p1);
        const k2 = vKey(p2);
        const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
        if (!seen.has(ek)) {
          seen.add(ek);
          cmds.push(`M ${fmt(p1[0])} ${fmt(p1[1])} L ${fmt(p2[0])} ${fmt(p2[1])}`);
          pins.set(k1, p1);
          pins.set(k2, p2);
        }
      }
    }
  }

  meshLayer.appendChild(el('path', { class: 'mesh-line', d: cmds.join(' ') }));
  const pinGroup = el('g');
  pins.forEach(([vx, vy]) => {
    pinGroup.appendChild(el('circle', { class: 'mesh-pin', cx: fmt(vx), cy: fmt(vy), r: '1.05' }));
  });
  meshLayer.appendChild(pinGroup);

  for (const ringR of hopRings) {
    const pts = pointyHexRingVertices(ringR).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
    meshLayer.appendChild(el('polygon', { class: 'hex-tier-ring', points: pts }));
  }
}

function appendChevrons(
  parent: SVGElement,
  spans: Array<[Point, Point]>,
  color: string,
  halo: string,
  scale: number,
  opacity: number
): void {
  const step = HEX_GRID_TOKENS.chevron_step;
  const d = 'M -4.2 -3.3 L 3.4 0 L -4.2 3.3 L -1.8 0 Z';

  for (const [p0, p1] of spans) {
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    if (len < 24) continue;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const count = Math.max(1, Math.floor(len / step));
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const cx = p0[0] + t * dx;
      const cy = p0[1] + t * dy;
      const g = el('g', {
        class: 'transit-chevron',
        transform: `translate(${fmt(cx)}, ${fmt(cy)}) rotate(${fmt(ang)}) scale(${fmt(scale)})`
      });
      g.appendChild(el('path', { d, fill: halo, stroke: halo, 'stroke-width': '2.2', 'stroke-linejoin': 'round' }));
      g.appendChild(el('path', { d, fill: color, opacity: fmt(opacity) }));
      parent.appendChild(g);
    }
  }
}

export function renderHexLaceGraph(
  container: HTMLElement,
  layout: HexTopologyLayout,
  callbacks: HexRenderCallbacks = {},
  options: HexRenderOptions = {}
): SVGSVGElement {
  container.innerHTML = '';
  const theme = detectTheme(options.theme);
  const surf = SURFACE_TOKENS[theme];
  const rawHighlight = options.highlightedPatternKey || null;
  const hasActiveHighlight =
    !!rawHighlight &&
    rawHighlight !== 'ALL' &&
    (layout.zones.some(z => z.patternKey === rawHighlight) ||
      layout.activePatterns.some(p => p.patternKey === rawHighlight));
  const sharedRels = hasActiveHighlight ? getRelationsForPattern(rawHighlight!) : new Set<string>();
  const edgeHighlighted = (edge: HexTransitEdge) =>
    !hasActiveHighlight || edge.patternKey === rawHighlight || sharedRels.has(edge.rel.trim().toLowerCase());
  const isNodeHighlighted = (node: HexStationNode) =>
    !hasActiveHighlight ||
    !!node.isSeed ||
    node.patternKey === rawHighlight ||
    layout.edges.some(e => (e.source === node.id || e.target === node.id) && edgeHighlighted(e));
  const { minX, minY, width, height } = layout.bounds;

  const svg = el('svg', {
    width: '100%',
    height: '100%',
    viewBox: `${minX} ${minY} ${width} ${height}`,
    class: 'hex-lace-svg'
  }) as SVGSVGElement;
  svg.style.cursor = 'grab';

  const styleEl = el('style');
  styleEl.textContent = buildCss(theme);
  svg.appendChild(styleEl);

  const defs = el('defs');
  const grad = el('radialGradient', { id: 'hex-mesh-fade', cx: '50%', cy: '50%', r: '55%' });
  grad.appendChild(el('stop', { offset: '0%', 'stop-color': '#ffffff' }));
  grad.appendChild(el('stop', { offset: '70%', 'stop-color': '#b0b0b0' }));
  grad.appendChild(el('stop', { offset: '100%', 'stop-color': '#282828' }));
  defs.appendChild(grad);

  const mask = el('mask', { id: 'hex-mesh-mask' });
  mask.appendChild(el('rect', { x: minX - 200, y: minY - 200, width: width + 400, height: height + 400, fill: 'url(#hex-mesh-fade)' }));
  defs.appendChild(mask);
  svg.appendChild(defs);

  const viewport = el('g', { class: 'hex-viewport', id: 'hex-viewport' });
  viewport.appendChild(el('rect', { class: 'canvas-bg', x: minX - 400, y: minY - 400, width: width + 800, height: height + 800 }));

  // L0 — Pattern-Colored Honeycomb Zones & Horizontal Two-Part Headers
  const zoneLayer = el('g', { class: 'hex-layer-zones' });
  for (const z of layout.zones) {
    const isZoneHighlighted = hasActiveHighlight && z.patternKey === rawHighlight;
    const dimmed = hasActiveHighlight && !isZoneHighlighted;
    const patColor = getPatternColor(z.patternKey, theme);
    const onAccent = getPatternOnAccent(z.patternKey, theme);

    const zg = el('g', {
      'data-zone-pattern': z.patternKey,
      'data-zone-family': z.familyKey,
      opacity: dimmed ? '0.3' : '1'
    });
    const ptsStr = z.points.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
    zg.appendChild(
      el('polygon', {
        class: isZoneHighlighted ? 'zone-box zone-highlighted' : 'zone-box',
        points: ptsStr,
        fill: patColor,
        stroke: patColor
      })
    );

    const dims = measureZoneHeaderSize(z.rtCode, z.headerLabel);
    const w = z.headerWidth || dims.width;
    const h = z.headerHeight || dims.height;
    const capW = dims.capWidth;
    const hg = el('g', {
      'data-zone-header': z.patternKey,
      transform: `translate(${fmt(z.labelPos[0])}, ${fmt(z.labelPos[1])})`
    });
    hg.appendChild(el('rect', { x: fmt(-w * 0.5), y: fmt(-h * 0.5), width: fmt(w), height: fmt(h), rx: '5', fill: surf.card_bg, stroke: patColor, 'stroke-width': '1.25' }));
    hg.appendChild(el('rect', { x: fmt(-w * 0.5), y: fmt(-h * 0.5), width: fmt(capW), height: fmt(h), rx: '5', fill: patColor }));
    const capTxt = el('text', { class: 'zone-tag-cap-text', x: fmt(-w * 0.5 + capW * 0.5), y: '3.4', fill: onAccent });
    capTxt.textContent = z.rtCode;
    hg.appendChild(capTxt);
    const bodyTxt = el('text', { class: 'zone-tag', x: fmt(-w * 0.5 + capW + (w - capW) * 0.5), y: '3.5', 'text-anchor': 'middle' });
    bodyTxt.textContent = z.headerLabel;
    hg.appendChild(bodyTxt);
    zg.appendChild(hg);
    zoneLayer.appendChild(zg);
  }
  viewport.appendChild(zoneLayer);

  // L1 — Ghosted Tullegrond Backdrop & Concentric Hexagonal Hop Tiers
  const meshLayer = el('g', { class: 'hex-layer-mesh', mask: 'url(#hex-mesh-mask)', 'pointer-events': 'none' });
  appendTullegrondMesh(meshLayer, layout.bounds, layout.hopRings);
  viewport.appendChild(meshLayer);

  // L2 — Pattern-Colored Metro Tracks, Chevrons & Docking Beads
  const edgeLayer = el('g', { class: 'hex-layer-edges' });
  for (const edge of layout.edges) {
    const color =
      edge.style === 'deprecated'
        ? LINK_FAMILIES.deprecated[theme]
        : getPatternColor(edge.patternKey, theme);
    const st = EDGE_STYLES[edge.style];
    const dimmed = hasActiveHighlight && !edgeHighlighted(edge);

    const eg = el('g', {
      class: 'transit-edge-group',
      'data-edge-id': edge.id,
      'data-rel': edge.rel,
      opacity: dimmed ? '0.22' : '1'
    });
    const pathAttrs: Record<string, string | number> = {
      class: 'transit-thread',
      d: edge.pathD,
      fill: 'none',
      stroke: color,
      'stroke-width': st.stroke_width,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-opacity': st.opacity
    };
    if (st.dasharray) pathAttrs['stroke-dasharray'] = st.dasharray;
    const pathEl = el('path', pathAttrs);
    pathEl.style.cursor = 'pointer';
    eg.appendChild(pathEl);

    appendChevrons(eg, edge.spans, color, surf.halo, st.chevron_scale, st.opacity);

    eg.appendChild(
      el('circle', {
        class: 'dock-bead',
        cx: fmt(edge.dockPoint[0]),
        cy: fmt(edge.dockPoint[1]),
        r: '2.9',
        fill: color,
        opacity: fmt(st.opacity)
      })
    );

    if (callbacks.onEdgeHover) {
      eg.addEventListener('mouseenter', e => callbacks.onEdgeHover?.(edge, e as MouseEvent));
      eg.addEventListener('mouseleave', () => callbacks.onEdgeHover?.(null));
    }
    edgeLayer.appendChild(eg);
  }
  viewport.appendChild(edgeLayer);

  // L3 — Enlarged Interchange Hub & Pointy-Top Hex Stations
  const nodeLayer = el('g', { class: 'hex-layer-nodes' });
  for (const node of layout.nodes) {
    const isSelected = !!options.selectedNodeId && (
      options.selectedNodeId === node.id ||
      node.allTargetUris.includes(options.selectedNodeId) ||
      (!!node.rel && options.selectedNodeId === `ghost-${node.rel}`)
    );
    const dimmed = hasActiveHighlight && !isNodeHighlighted(node);
    const r = node.style === 'hub' ? HEX_GRID_TOKENS.hub_r : HEX_GRID_TOKENS.node_r;
    const pts = pointyHexVertices(0, 0, r).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');

    const ng = el('g', {
      class: `graph-node ${isSelected ? 'selected' : ''}`,
      'data-node-id': node.id,
      transform: `translate(${fmt(node.x)}, ${fmt(node.y)})`,
      opacity: dimmed ? '0.28' : '1'
    });
    ng.style.cursor = 'pointer';

    if (isSelected) {
      const haloR = (node.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : r) + 5.5;
      const haloPts = pointyHexVertices(0, 0, haloR).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
      ng.appendChild(
        el('polygon', {
          class: 'node-selected-halo',
          points: haloPts,
          fill: 'none',
          stroke: node.patternKey !== 'hub' ? getPatternColor(node.patternKey, theme) : surf.node_rim,
          'stroke-width': '2.4',
          'stroke-dasharray': '4 2'
        })
      );
    }

    if (node.style === 'hub') {
      const haloRingPts = pointyHexVertices(0, 0, HEX_GRID_TOKENS.hub_outer_r + 3.5).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
      ng.appendChild(el('polygon', { class: 'hub-ring-halo', points: haloRingPts }));
      const outerVerts = pointyHexVertices(0, 0, HEX_GRID_TOKENS.hub_outer_r);
      ng.appendChild(el('polygon', { class: 'hub-ring', points: outerVerts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ') }));
      outerVerts.forEach(([px, py]) => {
        ng.appendChild(el('circle', { class: 'hub-pin', cx: fmt(px), cy: fmt(py), r: '2.0' }));
      });
    }

    const hexAttrs: Record<string, string> = { points: pts };
    if (node.style === 'missing') {
      const patColor = node.patternKey !== 'hub' ? getPatternColor(node.patternKey, theme) : surf.node_rim;
      hexAttrs.class = 'node-hex-missing';
      hexAttrs.stroke = patColor;
    } else if (node.style === 'deprecated') {
      hexAttrs.class = 'node-hex-deprecated';
    } else {
      hexAttrs.class = 'node-hex';
    }
    ng.appendChild(el('polygon', hexAttrs));

    const iconGroup = el('g', { opacity: node.style === 'missing' ? '0.6' : node.style === 'deprecated' ? '0.46' : '1' });
    iconGroup.innerHTML = STATION_ICONS[node.stationType] || STATION_ICONS.resource;
    ng.appendChild(iconGroup);

    if (node.badge) {
      const bg = el('g', { transform: `translate(${fmt(r * 0.72)}, ${fmt(-r * 0.72)})` });
      bg.appendChild(el('rect', { class: 'node-badge-bg', x: '-6', y: '-6', width: '12', height: '12', rx: '6' }));
      const bt = el('text', { class: 'node-badge-text', x: '0', y: '3.2' });
      bt.textContent = node.badge;
      bg.appendChild(bt);
      ng.appendChild(bg);
    }

    ng.addEventListener('click', () => callbacks.onNodeClick?.(node.id));
    if (callbacks.onNodeHover) {
      ng.addEventListener('mouseenter', e => callbacks.onNodeHover?.(node, e as MouseEvent));
      ng.addEventListener('mouseleave', () => callbacks.onNodeHover?.(null));
    }
    nodeLayer.appendChild(ng);
  }
  viewport.appendChild(nodeLayer);

  // L4 — Horizontal Bundle Pills, Seed Hub Pill & Multi-Line Station Labels
  const labelLayer = el('g', { class: 'hex-layer-labels', 'pointer-events': 'none' });
  for (const bundle of layout.edgeBundles) {
    const color =
      bundle.style === 'deprecated'
        ? LINK_FAMILIES.deprecated[theme]
        : getPatternColor(bundle.patternKey, theme);
    const st = EDGE_STYLES[bundle.style];
    const relActive =
      !hasActiveHighlight ||
      bundle.patternKey === rawHighlight ||
      sharedRels.has(bundle.rel.trim().toLowerCase());

    const lg = el('g', {
      'data-rel-bundle': bundle.id,
      'data-rel-label': bundle.rel,
      transform: `translate(${fmt(bundle.labelPos[0])}, ${fmt(bundle.labelPos[1])})`,
      opacity: !relActive ? '0.22' : fmt(st.label_opacity)
    });
    const rectAttrs: Record<string, string | number> = {
      class: 'rel-bundle-pill-bg',
      x: fmt(-bundle.pillWidth * 0.5),
      y: fmt(-bundle.pillHeight * 0.5),
      width: fmt(bundle.pillWidth),
      height: fmt(bundle.pillHeight),
      rx: fmt(bundle.pillHeight * 0.5),
      stroke: color
    };
    if (bundle.isGhost) rectAttrs['stroke-dasharray'] = '4 3';
    lg.appendChild(el('rect', rectAttrs));
    const txt = el('text', { class: 'rel-bundle-pill-text rel-label', x: '0', y: '3.4', fill: color });
    txt.textContent = bundle.labelText;
    lg.appendChild(txt);
    labelLayer.appendChild(lg);
  }

  for (const node of layout.nodes) {
    const dimmed = hasActiveHighlight && !isNodeHighlighted(node);
    const lx = node.x + node.labelOffset[0];
    const ly = node.y + node.labelOffset[1];
    const lines = node.labelLines && node.labelLines.length > 0 ? node.labelLines : [node.label];

    if (node.isSeed) {
      const seedText = lines.join(' ');
      const seedPill = measureSeedPillObb(seedText, lx, ly, node.labelAnchor);
      const sg = el('g', {
        'data-seed-pill': node.id,
        'data-node-label': node.id,
        transform: `translate(${fmt(seedPill.cx)}, ${fmt(seedPill.cy)})`,
        opacity: '1'
      });
      sg.appendChild(
        el('rect', {
          class: 'seed-pill-bg',
          x: fmt(-seedPill.width * 0.5),
          y: fmt(-seedPill.height * 0.5),
          width: fmt(seedPill.width),
          height: fmt(seedPill.height),
          rx: '8'
        })
      );
      const stTxt = el('text', { class: 'seed-pill-text', x: '0', y: '4.2' });
      stTxt.textContent = seedText;
      sg.appendChild(stTxt);
      labelLayer.appendChild(sg);
      continue;
    }

    const lg = el('g', { 'data-node-label': node.id, opacity: dimmed ? '0.28' : '1' });
    const hTxt = el('text', { class: 'uri-label-halo', x: fmt(lx), y: fmt(ly), 'text-anchor': node.labelAnchor });
    const fTxt = el('text', { class: 'uri-label', x: fmt(lx), y: fmt(ly), 'text-anchor': node.labelAnchor });
    lines.forEach((line, idx) => {
      const hSpan = el('tspan', { x: fmt(lx), dy: idx === 0 ? '0' : '14' });
      hSpan.textContent = line;
      hTxt.appendChild(hSpan);
      const fSpan = el('tspan', { x: fmt(lx), dy: idx === 0 ? '0' : '14' });
      fSpan.textContent = line;
      fTxt.appendChild(fSpan);
    });
    lg.appendChild(hTxt);
    lg.appendChild(fTxt);
    labelLayer.appendChild(lg);
  }
  viewport.appendChild(labelLayer);

  svg.appendChild(viewport);
  container.appendChild(svg);
  return svg;
}
