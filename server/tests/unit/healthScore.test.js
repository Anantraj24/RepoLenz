import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { analyzeRepository } from '../../src/analysis/index.js';
import { calculateHealthScore } from '../../src/analysis/calculateHealthScore.js';
import { FIXTURE_SOURCE_FILES } from '../fixtures/source-files.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const sampleRepoFixture = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../fixtures/sample-repository.json'), 'utf8'),
);

describe('analyzeRepository and calculateHealthScore', () => {
  it('computes deterministic metrics, cycles, issues, and exact v1 score on complete fixture repository', () => {
    const knownSourcePaths = new Set(FIXTURE_SOURCE_FILES.map((f) => f.path));

    const report = analyzeRepository({
      repository: sampleRepoFixture.repository,
      fetchedFiles: FIXTURE_SOURCE_FILES,
      failedFiles: [],
      skippedFiles: [{ path: 'dist/bundle.js', reason: 'excluded_directory' }],
      skippedReasons: { excluded_directory: 1 },
      treeTruncated: false,
      treeEnumerationCapped: false,
      eligibleFilesCount: FIXTURE_SOURCE_FILES.length,
      attemptedFilesCount: FIXTURE_SOURCE_FILES.length,
      knownSourcePaths,
      knownBlobPaths: knownSourcePaths,
      manifest: sampleRepoFixture.manifest,
      manifestStatus: sampleRepoFixture.manifestStatus,
      timedOut: false,
      totalBudgetExceeded: false,
    });

    expect(report.analyzerVersion).toBe('v1');
    expect(report.status).toBe('complete');
    expect(report.coverage).toMatchObject({
      treeTruncated: false,
      eligibleFiles: 6,
      attemptedFiles: 6,
      analyzedFiles: 6,
      skippedFiles: 0,
      parseFailures: 0,
      status: 'complete',
    });

    expect(report.graph.cycleGroups).toEqual([['src/a.js', 'src/b.js']]);
    expect(report.graph.externalPackages).toEqual(['@scope/toolkit', 'react', 'zod']);
    expect(report.graph.builtinModules).toEqual(['fs']);
    expect(report.graph.unknownImports).toHaveLength(1);
    expect(report.graph.unknownImports[0].specifier).toBe('@/aliases/theme');

    expect(report.metrics).toEqual({
      physicalLines: 69,
      functions: 7,
      imports: 11,
      maxComplexity: 16,
      averageComplexity: 3.71,
      analyzedFiles: 6,
      cycleGroups: 1,
    });

    expect(report.score).toEqual({
      value: 87,
      provisional: false,
      version: 'v1',
      deductions: [
        { ruleId: 'CIRCULAR_DEPENDENCY', count: 1, points: 6, maxPoints: 30, available: true },
        { ruleId: 'HIGH_COMPLEXITY', count: 1, points: 3, maxPoints: 30, available: true },
        { ruleId: 'UNUSED_IMPORT', count: 1, points: 2, maxPoints: 20, available: true },
        {
          ruleId: 'POSSIBLY_UNUSED_DEPENDENCY',
          count: 1,
          points: 2,
          maxPoints: 10,
          available: true,
        },
        {
          ruleId: 'UNRESOLVED_RELATIVE_IMPORT',
          count: 0,
          points: 0,
          maxPoints: 10,
          available: true,
        },
      ],
      unavailableRules: [],
    });

    // Ensure raw source code is never retained in report
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain('export function evaluateRules');
    expect(serialized).not.toContain('fs.constants.F_OK');
  });

  it('marks partial scans provisional, excludes PARSE_FAILURE from score penalty, and avoids false missing-import flags on truncated trees', () => {
    const files = [
      { path: 'src/ok.js', content: `import './missingLocal';\nexport const a = 1;\n` },
      { path: 'src/broken.js', content: `export const bad = (;\n` },
    ];

    const report = analyzeRepository({
      repository: sampleRepoFixture.repository,
      fetchedFiles: files,
      failedFiles: [],
      skippedFiles: [{ path: 'src/skipped.js', reason: 'file_limit_exceeded' }],
      skippedReasons: { file_limit_exceeded: 1 },
      treeTruncated: true,
      treeEnumerationCapped: false,
      eligibleFilesCount: 3,
      attemptedFilesCount: 2,
      knownSourcePaths: new Set(['src/ok.js', 'src/broken.js', 'src/skipped.js']),
      knownBlobPaths: new Set(['src/ok.js', 'src/broken.js', 'src/skipped.js']),
      manifest: sampleRepoFixture.manifest,
      manifestStatus: 'ok',
      timedOut: false,
      totalBudgetExceeded: false,
    });

    expect(report.status).toBe('partial');
    expect(report.score.provisional).toBe(true);
    expect(report.score.value).toBe(100);
    expect(report.score.unavailableRules).toEqual([
      'POSSIBLY_UNUSED_DEPENDENCY',
      'UNRESOLVED_RELATIVE_IMPORT',
    ]);
    expect(report.issues.map((i) => i.ruleId)).toEqual(['PARSE_FAILURE']);
    expect(report.files).toEqual([
      { path: 'src/broken.js', status: 'parse_error', lines: 1, complexity: null },
      { path: 'src/ok.js', status: 'analyzed', lines: 2, complexity: null },
      { path: 'src/skipped.js', status: 'skipped', lines: null, complexity: null },
    ]);
  });

  it('returns unsupported status and null score when no eligible files exist, and clamps score deductions 0..100', () => {
    const emptyReport = analyzeRepository({
      repository: sampleRepoFixture.repository,
      fetchedFiles: [],
      failedFiles: [],
      skippedFiles: [],
      skippedReasons: {},
      treeTruncated: false,
      eligibleFilesCount: 0,
      attemptedFilesCount: 0,
      manifest: null,
      manifestStatus: 'missing',
    });

    expect(emptyReport.status).toBe('unsupported');
    expect(emptyReport.score.value).toBeNull();
    expect(emptyReport.score.provisional).toBe(true);
    expect(emptyReport.metrics.maxComplexity).toBeNull();
    expect(emptyReport.metrics.averageComplexity).toBeNull();

    const maxedOut = calculateHealthScore({
      analyzedFilesCount: 10,
      counts: {
        cycleGroups: 10,
        highComplexityFunctions: 20,
        unusedImports: 50,
        unusedDependencyCandidates: 20,
        confirmedUnresolvedRelativeImports: 15,
      },
      coverage: { treeTruncated: false, skippedFiles: 0, parseFailures: 0 },
      unavailableRules: [],
      timedOut: false,
    });

    expect(maxedOut.value).toBe(0);
    expect(maxedOut.provisional).toBe(false);
    expect(maxedOut.deductions.map((d) => d.points)).toEqual([30, 30, 20, 10, 10]);
  });
});
