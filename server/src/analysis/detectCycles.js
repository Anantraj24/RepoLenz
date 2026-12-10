function compareStrings(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function detectCycleGroups(nodes, edges) {
  const nodeIds = nodes
    .map((node) => (typeof node === 'string' ? node : node.id))
    .sort(compareStrings);
  const adjacency = new Map();

  for (const id of nodeIds) {
    adjacency.set(id, new Set());
  }

  for (const edge of edges) {
    if (adjacency.has(edge.source) && adjacency.has(edge.target)) {
      adjacency.get(edge.source).add(edge.target);
    }
  }

  let currentIndex = 0;
  const indices = new Map();
  const lowLink = new Map();
  const onStack = new Set();
  const stack = [];
  const cycleGroups = [];

  function strongConnect(nodeId) {
    indices.set(nodeId, currentIndex);
    lowLink.set(nodeId, currentIndex);
    currentIndex += 1;
    stack.push(nodeId);
    onStack.add(nodeId);

    const neighbors = Array.from(adjacency.get(nodeId)).sort(compareStrings);
    for (const neighborId of neighbors) {
      if (!indices.has(neighborId)) {
        strongConnect(neighborId);
        lowLink.set(nodeId, Math.min(lowLink.get(nodeId), lowLink.get(neighborId)));
      } else if (onStack.has(neighborId)) {
        lowLink.set(nodeId, Math.min(lowLink.get(nodeId), indices.get(neighborId)));
      }
    }

    if (lowLink.get(nodeId) === indices.get(nodeId)) {
      const scc = [];
      while (true) {
        const member = stack.pop();
        onStack.delete(member);
        scc.push(member);
        if (member === nodeId) {
          break;
        }
      }

      if (scc.length > 1 || (scc.length === 1 && adjacency.get(scc[0]).has(scc[0]))) {
        scc.sort(compareStrings);
        cycleGroups.push(scc);
      }
    }
  }

  for (const nodeId of nodeIds) {
    if (!indices.has(nodeId)) {
      strongConnect(nodeId);
    }
  }

  cycleGroups.sort((a, b) => compareStrings(a[0], b[0]));
  return cycleGroups;
}
