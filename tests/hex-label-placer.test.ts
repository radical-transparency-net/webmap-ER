import { describe, it, expect } from 'vitest';
import {
  resolveNonOverlappingLabels,
  displayNodeLabel,
  LabelPlacerNode,
  LabelPlacerEdge,
  LabelPlacerZone
} from '../src/ui/graph/hex-lace/label-placer';
import { CompassDir, OrientedBox, obbIntersects } from '../src/ui/graph/hex-lace/lattice';
import { HEX_GRID_TOKENS } from '../src/ui/graph/hex-lace/tokens';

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
});
