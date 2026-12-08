import { describe, it, expect } from 'vitest';
import { resolveNonOverlappingLabels } from '../src/ui/graph/hex-lace/label-placer';
import { obbIntersects } from '../src/ui/graph/hex-lace/lattice';

describe('Hex-Lace Collision-Free Label Placer', () => {
  it('resolves overlapping candidate labels for hub, edge, station, and zone without OBB collisions', () => {
    const nodes = [
      {
        id: 'https://example.org/seed',
        label: 'seed-dataset',
        x: 0,
        y: 0,
        isSeed: true,
        style: 'hub' as const,
        preferredDir: 'S' as const,
        labelOffset: [0, 41] as [number, number],
        labelAnchor: 'middle' as const
      },
      {
        id: 'https://example.org/a',
        label: 'profile-spec',
        x: 180,
        y: 0,
        isSeed: false,
        style: 'normal' as const,
        preferredDir: 'E' as const,
        labelOffset: [30, 4] as [number, number],
        labelAnchor: 'start' as const
      },
      {
        id: 'https://example.org/b',
        label: 'profile-desc',
        x: 180,
        y: 39,
        isSeed: false,
        style: 'normal' as const,
        preferredDir: 'E' as const,
        labelOffset: [30, 4] as [number, number],
        labelAnchor: 'start' as const
      }
    ];

    const edges = [
      {
        id: 'e1',
        labelText: 'rel=profile',
        spans: [[[26, 0], [161.5, 0]] as [[number, number], [number, number]]],
        perpSign: 1,
        labelPos: [95, 10] as [number, number],
        labelAngle: 0
      },
      {
        id: 'e2',
        labelText: 'rel=type',
        spans: [[[26, 5], [161.5, 36]] as [[number, number], [number, number]]],
        perpSign: -1,
        labelPos: [95, 10] as [number, number],
        labelAngle: 15
      }
    ];

    const zones = [
      {
        id: 'zone-PT-01',
        label: 'RT-P01 · PROFILE CONFORMITY',
        points: [[140, -35], [220, -35], [240, 20], [220, 75], [140, 75], [120, 20]] as Array<[number, number]>,
        preferredDir: 'E' as const,
        edgeMap: {
          E: [[220, -35], [240, 20]] as [[number, number], [number, number]],
          NE: [[140, -35], [220, -35]] as [[number, number], [number, number]],
          SE: [[220, 75], [140, 75]] as [[number, number], [number, number]]
        },
        labelPos: [230, 0] as [number, number],
        labelAngle: 0,
        labelAnchor: 'middle' as const
      }
    ];

    const { labelBoxes } = resolveNonOverlappingLabels(nodes, edges, zones);
    expect(labelBoxes).toHaveLength(6);

    for (let i = 0; i < labelBoxes.length; i++) {
      for (let j = i + 1; j < labelBoxes.length; j++) {
        expect(obbIntersects(labelBoxes[i].box, labelBoxes[j].box, 0)).toBe(false);
      }
    }
  });
});
