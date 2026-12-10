import dagre from '@dagrejs/dagre';
import { MarkerType, Position } from '@xyflow/react';

const NODE_WIDTH = 220;
const NODE_HEIGHT = 68;

export function buildReactFlowGraph({
  graph,
  highlightedCycle = null,
  selectedNodeId = null,
  showCyclesOnly = false,
}) {
  const rawNodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const rawEdges = Array.isArray(graph?.edges) ? graph.edges : [];
  const cycleGroups = Array.isArray(graph?.cycleGroups) ? graph.cycleGroups : [];

  const allCycleMembers = new Set();
  for (const group of cycleGroups) {
    for (const member of group) {
      allCycleMembers.add(member);
    }
  }

  const activeCycleSet = highlightedCycle ? new Set(highlightedCycle) : null;

  const visibleNodes = showCyclesOnly
    ? rawNodes.filter((n) => allCycleMembers.has(n.id))
    : rawNodes;
  const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = rawEdges.filter(
    (e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target),
  );

  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({
    rankdir: 'LR',
    nodesep: 42,
    ranksep: 88,
    marginx: 24,
    marginy: 24,
  });

  for (const node of visibleNodes) {
    dagreGraph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }

  for (const edge of visibleEdges) {
    dagreGraph.setEdge(edge.source, edge.target);
  }

  if (visibleNodes.length > 0) {
    dagre.layout(dagreGraph);
  }

  const nodes = visibleNodes.map((node) => {
    const pos = dagreGraph.node(node.id);
    const inCycle = allCycleMembers.has(node.id);
    const isHighlighted = activeCycleSet ? activeCycleSet.has(node.id) : false;

    return {
      id: node.id,
      type: 'dependencyNode',
      position: {
        x: (pos?.x ?? 0) - NODE_WIDTH / 2,
        y: (pos?.y ?? 0) - NODE_HEIGHT / 2,
      },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      data: {
        path: node.path,
        lines: node.lines,
        complexity: node.complexity,
        inCycle,
        isHighlighted,
        isSelected: selectedNodeId === node.id,
      },
    };
  });

  const edges = visibleEdges.map((edge) => {
    const isCycleEdge =
      activeCycleSet !== null
        ? activeCycleSet.has(edge.source) && activeCycleSet.has(edge.target)
        : allCycleMembers.has(edge.source) &&
          allCycleMembers.has(edge.target) &&
          cycleGroups.some((g) => g.includes(edge.source) && g.includes(edge.target));

    return {
      id: `${edge.source}=>${edge.target}`,
      source: edge.source,
      target: edge.target,
      animated: isCycleEdge,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: isCycleEdge ? '#f59e0b' : '#64748b',
      },
      style: {
        stroke: isCycleEdge ? '#f59e0b' : '#64748b',
        strokeWidth: isCycleEdge ? 2.2 : 1.4,
      },
    };
  });

  return { nodes, edges };
}
