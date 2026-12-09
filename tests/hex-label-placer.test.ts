import { describe, it, expect } from 'vitest';
import {
  resolveNonOverlappingLabels,
  displayNodeLabel,
  LabelPlacerNode,
  LabelPlacerBundle,
  LabelPlacerEdge,
  LabelPlacerZone
} from '../src/ui/graph/hex-lace/label-placer';
import { CompassDir, OrientedBox, Point, obbIntersects } from '../src/ui/graph/hex-lace/lattice';
import { HEX_GRID_TOKENS } from '../src/ui/graph/hex-lace/tokens';
import { buildHexTopologyLayout } from '../src/ui/graph/hex-lace/topology-layout';
import { evaluateHealthAndGaps } from '../src/core/triage/diagnostics';
import { DiscoveredLink } from '../src/core/wrx/types';

function makeStationObstacles(nodes: LabelPlacerNode[]): OrientedBox[] {
  return nodes.map(n => {
    const r = n.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
    return { cx: n.x, cy: n.y, halfW: r + 6, halfH: r + 6, angleDeg: 0 };
  });
}

function assertZeroHardCollisions(labelBoxes: Array<{ box: OrientedBox }>, nodes: LabelPlacerNode[]) {
  const stationObs = makeStationObstacles(nodes);
  for (let i = 0; i < labelBoxes.length; i++) {
    for (let j = i + 1; j < labelBoxes.length; j++) {
      expect(obbIntersects(labelBoxes[i].box, labelBoxes[j].box, 0)).toBe(false);
    }
    for (const obs of stationObs) {
      expect(obbIntersects(labelBoxes[i].box, obs, 0)).toBe(false);
    }
  }
}

