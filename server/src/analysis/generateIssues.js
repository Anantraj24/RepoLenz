import crypto from 'node:crypto';

const SEVERITY_ORDER = {
  high: 0,
  medium: 1,
  low: 2,
  info: 3,
};

function makeIssueId(ruleId, filePath, line, normalizedTarget) {
  const input = `${ruleId}|${filePath ?? ''}|${line ?? ''}|${normalizedTarget ?? ''}`;
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 16);
}

function boundText(value, maxLen = 220) {
  if (typeof value !== 'string') {
    return null;
  }
  return value.length > maxLen ? `${value.slice(0, maxLen - 3)}...` : value;
}

export function generateIssues({
  cycleGroups = [],
  analyzedFiles = [],
  parseFailures = [],
  unusedDependencies = { available: false, candidates: [] },
}) {
  const issues = [];

  for (const group of cycleGroups) {
    const isSelfLoop = group.length === 1;
    const summaryList = group.slice(0, 5).join(', ');
    const overflowSuffix = group.length > 5 ? ` (+${group.length - 5} more)` : '';
    issues.push({
      id: makeIssueId('CIRCULAR_DEPENDENCY', group[0], null, group.join(',')),
      ruleId: 'CIRCULAR_DEPENDENCY',
      severity: 'medium',
      confidence: 'confirmed-pattern',
      title: isSelfLoop ? 'Self-importing module' : 'Circular dependency group',
      message: isSelfLoop
        ? `Module ${group[0]} imports itself directly.`
        : `${group.length} modules form a strongly connected import cycle.`,
      path: group[0],
      line: null,
      evidence: boundText(`SCC group (${group.length}): ${summaryList}${overflowSuffix}`),
      recommendation:
        'Extract shared types or helpers into a separate lower-level module to break the cycle.',
    });
  }

  for (const file of analyzedFiles) {
    for (const fn of file.highComplexityFunctions || []) {
      issues.push({
        id: makeIssueId('HIGH_COMPLEXITY', file.path, fn.line, fn.name),
        ruleId: 'HIGH_COMPLEXITY',
        severity: 'medium',
        confidence: 'confirmed-pattern',
        title: 'High estimated function complexity',
        message: `Function "${fn.name}" has estimated cyclomatic complexity ${fn.complexity} (threshold > 10).`,
        path: file.path,
        line: fn.line,
        evidence: boundText(`Function "${fn.name}" estimated complexity ${fn.complexity} (> 10)`),
        recommendation:
          'Split conditional branches into smaller pure helper functions with early returns.',
      });
    }

    for (const unused of file.unusedImports || []) {
      issues.push({
        id: makeIssueId(
          'UNUSED_IMPORT',
          file.path,
          unused.line,
          `${unused.source}:${unused.localName}`,
        ),
        ruleId: 'UNUSED_IMPORT',
        severity: 'low',
        confidence: 'confirmed-pattern',
        title: 'Unused import binding',
        message: `Imported binding "${unused.localName}" has no observed scope references in this file.`,
        path: file.path,
        line: unused.line,
        evidence: boundText(`Unused binding "${unused.localName}" from "${unused.source}"`),
        recommendation:
          'Remove the unused import binding if it is not required for side effects or tooling.',
      });
    }

    for (const resolved of file.resolvedImports || []) {
      if (resolved.resolution?.category !== 'unresolved_relative') {
        continue;
      }
      issues.push({
        id: makeIssueId('UNRESOLVED_RELATIVE_IMPORT', file.path, resolved.line, resolved.source),
        ruleId: 'UNRESOLVED_RELATIVE_IMPORT',
        severity: 'low',
        confidence: 'confirmed-pattern',
        title: 'Unresolved relative import',
        message: `Relative import "${resolved.source}" did not match any repository file.`,
        path: file.path,
        line: resolved.line,
        evidence: boundText(
          `Unresolved target "${resolved.source}" (${resolved.resolution.reason})`,
        ),
        recommendation:
          'Verify the relative file path and extension, or confirm whether generated files are missing from the commit.',
      });
    }
  }

  if (unusedDependencies.available) {
    for (const pkgName of unusedDependencies.candidates || []) {
      issues.push({
        id: makeIssueId('POSSIBLY_UNUSED_DEPENDENCY', 'package.json', null, pkgName),
        ruleId: 'POSSIBLY_UNUSED_DEPENDENCY',
        severity: 'info',
        confidence: 'candidate',
        title: 'Possibly unused runtime dependency',
        message: `Runtime dependency "${pkgName}" was not observed in static import statements.`,
        path: 'package.json',
        line: null,
        evidence: boundText(`Runtime dependency "${pkgName}" absent from static imports`),
        recommendation:
          'Verify npm scripts, config files, plugins, and dynamic imports before removing this package.',
      });
    }
  }

  for (const failure of parseFailures) {
    issues.push({
      id: makeIssueId(
        'PARSE_FAILURE',
        failure.path,
        failure.error?.line ?? null,
        failure.error?.reason,
      ),
      ruleId: 'PARSE_FAILURE',
      severity: 'info',
      confidence: 'confirmed-pattern',
      title: 'Source file parse failure',
      message: `Babel could not parse ${failure.path}; metrics and dependencies for this file are excluded.`,
      path: failure.path,
      line: failure.error?.line ?? null,
      evidence: boundText(`Babel parse failure (${failure.error?.reason || 'SYNTAX_ERROR'})`),
      recommendation:
        'Review syntax compatibility for this file; partial analysis continues for remaining files.',
    });
  }

  issues.sort((a, b) => {
    const sevDiff = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
    if (sevDiff !== 0) return sevDiff;
    if (a.ruleId !== b.ruleId) return a.ruleId < b.ruleId ? -1 : 1;
    const pathA = a.path ?? '';
    const pathB = b.path ?? '';
    if (pathA !== pathB) return pathA < pathB ? -1 : 1;
    const lineDiff = (a.line ?? 0) - (b.line ?? 0);
    if (lineDiff !== 0) return lineDiff;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  return issues;
}
