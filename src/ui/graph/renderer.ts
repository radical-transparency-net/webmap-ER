import { DiscoveredLink } from '../../core/wrx/types';
import { DiagnosticReport } from '../../core/triage/diagnostics';
import { RT_RELS, resolveLinkFamily, LinkFamilyKey, PatternGroupKey } from './hex-lace/tokens';
import { buildHexTopologyLayout, HexTopologyLayout } from './hex-lace/topology-layout';
import { renderHexLaceGraph } from './hex-lace/renderer';

export { RT_RELS };

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  x: number;
  y: number;
  isGhost?: boolean;
  rel?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  rel: string;
  familyKey: LinkFamilyKey;
  patternKey: PatternGroupKey;
  dashed: boolean;
}

export interface GraphModel {
  nodes: GraphNode[];
  edges: GraphEdge[];
  hexLayout: HexTopologyLayout;
}

export interface GraphBuildOptions {
  showMissingLinks?: boolean;
  showNonRtLinks?: boolean;
  report?: DiagnosticReport;
  deducedPatternId?: string;
  activePatternId?: string;
}

export function isRtRelation(rel: string): boolean {
  if (!rel) return false;
  return resolveLinkFamily(rel).isRt;
}

export function buildGraphModel(
  seedUri: string,
  links: DiscoveredLink[],
  options?: GraphBuildOptions
): GraphModel {
  const hexLayout = buildHexTopologyLayout(seedUri, links, {
    showMissingLinks: options?.showMissingLinks,
    showNonRtLinks: options?.showNonRtLinks,
    report: options?.report,
    deducedPatternId: options?.deducedPatternId,
    activePatternId: options?.activePatternId
  });

  return {
    nodes: hexLayout.nodes.map(n => ({
      id: n.id,
      label: n.label,
      type: n.isGhost ? 'ghost' : n.stationType,
      x: n.x,
      y: n.y,
      isGhost: n.isGhost,
      rel: n.rel
    })),
    edges: hexLayout.edges.map(e => ({
      source: e.source,
      target: e.target,
      rel: e.rel,
      familyKey: e.familyKey,
      patternKey: e.patternKey,
      dashed: e.dashed
    })),
    hexLayout
  };
}

export function renderSvgGraph(
  container: HTMLElement,
  model: GraphModel,
  onNodeClick?: (id: string) => void,
  selectedNodeId?: string | null,
  highlightedPatternKey?: PatternGroupKey | 'ALL' | null
): SVGSVGElement {
  return renderHexLaceGraph(
    container,
    model.hexLayout,
    { onNodeClick },
    { selectedNodeId, highlightedPatternKey }
  );
}