describe('Hex-Lace Collision-Free Label Placer', () => {
  it('resolves overlapping candidate labels for hub, edge, station, and zone without OBB or station obstacle collisions', () => {
    const nodes: LabelPlacerNode[] = [
      {
        id: 'https://example.org/seed',
        label: 'seed-dataset',
        x: 0,
        y: 0,
        isSeed: true,
        style: 'hub',
        preferredDir: 'S',
        labelOffset: [0, 41],
        labelAnchor: 'middle'
      },
      {
        id: 'https://example.org/a',
        label: 'profile-spec',
        x: 180,
        y: 0,
        isSeed: false,
        style: 'normal',
        preferredDir: 'E',
        labelOffset: [30, 4],
        labelAnchor: 'start'
      },
      {
        id: 'https://example.org/b',
        label: 'profile-desc',
        x: 180,
        y: 39,
        isSeed: false,
        style: 'normal',
        preferredDir: 'E',
        labelOffset: [30, 4],
        labelAnchor: 'start'
      }
    ];

    const edges: LabelPlacerEdge[] = [
      {
        id: 'e1',
        labelText: 'rel=profile',
        spans: [[[26, 0], [161.5, 0]]],
        perpSign: 1,
        labelPos: [95, 10],
        labelAngle: 0
      },
      {
        id: 'e2',
        labelText: 'rel=type',
        spans: [[[26, 5], [161.5, 36]]],
        perpSign: -1,
        labelPos: [95, 10],
        labelAngle: 15
      }
    ];

    const zones: LabelPlacerZone[] = [
      {
        id: 'zone-PT-01',
        label: 'RT-P01 · PROFILE CONFORMITY',
        points: [
          [140, -35],
          [220, -35],
          [240, 20],
          [220, 75],
          [140, 75],
          [120, 20]
        ],
        preferredDir: 'E',
        edgeMap: {
          E: [
            [220, -35],
            [240, 20]
          ],
          NE: [
            [140, -35],
            [220, -35]
          ],
          SE: [
            [220, 75],
            [140, 75]
          ]
        },
        labelPos: [230, 0],
        labelAngle: 0,
        labelAnchor: 'middle'
      }
    ];

    const { labelBoxes } = resolveNonOverlappingLabels(nodes, edges, zones);
    expect(labelBoxes).toHaveLength(6);
    assertZeroHardCollisions(labelBoxes, nodes);
  });

  it('preserves every unobstructed preferredDir (N, S, E, W, NE, SE, NW, SW) on Pass 3 stations', () => {
    const dirs: CompassDir[] = ['N', 'S', 'E', 'W', 'NE', 'SE', 'NW', 'SW'];

    for (const dir of dirs) {
      const node: LabelPlacerNode = {
        id: `https://example.org/${dir}`,
        label: `node-${dir}`,
        x: 0,
        y: 0,
        isSeed: false,
        style: 'normal',
        preferredDir: dir,
        labelOffset: [0, 0],
        labelAnchor: 'middle'
      };
      const { labelBoxes } = resolveNonOverlappingLabels([node], [], []);
      expect(labelBoxes).toHaveLength(1);
      assertZeroHardCollisions(labelBoxes, [node]);

      const [ox, oy] = node.labelOffset;
      if (dir.includes('E')) expect(ox).toBeGreaterThan(0);
      if (dir.includes('W')) expect(ox).toBeLessThan(0);
      if (dir === 'N' || dir === 'NE' || dir === 'NW') expect(oy).toBeLessThan(0);
      if (dir === 'S' || dir === 'SE' || dir === 'SW') expect(oy).toBeGreaterThan(0);
      if (dir === 'N' || dir === 'S') expect(node.labelAnchor).toBe('middle');
      if (dir.includes('E')) expect(node.labelAnchor).toBe('start');
      if (dir.includes('W')) expect(node.labelAnchor).toBe('end');
    }
  });

  it('resolves heavily crowded layouts via spiral fallback with zero hard collisions', () => {
    const nodes: LabelPlacerNode[] = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const idx = row * 4 + col;
        nodes.push({
          id: `https://example.org/n-${idx}`,
          label: `crowded-station-${idx}`,
          x: col * 52,
          y: row * 52,
          isSeed: idx === 0,
          style: idx === 0 ? 'hub' : 'normal',
          preferredDir: 'E',
          labelOffset: [0, 0],
          labelAnchor: 'start'
        });
      }
    }

    const edges: LabelPlacerEdge[] = [
      {
        id: 'e-crowd-1',
        labelText: 'rel=describedby',
        spans: [[[0, 0], [156, 0]]],
        perpSign: 1,
        labelPos: [78, 0],
        labelAngle: 0
      },
      {
        id: 'e-crowd-2',
        labelText: 'rel=alternate',
        spans: [[[0, 52], [156, 52]]],
        perpSign: -1,
        labelPos: [78, 52],
        labelAngle: 0
      }
    ];

    const zones: LabelPlacerZone[] = [
      {
        id: 'zone-crowd',
        label: 'RT-P04 · DIRECT METADATA',
        points: [
          [-20, -20],
          [180, -20],
          [180, 180],
          [-20, 180]
        ],
        preferredDir: 'NE',
        edgeMap: {},
        labelPos: [0, 0],
        labelAngle: 0,
        labelAnchor: 'middle'
      }
    ];

    const { labelBoxes } = resolveNonOverlappingLabels(nodes, edges, zones);
    expect(labelBoxes).toHaveLength(19);
    assertZeroHardCollisions(labelBoxes, nodes);
  });

  it('mutates node, edge, and zone fields in place and produces deterministic results', () => {
    const createFixture = () => {
      const nodes: LabelPlacerNode[] = [
        {
          id: 'seed',
          label: 'seed-hub',
          x: 0,
          y: 0,
          isSeed: true,
          style: 'hub',
          preferredDir: 'S',
          labelOffset: [999, 999],
          labelAnchor: 'start'
        },
        {
          id: 'leaf',
          label: 'leaf-node',
          x: 160,
          y: 0,
          isSeed: false,
          style: 'normal',
          preferredDir: 'N',
          labelOffset: [999, 999],
          labelAnchor: 'start'
        }
      ];
      const edges: LabelPlacerEdge[] = [
        {
          id: 'e1',
          labelText: 'rel=profile',
          spans: [[[26, 0], [141.5, 0]]],
          perpSign: 1,
          labelPos: [999, 999],
          labelAngle: 77
        }
      ];
      const zones: LabelPlacerZone[] = [
        {
          id: 'z1',
          label: 'RT-P01 · PROFILE CONFORMITY',
          points: [
            [120, -40],
            [200, -40],
            [200, 40],
            [120, 40]
          ],
          preferredDir: 'N',
          edgeMap: {},
          labelPos: [999, 999],
          labelAngle: 77,
          labelAnchor: 'start'
        }
      ];
      return { nodes, edges, zones };
    };

    const f1 = createFixture();
    const f2 = createFixture();

    const r1 = resolveNonOverlappingLabels(f1.nodes, f1.edges, f1.zones, { pad: 4 });
    const r2 = resolveNonOverlappingLabels(f2.nodes, f2.edges, f2.zones, { pad: 4 });

    expect(r1).toEqual(r2);
    expect(f1.nodes[0].labelOffset).not.toEqual([999, 999]);
    expect(f1.nodes[1].labelAnchor).toBe('middle');
    expect(f1.edges[0].labelPos).not.toEqual([999, 999]);
    expect(f1.edges[0].labelAngle).toBe(0);
    expect(f1.zones[0].labelPos).not.toEqual([999, 999]);
    expect(f1.zones[0].labelAnchor).toBe('middle');
    assertZeroHardCollisions(r1.labelBoxes, f1.nodes);
  });

  it('handles empty and degenerate inputs: empty nodes, empty edgeMap, zero-length span, multiple seeds, and >26-char labels', () => {
    expect(displayNodeLabel('short-label')).toBe('short-label');
    expect(displayNodeLabel('abcdefghijklmnopqrstuvwxyz123')).toBe('abcdefghijklmnopqrstuvwx…');

    // Empty inputs
    expect(resolveNonOverlappingLabels([], [], [])).toEqual({ labelBoxes: [] });

    // Multiple isSeed nodes, zero-length span, empty spans, empty edgeMap, empty zone
    const nodes: LabelPlacerNode[] = [
      {
        id: 'seed-1',
        label: 'primary-seed-hub-with-very-long-label-name',
        x: 0,
        y: 0,
        isSeed: true,
        style: 'hub',
        preferredDir: 'S',
        labelOffset: [0, 0],
        labelAnchor: 'middle'
      },
      {
        id: 'seed-2',
        label: 'secondary-seed-hub',
        x: 20,
        y: 10,
        isSeed: true,
        style: 'hub',
        preferredDir: 'N',
        labelOffset: [0, 0],
        labelAnchor: 'middle'
      }
    ];

    const edges: LabelPlacerEdge[] = [
      {
        id: 'e-zero',
        labelText: 'rel=self',
        spans: [[[10, 5], [10, 5]]],
        perpSign: 1,
        labelPos: [0, 0],
        labelAngle: 45
      },
      {
        id: 'e-empty',
        labelText: 'rel=skipped',
        spans: [],
        perpSign: 1,
        labelPos: [0, 0],
        labelAngle: 0
      },
      {
        id: 'e-multi-span',
        labelText: 'rel=canonical',
        spans: [
          [[0, 0], [10, 0]],
          [[50, 0], [200, 0]]
        ],
        perpSign: 1,
        labelPos: [0, 0],
        labelAngle: 0
      }
    ];

    const zones: LabelPlacerZone[] = [
      {
        id: 'z-poly-only',
        label: 'ZONE POLY ONLY',
        points: [
          [-60, -60],
          [80, -60],
          [80, 60],
          [-60, 60]
        ],
        preferredDir: 'N',
        edgeMap: {},
        labelPos: [0, 0],
        labelAngle: 0,
        labelAnchor: 'middle'
      },
      {
        id: 'z-empty',
        label: 'EMPTY ZONE',
        points: [],
        preferredDir: 'E',
        edgeMap: {},
        labelPos: [0, 0],
        labelAngle: 0,
        labelAnchor: 'middle'
      },
      {
        id: 'z-edgemap-only',
        label: 'EDGEMAP ONLY',
        points: [],
        preferredDir: 'E',
        edgeMap: {
          E: [
            [100, -40],
            [140, 40]
          ]
        },
        labelPos: [0, 0],
        labelAngle: 0,
        labelAnchor: 'middle'
      }
    ];

    const { labelBoxes } = resolveNonOverlappingLabels(nodes, edges, zones);
    // 2 seeds + 2 non-empty edges + 2 non-empty zones = 6
    expect(labelBoxes).toHaveLength(6);
    expect(edges[0].labelAngle).toBe(0);
    assertZeroHardCollisions(labelBoxes, nodes);
  });

  it('places horizontal rel bundle pills, 2-line station labels, and two-part RT-Pxx headers with zero SAT collisions', () => {
    const nodes: LabelPlacerNode[] = [
      {
        id: 'seed',
        label: 'arms-mbon',
        labelLines: ['arms-mbon'],
        x: 0,
        y: 0,
        isSeed: true,
        style: 'hub',
        preferredDir: 'S',
        labelOffset: [0, 58],
        labelAnchor: 'middle'
      },
      {
        id: 'n1',
        label: 'arms-mbon.provenance.linkset.json',
        labelLines: ['·provenance', '.linkset.json'],
        x: 220,
        y: -80,
        style: 'normal',
        preferredDir: 'NE',
        preferredAngleDeg: -20,
        labelOffset: [40, -20],
        labelAnchor: 'start'
      },
      {
        id: 'n2',
        label: 'marineinfo.org/id/dataset/578',
        labelLines: ['dataset: 578'],
        x: -220,
        y: 90,
        style: 'normal',
        preferredDir: 'SW',
        preferredAngleDeg: 158,
        labelOffset: [-40, 20],
        labelAnchor: 'end'
      }
    ];

    const bundles: LabelPlacerBundle[] = [
      {
        id: 'b-alt',
        labelText: 'rel=alternate ×4',
        trunkMid: [110, -40],
        trunkDir: [0.94, -0.34],
        labelPos: [110, -40],
        pillWidth: 132,
        pillHeight: 19
      },
      {
        id: 'b-cite',
        labelText: 'rel=cite-as ×3',
        trunkMid: [-110, 45],
        trunkDir: [-0.92, 0.38],
        labelPos: [-110, 45],
        pillWidth: 118,
        pillHeight: 19
      }
    ];

    const zones: LabelPlacerZone[] = [
      {
        id: 'zone-PT-03',
        label: 'RT-P03 · Content Neg.',
        rtCode: 'RT-P03',
        headerLabel: 'Content Neg.',
        points: [[160, -140], [280, -140], [290, -20], [170, -20]],
        preferredDir: 'NE',
        sectorMidDeg: -20,
        edgeMap: { NE: [[160, -140], [280, -140]] },
        labelPos: [220, -165],
        labelAngle: 0,
        labelAnchor: 'middle',
        headerWidth: 148,
        headerHeight: 22
      }
    ];

    const res = resolveNonOverlappingLabels(nodes, bundles, zones);
    expect(res.labelBoxes).toHaveLength(6);
    assertZeroHardCollisions(res.labelBoxes, nodes);
    expect(zones[0].labelAngle).toBe(0);
    expect(zones[0].headerWidth).toBeGreaterThan(100);
  });
});

