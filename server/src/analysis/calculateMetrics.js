export function calculateMetrics({ analyzedFiles, cycleGroups }) {
  let physicalLines = 0;
  let functions = 0;
  let imports = 0;
  let maxComplexity = null;
  let totalComplexitySum = 0;

  for (const file of analyzedFiles) {
    physicalLines += file.physicalLines;
    functions += file.functionCount;
    imports += file.importCount;

    for (const fn of file.functions) {
      totalComplexitySum += fn.complexity;
      if (maxComplexity === null || fn.complexity > maxComplexity) {
        maxComplexity = fn.complexity;
      }
    }
  }

  const averageComplexity =
    functions > 0 ? Math.round((totalComplexitySum / functions) * 100) / 100 : null;

  return {
    physicalLines,
    functions,
    imports,
    maxComplexity,
    averageComplexity,
    analyzedFiles: analyzedFiles.length,
    cycleGroups: cycleGroups.length,
  };
}
