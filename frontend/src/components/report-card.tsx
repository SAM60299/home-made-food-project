import Link from "next/link";
import { ArrowRight, FileImage, FileText, LockKeyhole } from "lucide-react";
import type { MedicalReport } from "@/lib/types";
import { formatDateOnly, formatFileSize } from "@/lib/format";
import { Badge } from "@/components/ui";
import { getReportStatus } from "@/components/report-status";

export function ReportCard({ report }: { report: MedicalReport }) {
  const status = getReportStatus(report);
  const StatusIcon = status.icon;
  const FileIcon = report.content_type.startsWith("image/") ? FileImage : FileText;

  return (
    <article className="report-card">
      <div className="report-card-heading">
        <span className="report-file-icon" aria-hidden="true">
          <FileIcon size={22} strokeWidth={1.7} />
        </span>
        <div className="report-card-title">
          <Link href={`/reports/${report.id}`}>{report.title}</Link>
          <p>{report.original_filename}</p>
        </div>
        <Badge tone="sage" icon={LockKeyhole}>Private</Badge>
      </div>

      <dl className="report-metadata-grid">
        <div>
          <dt>Report type</dt>
          <dd>{report.report_type}</dd>
        </div>
        <div>
          <dt>Report date</dt>
          <dd>{formatDateOnly(report.report_date)}</dd>
        </div>
        <div>
          <dt>File size</dt>
          <dd>{formatFileSize(report.file_size)}</dd>
        </div>
      </dl>

      <div className="report-card-footer">
        <Badge tone={status.tone} icon={StatusIcon}>{status.label}</Badge>
        <Link className="inline-link" href={`/reports/${report.id}`}>
          View report
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
