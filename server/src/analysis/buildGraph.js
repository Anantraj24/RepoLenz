function compareStrings(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function buildDependencyGraph(analyzedFiles) {
  const sortedFiles = [...analyzedFiles].sort((a, b) => compareStrings(a.path, b.path));
  const nodeIds = new Set(sortedFiles.map((file) => file.path));

  const nodes = sortedFiles.map((file) => ({
    id: file.path,
    path: file.path,
    complexity: file.maxComplexity,
    lines: file.physicalLines,
  }));

  const seenEdges = new Set();
  const edges = [];

  for (const file of sortedFiles) {
    const resolvedImports = Array.isArray(file.resolvedImports) ? file.resolvedImports : [];
    for (const entry of resolvedImports) {
      if (entry.resolution?.category !== 'internal') {
        continue;
      }
      const target = entry.resolution.resolvedPath;
      if (!nodeIds.has(target)) {
        continue;
      }
      const edgeKey = `${file.path}=>${target}`;
      if (seenEdges.has(edgeKey)) {
        continue;
      }
      seenEdges.add(edgeKey);
      edges.push({
        source: file.path,
        target,
      });
    }
  }

  edges.sort((a, b) => {
    const sourceCmp = compareStrings(a.source, b.source);
    if (sourceCmp !== 0) return sourceCmp;
    return compareStrings(a.target, b.target);
  });

  return { nodes, edges };
}
