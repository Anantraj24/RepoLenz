import { ANALYSIS_LIMITS } from './limits.js';
import { parseSourceFile } from './parser.js';
import { extractImportsFromAst } from './extractImports.js';
import { resolveImportSpecifier } from './resolveImports.js';
import { buildDependencyGraph } from './buildGraph.js';
import { detectCycleGroups } from './detectCycles.js';
import { calculateComplexityFromAst } from './calculateComplexity.js';
import { detectUnusedImportsFromAst } from './detectUnusedImports.js';
import { detectUnusedDependencies } from './detectUnusedDependencies.js';
import { calculateMetrics } from './calculateMetrics.js';
import { calculateHealthScore } from './calculateHealthScore.js';
import { generateIssues } from './generateIssues.js';

const SKIPPED_ELIGIBLE_REASONS = new Set([
  'file_too_large',
  'file_limit_exceeded',
  'total_source_budget_exceeded',
  'scan_timeout',
  'blob_fetch_failed',
  'malformed_blob',
  'binary_blob',
  'blob_too_large',
  'missing_sha',
]);

function collectWorkspaceNames(manifest) {
  const names = new Set();
  if (manifest && typeof manifest.name === 'string' && manifest.name.trim()) {
    names.add(manifest.name.trim());
  }
  const deps = manifest?.dependencies;
  if (deps && typeof deps === 'object') {
    for (const [pkg, version] of Object.entries(deps)) {
      if (typeof version === 'string' && version.startsWith('workspace:')) {
        names.add(pkg);
      }
    }
  }
  return names;
}

function buildRecommendations({ counts, unavailableRules, coverage }) {
  const recommendations = [];

  if (counts.cycleGroups > 0) {
    recommendations.push({
      ruleId: 'CIRCULAR_DEPENDENCY',
      title: 'Break circular import groups',
      description: `${counts.cycleGroups} strongly connected component cycle(s) detected. Extract shared contracts or utilities into standalone leaf modules.`,
    });
  }

  if (counts.highComplexityFunctions > 0) {
    recommendations.push({
      ruleId: 'HIGH_COMPLEXITY',
      title: 'Simplify complex functions',
      description: `${counts.highComplexityFunctions} function(s) exceeded estimated cyclomatic complexity 10. Decompose branches into smaller pure helpers.`,
    });
  }

  if (counts.unusedImports > 0) {
    recommendations.push({
      ruleId: 'UNUSED_IMPORT',
      title: 'Clean up unused import bindings',
      description: `${counts.unusedImports} unused static import binding(s) found via scope binding analysis.`,
    });
  }

  if (counts.confirmedUnresolvedRelativeImports > 0) {
    recommendations.push({
      ruleId: 'UNRESOLVED_RELATIVE_IMPORT',
      title: 'Verify unresolved local imports',
      description: `${counts.confirmedUnresolvedRelativeImports} relative import(s) did not match repository files on this commit.`,
    });
  }

  if (counts.unusedDependencyCandidates > 0) {
    recommendations.push({
      ruleId: 'POSSIBLY_UNUSED_DEPENDENCY',
      title: 'Review candidate unused runtime dependencies',
      description: `${counts.unusedDependencyCandidates} package.json runtime dependency candidate(s) were not seen in static imports; verify CLI scripts, configs, and dynamic imports first.`,
    });
  }

  if (coverage.status !== 'complete' || unavailableRules.length > 0) {
    recommendations.push({
      ruleId: 'COVERAGE_LIMITATION',
      title: 'Account for scan coverage boundaries',
      description:
        'This report reflects bounded static analysis only; truncated trees, file caps, parse failures, or non-literal imports limit rule completeness.',
    });
  }

  return recommendations;
}

