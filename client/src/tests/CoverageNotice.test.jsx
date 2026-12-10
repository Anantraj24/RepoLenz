import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CoverageNotice } from '../components/analysis/CoverageNotice.jsx';
import {
  buildReportPdfDocument,
  buildSanitizedReportPayload,
  sanitizeFilename,
} from '../utils/reportExport.js';
import { buildReactFlowGraph } from '../utils/graphLayout.js';

afterEach(() => {
  cleanup();
});

describe('CoverageNotice, reportExport, and graphLayout', () => {
  it('displays partial coverage counts, omitted issues note, and limitations transparently', () => {
    render(
      <CoverageNotice
        issuesOmitted={3}
        coverage={{
          status: 'partial',
          treeTruncated: true,
          eligibleFiles: 52,
          attemptedFiles: 40,
          analyzedFiles: 38,
          skippedFiles: 14,
          parseFailures: 2,
          limitations: ['Git tree truncated by GitHub API.', '2 file(s) failed Babel parsing.'],
        }}
      />,
    );

    expect(screen.getByText('Partial coverage')).toBeTruthy();
    expect(screen.getByText('52')).toBeTruthy();
    expect(screen.getByText('38')).toBeTruthy();
    expect(screen.getByText(/3 issue detail\(s\) omitted/i)).toBeTruthy();
    expect(screen.getByText('Git tree truncated by GitHub API.')).toBeTruthy();
  });

  it('displays unsupported status clearly when no JS/TS files exist', () => {
    render(
      <CoverageNotice
        coverage={{
          status: 'unsupported',
          treeTruncated: false,
          eligibleFiles: 0,
          attemptedFiles: 0,
          analyzedFiles: 0,
          skippedFiles: 0,
          parseFailures: 0,
          limitations: [],
        }}
      />,
    );

    expect(screen.getByText('Unsupported repository')).toBeTruthy();
  });

  it('generates sanitized JSON/PDF exports without internal userId and lays out cycle graphs', async () => {
    const sampleReport = {
      id: 'rep-1',
      userId: 'internal-secret-user-id',
      analyzerVersion: 'v1',
      status: 'partial',
      repository: {
        fullName: 'acme/sample-repo',
        defaultBranch: 'main',
        commitSha: 'abcdef1234567890',
        url: 'https://github.com/acme/sample-repo',
      },
      score: { value: 84, provisional: true, version: 'v1', deductions: [] },
      coverage: {
        status: 'partial',
        treeTruncated: false,
        eligibleFiles: 3,
        attemptedFiles: 3,
        analyzedFiles: 2,
        skippedFiles: 1,
        parseFailures: 0,
        limitations: ['1 file skipped due to size limit.'],
      },
      metrics: {
        analyzedFiles: 2,
        physicalLines: 45,
        functions: 3,
        imports: 4,
        maxComplexity: 6,
        averageComplexity: 3,
        cycleGroups: 1,
      },
      graph: {
        nodes: [
          { id: 'src/a.js', path: 'src/a.js', complexity: 6, lines: 25 },
          { id: 'src/b.js', path: 'src/b.js', complexity: 2, lines: 20 },
        ],
        edges: [
          { source: 'src/a.js', target: 'src/b.js' },
          { source: 'src/b.js', target: 'src/a.js' },
        ],
        cycleGroups: [['src/a.js', 'src/b.js']],
      },
      issues: [
        {
          id: 'i1',
          ruleId: 'CIRCULAR_DEPENDENCY',
          severity: 'medium',
          confidence: 'confirmed-pattern',
          title: 'Circular dependency group',
          message: '2 modules form an import cycle.',
          path: 'src/a.js',
          line: null,
          evidence: 'SCC group (2): src/a.js, src/b.js',
          recommendation: 'Extract shared helper.',
        },
      ],
      recommendations: [],
      createdAt: '2026-12-10T00:00:00.000Z',
    };

    const sanitized = buildSanitizedReportPayload(sampleReport);
    expect(sanitized.userId).toBeUndefined();
    expect(sanitized.analyzerVersion).toBe('v1');
    expect(sanitized.coverage.limitations).toEqual(['1 file skipped due to size limit.']);

    expect(sanitizeFilename('acme/sample:repo?', 'pdf')).toBe('acme-sample-repo.pdf');

    const pdfDoc = await buildReportPdfDocument(sampleReport);
    const bytes = new Uint8Array(pdfDoc.output('arraybuffer'));
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe('%PDF-');

    const layout = buildReactFlowGraph({
      graph: sampleReport.graph,
      highlightedCycle: ['src/a.js', 'src/b.js'],
      selectedNodeId: 'src/a.js',
    });
    expect(layout.nodes).toHaveLength(2);
    expect(layout.nodes[0].data.inCycle).toBe(true);
    expect(layout.nodes[0].data.isSelected).toBe(true);
    expect(layout.edges[0].animated).toBe(true);
  });
});
