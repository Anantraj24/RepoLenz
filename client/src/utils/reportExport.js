import { formatDateTime, formatShortSha } from './format.js';

export function sanitizeFilename(rawName, extension) {
  const safeBase = String(rawName || 'repolenz-report')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const cleanExt = String(extension || 'json').replace(/[^a-z0-9]/gi, '');
  return `${safeBase || 'repolenz-report'}.${cleanExt}`;
}

export function buildSanitizedReportPayload(report) {
  if (!report || typeof report !== 'object') {
    return null;
  }

  const copy = {
    id: report.id,
    analyzerVersion: report.analyzerVersion,
    status: report.status,
    repository: report.repository ? { ...report.repository } : null,
    score: report.score ? { ...report.score } : null,
    coverage: report.coverage ? { ...report.coverage } : null,
    metrics: report.metrics ? { ...report.metrics } : null,
    graph: report.graph ? { ...report.graph } : null,
    files: Array.isArray(report.files) ? report.files : [],
    issues: Array.isArray(report.issues) ? report.issues : [],
    issuesOmitted: report.issuesOmitted ?? 0,
    totalIssuesCount: report.totalIssuesCount ?? report.issues?.length ?? 0,
    recommendations: Array.isArray(report.recommendations) ? report.recommendations : [],
    createdAt: report.createdAt ?? null,
    updatedAt: report.updatedAt ?? null,
    exportedAt: new Date().toISOString(),
  };

  return copy;
}

export async function buildReportPdfDocument(report) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const repoName = report?.repository?.fullName || 'Unknown repository';
  const commitSha = formatShortSha(report?.repository?.commitSha);
  const scoreDisplay =
    report?.score?.value === null || report?.score?.value === undefined
      ? 'Unavailable (null)'
      : `${report.score.value}/100${report.score.provisional ? ' (Provisional)' : ''}`;

  doc.setFontSize(16);
  doc.text(`RepoLenz Static Analysis Report`, 40, 44);

  doc.setFontSize(10);
  doc.text(`Repository: ${repoName}`, 40, 66);
  doc.text(
    `Commit: ${report?.repository?.commitSha || commitSha} (${report?.repository?.defaultBranch || 'main'})`,
    40,
    82,
  );
  doc.text(
    `Analyzer: ${report?.analyzerVersion || 'v1'} | Status: ${report?.status || 'unknown'} | Generated: ${formatDateTime(report?.createdAt)}`,
    40,
    98,
  );
  doc.text(`Health Score (${report?.score?.version || 'v1'} heuristic): ${scoreDisplay}`, 40, 114);

  autoTable(doc, {
    startY: 130,
    head: [['Metric', 'Value', 'Coverage Field', 'Value']],
    body: [
      [
        'Analyzed Files',
        String(report?.metrics?.analyzedFiles ?? 0),
        'Coverage Status',
        String(report?.coverage?.status ?? 'unknown'),
      ],
      [
        'Physical Lines',
        String(report?.metrics?.physicalLines ?? 0),
        'Eligible / Attempted',
        `${report?.coverage?.eligibleFiles ?? 0} / ${report?.coverage?.attemptedFiles ?? 0}`,
      ],
      [
        'Functions',
        String(report?.metrics?.functions ?? 0),
        'Skipped / Parse Failures',
        `${report?.coverage?.skippedFiles ?? 0} / ${report?.coverage?.parseFailures ?? 0}`,
      ],
      [
        'Max / Avg Complexity',
        report?.metrics?.maxComplexity === null || report?.metrics?.maxComplexity === undefined
          ? 'N/A'
          : `${report.metrics.maxComplexity} / ${report.metrics.averageComplexity ?? 'N/A'}`,
        'Tree Truncated',
        report?.coverage?.treeTruncated ? 'Yes' : 'No',
      ],
      [
        'Cycle Groups (SCC)',
        String(report?.metrics?.cycleGroups ?? 0),
        'Issues Shown / Total',
        `${report?.issues?.length ?? 0} / ${report?.totalIssuesCount ?? report?.issues?.length ?? 0}`,
      ],
    ],
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [79, 70, 229] },
  });

  let nextY = (doc.lastAutoTable?.finalY ?? 260) + 18;
  const limitations = Array.isArray(report?.coverage?.limitations)
    ? report.coverage.limitations
    : [];

  doc.setFontSize(11);
  doc.text('Coverage Limitations & Disclaimers', 40, nextY);
  nextY += 14;
  doc.setFontSize(8.5);

  const disclaimerLines =
    limitations.length > 0
      ? limitations
      : [
          'Static analysis only: no analyzed code was executed. Score is a v1 heuristic, not a security or runtime guarantee.',
        ];
  for (const line of disclaimerLines.slice(0, 8)) {
    const wrapped = doc.splitTextToSize(`- ${line}`, 515);
    doc.text(wrapped, 40, nextY);
    nextY += wrapped.length * 11 + 2;
  }

  const issues = Array.isArray(report?.issues) ? report.issues : [];
  if (issues.length > 0) {
    autoTable(doc, {
      startY: nextY + 8,
      head: [['Severity', 'Rule', 'Path / Line', 'Summary']],
      body: issues
        .slice(0, 60)
        .map((issue) => [
          issue.severity,
          issue.ruleId,
          issue.path ? `${issue.path}${issue.line ? `:${issue.line}` : ''}` : 'repository',
          issue.message,
        ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [30, 41, 59] },
    });
  }

  return doc;
}

function triggerDownload(blob, filename) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export function exportReportAsJson(report) {
  const payload = buildSanitizedReportPayload(report);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const baseName = `${report?.repository?.fullName || 'repolenz'}-${formatShortSha(report?.repository?.commitSha)}`;
  triggerDownload(blob, sanitizeFilename(baseName, 'json'));
}

export async function exportReportAsPdf(report) {
  const doc = await buildReportPdfDocument(report);
  const baseName = `${report?.repository?.fullName || 'repolenz'}-${formatShortSha(report?.repository?.commitSha)}`;
  doc.save(sanitizeFilename(baseName, 'pdf'));
}