export function analyzeRepository(snapshot) {
  const fetchedFiles = Array.isArray(snapshot?.fetchedFiles) ? snapshot.fetchedFiles : [];
  const failedFiles = Array.isArray(snapshot?.failedFiles) ? snapshot.failedFiles : [];
  const skippedReasons = { ...(snapshot?.skippedReasons || {}) };
  const treeTruncated = Boolean(snapshot?.treeTruncated || snapshot?.treeEnumerationCapped);
  const timedOut = Boolean(snapshot?.timedOut);
  const totalBudgetExceeded = Boolean(snapshot?.totalBudgetExceeded);
  const eligibleFilesCount = Number(snapshot?.eligibleFilesCount ?? fetchedFiles.length);
  const attemptedFilesCount = Number(snapshot?.attemptedFilesCount ?? fetchedFiles.length);
  const knownSourcePaths =
    snapshot?.knownSourcePaths instanceof Set
      ? snapshot.knownSourcePaths
      : new Set(snapshot?.knownSourcePaths || fetchedFiles.map((f) => f.path));
  const knownBlobPaths =
    snapshot?.knownBlobPaths instanceof Set
      ? snapshot.knownBlobPaths
      : new Set(snapshot?.knownBlobPaths || []);

  const parsedFiles = [];
  const parseFailures = [];
  const fileRecords = [];

  const sortedInputFiles = [...fetchedFiles].sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
  );

  for (const file of sortedInputFiles) {
    const parsed = parseSourceFile(file.path, file.content);
    if (!parsed.ok) {
      parseFailures.push(parsed);
      fileRecords.push({
        path: file.path,
        status: 'parse_error',
        lines: parsed.physicalLines,
        complexity: null,
      });
      continue;
    }

    const extracted = extractImportsFromAst(parsed.ast);
    const complexity = calculateComplexityFromAst(parsed.ast);
    const unusedImports = detectUnusedImportsFromAst(parsed.ast);

    parsedFiles.push({
      path: file.path,
      physicalLines: parsed.physicalLines,
      extractedImports: extracted.imports,
      unsupportedImports: extracted.unsupportedImports,
      functions: complexity.functions,
      functionCount: complexity.functionCount,
      maxComplexity: complexity.maxComplexity,
      averageComplexity: complexity.averageComplexity,
      highComplexityFunctions: complexity.highComplexityFunctions,
      unusedImports,
      importCount: extracted.imports.length + extracted.unsupportedImports.length,
    });

    fileRecords.push({
      path: file.path,
      status: 'analyzed',
      lines: parsed.physicalLines,
      complexity: complexity.maxComplexity,
    });
  }

  const recordedPaths = new Set(fileRecords.map((f) => f.path));

  for (const failed of failedFiles) {
    if (!recordedPaths.has(failed.path)) {
      recordedPaths.add(failed.path);
      fileRecords.push({
        path: failed.path,
        status: 'failed',
        lines: null,
        complexity: null,
      });
    }
  }

  for (const skipped of snapshot?.skippedFiles || []) {
    if (SKIPPED_ELIGIBLE_REASONS.has(skipped.reason) && !recordedPaths.has(skipped.path)) {
      recordedPaths.add(skipped.path);
      fileRecords.push({
        path: skipped.path,
        status: 'skipped',
        lines: null,
        complexity: null,
      });
    }
  }

  fileRecords.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  const analyzedPathSet = new Set(parsedFiles.map((f) => f.path));
  const workspacePackageNames = collectWorkspaceNames(snapshot?.manifest);
  const treeMetadataComplete = !treeTruncated && !snapshot?.treeEnumerationCapped;

  const observedExternalPackages = new Set();
  const observedBuiltins = new Set();
  const unknownImports = [];
  let confirmedUnresolvedRelativeImports = 0;

  for (const file of parsedFiles) {
    file.resolvedImports = file.extractedImports.map((imp) => {
      const resolution = resolveImportSpecifier({
        importerPath: file.path,
        specifier: imp.source,
        analyzedPaths: analyzedPathSet,
        knownSourcePaths,
        knownBlobPaths,
        treeMetadataComplete,
        workspacePackageNames,
      });

      if (resolution.category === 'external') {
        observedExternalPackages.add(resolution.packageName);
      } else if (resolution.category === 'builtin') {
        observedBuiltins.add(resolution.target);
      } else if (resolution.category === 'unresolved_relative') {
        confirmedUnresolvedRelativeImports += 1;
      } else if (resolution.category === 'unknown' || resolution.category === 'unknown_relative') {
        unknownImports.push({
          path: file.path,
          line: imp.line,
          specifier: imp.source,
          reason: resolution.reason,
        });
      }

      return { ...imp, resolution };
    });

    for (const unsupported of file.unsupportedImports) {
      unknownImports.push({
        path: file.path,
        line: unsupported.line,
        specifier: null,
        reason: unsupported.kind,
      });
    }
  }

  const graph = buildDependencyGraph(parsedFiles);
  const cycleGroups = detectCycleGroups(graph.nodes, graph.edges);
  const metrics = calculateMetrics({ analyzedFiles: parsedFiles, cycleGroups });

  let skippedEligibleCount = 0;
  for (const [reason, count] of Object.entries(skippedReasons)) {
    if (SKIPPED_ELIGIBLE_REASONS.has(reason)) {
      skippedEligibleCount += count;
    }
  }

  const analyzedCount = parsedFiles.length;
  const parseFailureCount = parseFailures.length;
  const isCompleteCoverage =
    analyzedCount > 0 &&
    !treeTruncated &&
    !timedOut &&
    !totalBudgetExceeded &&
    skippedEligibleCount === 0 &&
    parseFailureCount === 0;

  const unusedDependencies = detectUnusedDependencies({
    manifest: snapshot?.manifest ?? null,
    manifestStatus: snapshot?.manifestStatus ?? 'missing',
    coverageComplete: isCompleteCoverage,
    observedExternalPackages,
  });

  const unavailableRules = [];
  if (!unusedDependencies.available) {
    unavailableRules.push('POSSIBLY_UNUSED_DEPENDENCY');
  }
  if (!treeMetadataComplete) {
    unavailableRules.push('UNRESOLVED_RELATIVE_IMPORT');
  }

  const limitations = [];
  if (treeTruncated) {
    limitations.push('Git tree enumeration was truncated; repository coverage is incomplete.');
  }
  if (skippedReasons.file_limit_exceeded > 0) {
    limitations.push(
      `${skippedReasons.file_limit_exceeded} eligible file(s) were skipped by the ${ANALYSIS_LIMITS.MAX_FILES}-file scan cap.`,
    );
  }
  if (skippedReasons.file_too_large > 0) {
    limitations.push(
      `${skippedReasons.file_too_large} file(s) exceeded the 100 KiB per-file limit.`,
    );
  }
  if (totalBudgetExceeded) {
    limitations.push('Cumulative 2 MiB decoded source budget was reached.');
  }
  if (timedOut) {
    limitations.push('Scan reached the 25-second execution budget.');
  }
  if (parseFailureCount > 0) {
    limitations.push(`${parseFailureCount} file(s) failed Babel AST parsing.`);
  }
  if (!unusedDependencies.available) {
    limitations.push(
      `Unused runtime dependency candidate rule unavailable (${unusedDependencies.unavailableReason}).`,
    );
  }
  if (unknownImports.length > 0) {
    limitations.push(
      `${unknownImports.length} import(s) use aliases, workspaces, or non-literal specifiers and were marked unknown.`,
    );
  }

  let status = 'complete';
  if (eligibleFilesCount === 0 && analyzedCount === 0 && parseFailureCount === 0) {
    status = 'unsupported';
  } else if (!isCompleteCoverage) {
    status = 'partial';
  }

  const coverage = {
    treeTruncated,
    eligibleFiles: eligibleFilesCount,
    attemptedFiles: attemptedFilesCount,
    analyzedFiles: analyzedCount,
    skippedFiles: skippedEligibleCount,
    parseFailures: parseFailureCount,
    skippedReasons,
    limitations,
    status,
  };

  const highComplexityFunctions = parsedFiles.reduce(
    (sum, file) => sum + file.highComplexityFunctions.length,
    0,
  );
  const unusedImportsCount = parsedFiles.reduce((sum, file) => sum + file.unusedImports.length, 0);

  const counts = {
    cycleGroups: cycleGroups.length,
    highComplexityFunctions,
    unusedImports: unusedImportsCount,
    unusedDependencyCandidates: unusedDependencies.candidates.length,
    confirmedUnresolvedRelativeImports,
  };

  const score = calculateHealthScore({
    analyzedFilesCount: analyzedCount,
    counts,
    coverage,
    unavailableRules,
    timedOut,
  });

  const issues = generateIssues({
    cycleGroups,
    analyzedFiles: parsedFiles,
    parseFailures,
    unusedDependencies,
  });

  const recommendations = buildRecommendations({
    counts,
    unavailableRules,
    coverage,
  });

  return {
    analyzerVersion: ANALYSIS_LIMITS.ANALYZER_VERSION,
    status,
    coverage,
    metrics,
    graph: {
      nodes: graph.nodes,
      edges: graph.edges,
      cycleGroups,
      externalPackages: Array.from(observedExternalPackages).sort(),
      builtinModules: Array.from(observedBuiltins).sort(),
      unknownImports,
    },
    files: fileRecords,
    issues,
    score,
    recommendations,
  };
}
