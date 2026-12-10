import { FileJson, FileText } from 'lucide-react';
import { Button } from '../common/Button.jsx';
import { exportReportAsJson, exportReportAsPdf } from '../../utils/reportExport.js';

export function ExportMenu({ report }) {
  if (!report) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => exportReportAsJson(report)}
        aria-label="Export report as JSON"
      >
        <FileJson className="h-3.5 w-3.5" />
        <span>Export JSON</span>
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => exportReportAsPdf(report)}
        aria-label="Export report as PDF"
      >
        <FileText className="h-3.5 w-3.5" />
        <span>Export PDF</span>
      </Button>
    </div>
  );
}