function assertLayoutZeroOverlaps(layout: ReturnType<typeof buildHexTopologyLayout>) {
  const boxes = layout.labelBoxes.map(b => b.box);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(obbIntersects(boxes[i], boxes[j], 0)).toBe(false);
    }
    for (const node of layout.nodes) {
      const r = node.style === 'hub' ? HEX_GRID_TOKENS.hub_outer_r : HEX_GRID_TOKENS.node_r;
      const hexObs = { cx: node.x, cy: node.y, halfW: r + 6, halfH: r + 6, angleDeg: 0 };
      expect(obbIntersects(boxes[i], hexObs, 0)).toBe(false);
    }
  }
}

function assertZeroOverlaps(seedUri: string, links: DiscoveredLink[], showMissingLinks = true, showNonRtLinks = false) {
  const report = evaluateHealthAndGaps(seedUri, links);
  const layout = buildHexTopologyLayout(seedUri, links, {
    showMissingLinks,
    showNonRtLinks,
    report
  });
  assertLayoutZeroOverlaps(layout);
}

function convexPolygonsOverlap(polyA: Point[], polyB: Point[]): boolean {
  if (polyA.length < 3 || polyB.length < 3) return false;
  for (const poly of [polyA, polyB]) {
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[(i + 1) % poly.length];
      const nx = -(by - ay);
      const ny = bx - ax;
      const len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      const ux = nx / len;
      const uy = ny / len;

      let minA = Number.POSITIVE_INFINITY;
      let maxA = Number.NEGATIVE_INFINITY;
      for (const [px, py] of polyA) {
        const proj = px * ux + py * uy;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }
      let minB = Number.POSITIVE_INFINITY;
      let maxB = Number.NEGATIVE_INFINITY;
      for (const [px, py] of polyB) {
        const proj = px * ux + py * uy;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }
      if (maxA <= minB + 1e-6 || maxB <= minA + 1e-6) return false;
    }
  }
  return true;
}

