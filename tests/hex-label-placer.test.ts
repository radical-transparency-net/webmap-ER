import { describe, it, expect } from 'vitest';
import {
  resolveNonOverlappingLabels,
  displayNodeLabel,
  measureBundlePillSize,
  measureZoneHeaderSize,
  measureSeedPillObb,
  LabelPlacerNode,
  LabelPlacerBundle,
  LabelPlacerEdge,
  LabelPlacerZone
} from '../src/ui/graph/hex-lace/label-placer';
import {
  CompassDir,
  OrientedBox,
  Point,
  obbIntersects,
  obbIntersectsConvexPolygon,
  measureMultiLineObb
} from '../src/ui/graph/hex-lace/lattice';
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

  it('keeps Pass 4 zone header badges clear of non-owner adjacent zone polygons', () => {
    const headerDims1 = measureZoneHeaderSize('RT-P01', 'Profiles');
    const zone1: LabelPlacerZone = {
      id: 'zone-1',
      label: 'RT-P01 · Profiles',
      rtCode: 'RT-P01',
      headerLabel: 'Profiles',
      points: [
        [-100, -35],
        [0, -35],
        [20, 0],
        [0, 35],
        [-100, 35]
      ],
      preferredDir: 'E',
      sectorMidDeg: 0,
      edgeMap: {
        E: [
          [0, -35],
          [20, 0]
        ],
        NE: [
          [-100, -35],
          [0, -35]
        ],
        SE: [
          [0, 35],
          [-100, 35]
        ]
      },
      labelPos: [46, 0],
      labelAngle: 0,
      labelAnchor: 'middle'
    };

    const zone2: LabelPlacerZone = {
      id: 'zone-2',
      label: 'RT-P03 · Content Neg.',
      rtCode: 'RT-P03',
      headerLabel: 'Content Neg.',
      points: [
        [35, -90],
        [210, -90],
        [210, 90],
        [35, 90]
      ],
      preferredDir: 'E',
      sectorMidDeg: 0,
      edgeMap: {
        E: [
          [210, -90],
          [210, 90]
        ]
      },
      labelPos: [236, 0],
      labelAngle: 0,
      labelAnchor: 'middle'
    };

    const naiveZone1Box: OrientedBox = {
      cx: 46,
      cy: 0,
      halfW: headerDims1.width * 0.5,
      halfH: headerDims1.height * 0.5,
      angleDeg: 0
    };
    expect(obbIntersectsConvexPolygon(naiveZone1Box, zone2.points, 0)).toBe(true);

    const nodes: LabelPlacerNode[] = [];
    const res = resolveNonOverlappingLabels(nodes, [], [zone1, zone2]);
    const zone1HeaderBox = res.labelBoxes.find(b => b.kind === 'zone' && b.id === 'zone-1')?.box;
    const zone2HeaderBox = res.labelBoxes.find(b => b.kind === 'zone' && b.id === 'zone-2')?.box;
    expect(zone1HeaderBox).toBeDefined();
    expect(zone2HeaderBox).toBeDefined();
    expect(obbIntersectsConvexPolygon(zone1HeaderBox!, zone2.points, 0)).toBe(false);
    expect(obbIntersectsConvexPolygon(zone2HeaderBox!, zone1.points, 0)).toBe(false);
    assertZeroHardCollisions(res.labelBoxes, nodes);
  });

  it('auto-sizes bundle pills and zone headers when explicit dimensions are omitted', () => {
    const pillDims = measureBundlePillSize('rel=alternate ×4');
    const headerDims = measureZoneHeaderSize('RT-P01', 'Profiles');
    expect(pillDims.width).toBeGreaterThan(0);
    expect(pillDims.height).toBeGreaterThan(0);
    expect(headerDims.width).toBeGreaterThan(0);
    expect(headerDims.height).toBeGreaterThan(0);
    expect(headerDims.capWidth).toBeGreaterThan(0);

    const bundle: LabelPlacerBundle = {
      id: 'b-auto',
      labelText: 'rel=alternate ×4',
      trunkMid: [110, 0],
      trunkDir: [1, 0],
      labelPos: [110, 0]
    };

    const zone: LabelPlacerZone = {
      id: 'z-auto',
      label: 'RT-P01 · Profiles',
      rtCode: 'RT-P01',
      headerLabel: 'Profiles',
      points: [
        [180, -40],
        [280, -40],
        [280, 40],
        [180, 40]
      ],
      preferredDir: 'E',
      sectorMidDeg: 0,
      edgeMap: {
        E: [
          [280, -40],
          [280, 40]
        ]
      },
      labelPos: [310, 0],
      labelAngle: 0,
      labelAnchor: 'middle'
    };

    const res = resolveNonOverlappingLabels([], [bundle], [zone]);
    const bundleBox = res.labelBoxes.find(b => b.kind === 'bundle' && b.id === 'b-auto')?.box;
    const zoneBox = res.labelBoxes.find(b => b.kind === 'zone' && b.id === 'z-auto')?.box;

    expect(bundleBox).toBeDefined();
    expect(zoneBox).toBeDefined();
    expect(bundleBox!.halfW * 2).toBeCloseTo(pillDims.width, 6);
    expect(bundleBox!.halfH * 2).toBeCloseTo(pillDims.height, 6);
    expect(zoneBox!.halfW * 2).toBeCloseTo(headerDims.width, 6);
    expect(zoneBox!.halfH * 2).toBeCloseTo(headerDims.height, 6);
    expect(zone.headerWidth).toBe(headerDims.width);
    expect(zone.headerHeight).toBe(headerDims.height);
    assertZeroHardCollisions(res.labelBoxes, []);
  });

  it('uses preferredAngleDeg (including large negative angles) to drive Pass 3 direction priority', () => {
    const node: LabelPlacerNode = {
      id: 'n-angle',
      label: 'nw-station',
      x: 0,
      y: 0,
      isSeed: false,
      style: 'normal',
      preferredDir: 'E',
      preferredAngleDeg: -135,
      labelOffset: [0, 0],
      labelAnchor: 'start'
    };

    const res = resolveNonOverlappingLabels([node], [], []);
    expect(node.labelAnchor).toBe('end');
    expect(node.labelOffset[0]).toBeLessThan(0);
    expect(node.labelOffset[1]).toBeLessThan(0);
    assertZeroHardCollisions(res.labelBoxes, [node]);

    const wrappedNode: LabelPlacerNode = {
      id: 'n-angle-neg-wrap',
      label: 'nw-wrapped-station',
      x: 0,
      y: 0,
      isSeed: false,
      style: 'normal',
      preferredDir: 'E',
      preferredAngleDeg: -855,
      labelOffset: [0, 0],
      labelAnchor: 'start'
    };

    const wrappedRes = resolveNonOverlappingLabels([wrappedNode], [], []);
    expect(wrappedNode.labelAnchor).toBe('end');
    expect(wrappedNode.labelOffset[0]).toBeLessThan(0);
    expect(wrappedNode.labelOffset[1]).toBeLessThan(0);
    assertZeroHardCollisions(wrappedRes.labelBoxes, [wrappedNode]);
  });

  it('shifts collided trunkMid bundle pills clear of obstructing node hexes, including omitted or zero trunkDir', () => {
    const node: LabelPlacerNode = {
      id: 'obstructing-node',
      label: 'station',
      x: 100,
      y: 0,
      isSeed: false,
      style: 'normal',
      preferredDir: 'E',
      labelOffset: [0, 0],
      labelAnchor: 'start'
    };

    const bundleWithDir: LabelPlacerBundle = {
      id: 'b-trunk-shift',
      labelText: 'rel=alternate ×4',
      trunkMid: [100, 0],
      trunkDir: [1, 0],
      labelPos: [100, 0]
    };

    const res1 = resolveNonOverlappingLabels([node], [bundleWithDir], []);
    expect(bundleWithDir.labelPos).not.toEqual([100, 0]);
    assertZeroHardCollisions(res1.labelBoxes, [node]);

    const bundleOmittedDir: LabelPlacerBundle = {
      id: 'b-trunk-omitted-dir',
      labelText: 'rel=describedby ×2',
      trunkMid: [100, 0],
      labelPos: [500, 500]
    };

    const res2 = resolveNonOverlappingLabels(
      [{ ...node, labelOffset: [0, 0], labelAnchor: 'start' }],
      [bundleOmittedDir],
      []
    );
    expect(Math.hypot(bundleOmittedDir.labelPos[0] - 100, bundleOmittedDir.labelPos[1])).toBeLessThan(80);
    assertZeroHardCollisions(res2.labelBoxes, [node]);

    const bundleZeroDir: LabelPlacerBundle = {
      id: 'b-trunk-zero-dir',
      labelText: 'rel=cite-as ×2',
      trunkMid: [100, 0],
      trunkDir: [0, 0],
      labelPos: [100, 0]
    };

    const res3 = resolveNonOverlappingLabels(
      [{ ...node, labelOffset: [0, 0], labelAnchor: 'start' }],
      [bundleZeroDir],
      []
    );
    expect(bundleZeroDir.labelPos).not.toEqual([100, 0]);
    assertZeroHardCollisions(res3.labelBoxes, [node]);
  });

  it('clears neighboring boxes cleanly for colliding 2-line labelLines nodes and +10/+4 seed hub pill margins', () => {
    const seedNode: LabelPlacerNode = {
      id: 'seed-hub',
      label: 'arms-mbon-dataset',
      labelLines: ['arms-mbon-dataset'],
      x: 0,
      y: 0,
      isSeed: true,
      style: 'hub',
      preferredDir: 'S',
      labelOffset: [0, 0],
      labelAnchor: 'middle'
    };

    const multiLineA: LabelPlacerNode = {
      id: 'n-multiline-a',
      label: 'arms-mbon.provenance.linkset.json',
      labelLines: ['·provenance', '.linkset.json'],
      x: 180,
      y: 0,
      isSeed: false,
      style: 'normal',
      preferredDir: 'E',
      labelOffset: [0, 0],
      labelAnchor: 'start'
    };

    const multiLineB: LabelPlacerNode = {
      id: 'n-multiline-b',
      label: 'arms-mbon.metadata.linkset.json',
      labelLines: ['·metadata', '.linkset.json'],
      x: 180,
      y: 26,
      isSeed: false,
      style: 'normal',
      preferredDir: 'E',
      labelOffset: [0, 0],
      labelAnchor: 'start'
    };

    // Place a bundle pill directly at the seed hub's primary South slot so the +10/+4 seed margin forces separation
    const adjacentBundle: LabelPlacerBundle = {
      id: 'b-near-seed',
      labelText: 'rel=profile ×3',
      trunkMid: [0, HEX_GRID_TOKENS.hub_outer_r + 22],
      trunkDir: [1, 0],
      labelPos: [0, HEX_GRID_TOKENS.hub_outer_r + 22]
    };

    const res = resolveNonOverlappingLabels([seedNode, multiLineA, multiLineB], [adjacentBundle], []);
    const seedBox = res.labelBoxes.find(b => b.kind === 'node' && b.id === 'seed-hub')?.box;
    const bundleBox = res.labelBoxes.find(b => b.kind === 'bundle' && b.id === 'b-near-seed')?.box;
    const multiABox = res.labelBoxes.find(b => b.kind === 'node' && b.id === 'n-multiline-a')?.box;
    const multiBBox = res.labelBoxes.find(b => b.kind === 'node' && b.id === 'n-multiline-b')?.box;

    expect(seedBox).toBeDefined();
    expect(bundleBox).toBeDefined();
    expect(multiABox).toBeDefined();
    expect(multiBBox).toBeDefined();

    const expectedSeedPill = measureSeedPillObb('arms-mbon-dataset', 0, 0, seedNode.labelAnchor);
    expect(seedBox!.halfW).toBeCloseTo(expectedSeedPill.box.halfW, 6);
    expect(seedBox!.halfH).toBeCloseTo(expectedSeedPill.box.halfH, 6);

    const singleLineBox = measureMultiLineObb(['·provenance'], 0, 0, 'start', 11, 14);
    expect(multiABox!.halfH).toBeGreaterThan(singleLineBox.halfH);
    expect(multiBBox!.halfH).toBeGreaterThan(singleLineBox.halfH);

    expect(obbIntersects(seedBox!, bundleBox!, 0)).toBe(false);
    expect(obbIntersects(multiABox!, multiBBox!, 0)).toBe(false);
    assertZeroHardCollisions(res.labelBoxes, [seedNode, multiLineA, multiLineB]);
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
      { target: 'https://example.org/part-prof-root', rel: 'http://schema.org/hasPart', source: 'linkset' },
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

  it('renders an arms-mbon 32-link topology with zero SAT overlaps, disjoint L0 zones, zero hub-slicing chords, and no mid-word ellipsis', () => {
    const seed = 'https://vliz.be/id/arms-mbon';
    const links: DiscoveredLink[] = [
      { target: 'https://w3id.org/ro/crate/1.1', rel: 'profile', source: 'link-header' },
      { target: 'https://w3id.org/rt/PT-07', rel: 'profile', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.jsonld', rel: 'alternate', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.rdf', rel: 'alternate', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.ttl', rel: 'alternate', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.xml', rel: 'alternate', source: 'link-header' },
      { target: 'https://marineinfo.org/id/dataset/578', rel: 'cite-as', source: 'link-header' },
      { target: 'https://doi.org/10.14284/578', rel: 'cite-as', source: 'link-header' },
      { target: 'https://marineinfo.org/imis/38476', rel: 'cite-as', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.provenance.linkset.json', rel: 'linkset', source: 'link-header' },
      { target: 'https://vliz.be/arms-mbon.conneg.linkset.json', rel: 'linkset', source: 'link-header' },
      // Intentional http/trailing-slash duplicate reaching an already-placed resource via another rel
      { target: 'http://vliz.be/arms-mbon.jsonld/', rel: 'describedby', source: 'linkset' },
      { target: 'https://vliz.be/marine-genomic-dataset-profile', rel: 'describedby', source: 'link-header' },
      { target: 'https://vliz.be/catalog', rel: 'item', source: 'link-header' },
      { target: 'https://marineinfo.org/catalog', rel: 'collection', source: 'link-header' },
      { target: 'https://vliz.be/api/openapi.json', rel: 'service-desc', source: 'link-header' },
      { target: 'https://vliz.be/sitemap.xml', rel: 'sitemap', source: 'sitemap-xml' },
      { target: 'https://vliz.be/v2/arms-mbon', rel: 'latest-version', source: 'link-header' },
      // Hop 2 & Hop 3 children
      { target: 'https://vliz.be/crate-part-a', rel: 'http://schema.org/hasPart', anchor: 'https://w3id.org/ro/crate/1.1', source: 'linkset' },
      { target: 'https://vliz.be/crate-part-b', rel: 'http://schema.org/hasPart', anchor: 'https://w3id.org/ro/crate/1.1', source: 'linkset' },
      { target: 'https://vliz.be/crate-leaf', rel: 'http://schema.org/hasPart', anchor: 'https://vliz.be/crate-part-a', source: 'linkset' },
      // Cross-sector link between Hop 1 stations
      { target: 'http://vliz.be/arms-mbon.rdf/', rel: 'describes', anchor: 'https://vliz.be/arms-mbon.provenance.linkset.json', source: 'linkset' }
    ];

    const report = evaluateHealthAndGaps(seed, links);
    const layout = buildHexTopologyLayout(seed, links, {
      showMissingLinks: true,
      report,
      deducedPatternId: 'PT-01'
    });

    assertLayoutZeroOverlaps(layout);
    assertLayoutZonesDisjoint(layout.zones);

    // No truncated '...' on provenance/conneg linksets
    const prov = layout.nodes.find(n => n.fullUri.includes('provenance.linkset.json'));
    const conneg = layout.nodes.find(n => n.fullUri.includes('conneg.linkset.json'));
    expect(prov?.labelLines.join('')).toBe('·provenance.linkset.json');
    expect(conneg?.labelLines.join('')).toBe('·conneg.linkset.json');
    expect(prov?.labelLines.join('')).not.toContain('…');

    // Bundle pills collapse repeated rel=alternate & rel=cite-as
    expect(layout.edgeBundles.find(b => b.rel === 'alternate')?.labelText).toBe('rel=alternate ×4');
    expect(layout.edgeBundles.find(b => b.rel === 'cite-as')?.labelText).toBe('rel=cite-as ×3');

    // Cross-sector describes chord must take a bypass channel strictly outside the central hub
    const describesEdge = layout.edges.find(e => e.rel === 'describes');
    expect(describesEdge).toBeDefined();
    expect(describesEdge!.spans.length).toBeGreaterThan(0);
    for (const [s0, s1] of describesEdge!.spans) {
      expect(Math.hypot(0.5 * (s0[0] + s1[0]), 0.5 * (s0[1] + s1[1]))).toBeGreaterThan(
        HEX_GRID_TOKENS.hub_outer_r
      );
    }
  });

  it('computes 1:1 SAT OBB bounds via measureSeedPillObb for short 2-char seed stems and start/middle/end anchors', () => {
    const startPill = measureSeedPillObb('ds', 100, 50, 'start');
    expect(startPill.width).toBe(84);
    expect(startPill.height).toBe(24);
    expect(startPill.cx).toBe(100 + (42 - 4));
    expect(startPill.cy).toBe(50);
    expect(startPill.box).toEqual({
      cx: startPill.cx,
      cy: startPill.cy,
      halfW: 42,
      halfH: 12,
      angleDeg: 0
    });

    const endPill = measureSeedPillObb('ds', 100, 50, 'end');
    expect(endPill.cx).toBe(100 - (42 - 4));
    expect(endPill.cy).toBe(50);

    const midPill = measureSeedPillObb('ds', 100, 50, 'middle');
    expect(midPill.cx).toBe(100);
    expect(midPill.cy).toBe(50);

    const seedNode: LabelPlacerNode = {
      id: 'https://example.org/ds',
      label: 'ds',
      labelLines: ['ds'],
      x: 0,
      y: 0,
      isSeed: true,
      style: 'hub',
      preferredDir: 'S',
      labelOffset: [0, 0],
      labelAnchor: 'middle'
    };
    const { labelBoxes } = resolveNonOverlappingLabels([seedNode], [], []);
    expect(labelBoxes).toHaveLength(1);
    const expected = measureSeedPillObb(
      'ds',
      seedNode.x + seedNode.labelOffset[0],
      seedNode.y + seedNode.labelOffset[1],
      seedNode.labelAnchor
    );
    expect(labelBoxes[0].box).toEqual(expected.box);
  });
});
