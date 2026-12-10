import { ANALYSIS_LIMITS } from './limits.js';

export function calculateHealthScore({
  analyzedFilesCount,
  counts,
  coverage,
  unavailableRules = [],
  timedOut = false,
}) {
  const unavailableSet = Array.from(new Set(unavailableRules)).sort();

  if (analyzedFilesCount === 0) {
    return {
      value: null,
      provisional: true,
      version: ANALYSIS_LIMITS.ANALYZER_VERSION,
      deductions: [],
      unavailableRules: unavailableSet,
    };
  }

  const cycleDeduction = Math.min(30, 6 * (counts.cycleGroups || 0));
  const complexityDeduction = Math.min(30, 3 * (counts.highComplexityFunctions || 0));
  const unusedImportDeduction = Math.min(20, 2 * (counts.unusedImports || 0));

  const unusedDepAvailable = !unavailableSet.includes('POSSIBLY_UNUSED_DEPENDENCY');
  const unresolvedRelativeAvailable = !unavailableSet.includes('UNRESOLVED_RELATIVE_IMPORT');

  const unusedDepDeduction = unusedDepAvailable
    ? Math.min(10, 2 * (counts.unusedDependencyCandidates || 0))
    : 0;
  const unresolvedImportDeduction = unresolvedRelativeAvailable
    ? Math.min(10, 2 * (counts.confirmedUnresolvedRelativeImports || 0))
    : 0;

  const deductions = [
    {
      ruleId: 'CIRCULAR_DEPENDENCY',
      count: counts.cycleGroups || 0,
      points: cycleDeduction,
      maxPoints: 30,
      available: true,
    },
    {
      ruleId: 'HIGH_COMPLEXITY',
      count: counts.highComplexityFunctions || 0,
      points: complexityDeduction,
      maxPoints: 30,
      available: true,
    },
    {
      ruleId: 'UNUSED_IMPORT',
      count: counts.unusedImports || 0,
      points: unusedImportDeduction,
      maxPoints: 20,
      available: true,
    },
    {
      ruleId: 'POSSIBLY_UNUSED_DEPENDENCY',
      count: unusedDepAvailable ? counts.unusedDependencyCandidates || 0 : 0,
      points: unusedDepDeduction,
      maxPoints: 10,
      available: unusedDepAvailable,
    },
    {
      ruleId: 'UNRESOLVED_RELATIVE_IMPORT',
      count: unresolvedRelativeAvailable ? counts.confirmedUnresolvedRelativeImports || 0 : 0,
      points: unresolvedImportDeduction,
      maxPoints: 10,
      available: unresolvedRelativeAvailable,
    },
  ];

  const totalDeduction = deductions.reduce((sum, item) => sum + item.points, 0);
  const value = Math.max(0, Math.min(100, 100 - totalDeduction));

  const provisional = Boolean(
    unavailableSet.length > 0 ||
    coverage.treeTruncated ||
    coverage.skippedFiles > 0 ||
    coverage.parseFailures > 0 ||
    timedOut,
  );

  return {
    value,
    provisional,
    version: ANALYSIS_LIMITS.ANALYZER_VERSION,
    deductions,
    unavailableRules: unavailableSet,
  };
}