function assertLayoutZonesDisjoint(zones: ReturnType<typeof buildHexTopologyLayout>['zones']) {
  for (let i = 0; i < zones.length; i++) {
    for (let j = i + 1; j < zones.length; j++) {
      expect(
        convexPolygonsOverlap(zones[i].points, zones[j].points),
        `Zones ${zones[i].patternKey} and ${zones[j].patternKey} overlap`
      ).toBe(false);
    }
  }
}

function assertZonesDisjoint(seedUri: string, links: DiscoveredLink[], showMissingLinks = true, showNonRtLinks = false) {
  const report = evaluateHealthAndGaps(seedUri, links);
  const layout = buildHexTopologyLayout(seedUri, links, {
    showMissingLinks,
    showNonRtLinks,
    report
  });
  assertLayoutZonesDisjoint(layout.zones);
}

describe('Hex-Lace Zero-Overlap Invariant Across Real Scenarios', () => {
  it('enforces zero label-vs-label and label-vs-hex overlaps across dense and multi-pattern graphs', () => {
    // 1. 0-link fresh URI baseline
    assertZeroOverlaps('https://example.org/fresh-resource', [], true, false);

    // 2. 2-pattern bidirectional RT-P01 + RT-P04
    assertZeroOverlaps('https://example.org/ds', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/ds', rel: 'describes', anchor: 'https://example.org/meta.jsonld', source: 'linkset' },
      { target: 'https://doi.org/10.14284/123', rel: 'cite-as', source: 'link-header' }
    ]);

    // 3. All-9-patterns + Non-RT (10 subgroups simultaneously) with missing gaps enabled
    assertZeroOverlaps('https://example.org/all-patterns', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/part-prof', rel: 'http://schema.org/hasPart', anchor: 'https://w3id.org/ro/crate/1.1', source: 'linkset' },
      { target: 'https://example.org/all.ttl', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/openapi.json', rel: 'service-desc', source: 'link-header' },
      { target: 'https://example.org/sitemap.xml', rel: 'sitemap', source: 'sitemap-xml' },
      { target: 'https://example.org/item/1', rel: 'item', source: 'linkset' },
      { target: 'https://example.org/linkset.json', rel: 'linkset', source: 'link-header' },
      { target: 'https://example.org/v2', rel: 'latest-version', source: 'link-header' },
      { target: 'https://example.org/app.css', rel: 'stylesheet', source: 'html-link' }
    ], true, true);

    // 4. High-fanout 8-item RT-P07 graph with missing gaps enabled
    assertZeroOverlaps(
      'https://example.org/catalog',
      Array.from({ length: 8 }, (_, i) => ({
        target: `https://example.org/dataset/item-${i + 1}`,
        rel: 'item',
        source: 'linkset' as const
      })),
      true,
      false
    );
  });

  it('enforces disjoint L0 pattern zone polygons across 4-pattern, 6-pattern, 9-pattern, and shared-target layouts', () => {
    // 4-pattern layout
    assertZonesDisjoint('https://example.org/four-pat', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/all.ttl', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/item/1', rel: 'item', source: 'linkset' }
    ]);

    // 6-pattern layout
    assertZonesDisjoint('https://example.org/six-pat', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/all.ttl', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/openapi.json', rel: 'service-desc', source: 'link-header' },
      { target: 'https://example.org/item/1', rel: 'item', source: 'linkset' },
      { target: 'https://example.org/v2', rel: 'latest-version', source: 'link-header' }
    ]);

    // 9-pattern + Non-RT layout with missing gaps
    assertZonesDisjoint('https://example.org/nine-pat', [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/part-prof', rel: 'http://schema.org/hasPart', anchor: 'https://w3id.org/ro/crate/1.1', source: 'linkset' },
      { target: 'https://example.org/all.ttl', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/openapi.json', rel: 'service-desc', source: 'link-header' },
      { target: 'https://example.org/sitemap.xml', rel: 'sitemap', source: 'sitemap-xml' },
      { target: 'https://example.org/item/1', rel: 'item', source: 'linkset' },
      { target: 'https://example.org/linkset.json', rel: 'linkset', source: 'link-header' },
      { target: 'https://example.org/v2', rel: 'latest-version', source: 'link-header' },
      { target: 'https://example.org/app.css', rel: 'stylesheet', source: 'html-link' }
    ], true, true);

    // Shared target URI across two patterns
    assertZonesDisjoint('https://example.org/shared', [
      { target: 'https://example.org/shared-doc', rel: 'profile', source: 'link-header' },
      { target: 'https://example.org/shared-doc', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/other-meta', rel: 'cite-as', source: 'link-header' }
    ], false, false);
  });

  it('enforces zero overlaps and disjoint zones under 10 populated subgroups with 12-target PT-01 fanout and overflow fanout', () => {
    const seed = 'https://example.org/overflow-high-fanout';
    const pt01Fanout: DiscoveredLink[] = Array.from({ length: 12 }, (_, i) => ({
      target: i === 0 ? 'https://w3id.org/ro/crate/1.1' : `https://example.org/profile-spec-${i + 1}`,
      rel: 'profile',
      source: 'link-header' as const
    }));
    const pt01Parts: DiscoveredLink[] = Array.from({ length: 6 }, (_, i) => ({
      target: `https://example.org/part-prof-${i + 1}`,
      rel: 'http://schema.org/hasPart',
      anchor: `https://example.org/profile-spec-${i + 7}`,
      source: 'linkset' as const
    }));
    const pt09Fanout: DiscoveredLink[] = Array.from({ length: 6 }, (_, i) => ({
      target: `https://example.org/v${i + 2}`,
      rel: 'latest-version',
      source: 'link-header' as const
    }));
    const links: DiscoveredLink[] = [
      ...pt01Fanout,
      ...pt01Parts,
      { target: 'https://example.org/all.ttl', rel: 'alternate', source: 'link-header' },
      { target: 'https://example.org/meta.jsonld', rel: 'describedby', source: 'link-header' },
      { target: 'https://example.org/openapi.json', rel: 'service-desc', source: 'link-header' },
      { target: 'https://example.org/sitemap.xml', rel: 'sitemap', source: 'sitemap-xml' },
      { target: 'https://example.org/item/1', rel: 'item', source: 'linkset' },
      { target: 'https://example.org/linkset.json', rel: 'linkset', source: 'link-header' },
      ...pt09Fanout,
      { target: 'https://example.org/app.css', rel: 'stylesheet', source: 'html-link' }
    ];

    const report = evaluateHealthAndGaps(seed, links);
    const layout = buildHexTopologyLayout(seed, links, {
      showMissingLinks: true,
      showNonRtLinks: true,
      report
    });
    expect(layout.zones).toHaveLength(10);

    assertLayoutZeroOverlaps(layout);
    assertLayoutZonesDisjoint(layout.zones);
  });
});
