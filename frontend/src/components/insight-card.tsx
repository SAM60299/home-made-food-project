import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import type { MedicalReport } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui";
import { SimulatedBadge } from "@/components/report-status";

function humanizeKey(key: string): string {
  return key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatBiomarker(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const entries = Object.entries(value).filter(([, item]) =>
      typeof item === "string" || typeof item === "number" || typeof item === "boolean" || item === null,
    );
    if (entries.length > 0) {
      return entries
        .map(([key, item]) => `${humanizeKey(key)}: ${item === null ? "Not provided" : String(item)}`)
        .join(" · ");
    }
  }
  return "Additional biomarker information was returned by the server.";
}

export function BiomarkerList({
  biomarkers,
  idPrefix,
}: {
  biomarkers: unknown[];
  idPrefix: string;
}) {
  return (
    <ul>
      {biomarkers.map((biomarker, index) => (
        <li key={`${idPrefix}-biomarker-${index}`}>{formatBiomarker(biomarker)}</li>
      ))}
    </ul>
  );
}

export function InsightCard({ report }: { report: MedicalReport }) {
  const insight = report.ai_insights;
  if (!insight) return null;

  return (
    <article className="insight-card card">
      <div className="insight-card-header">
        <div>
          <p className="eyebrow">{report.report_type}</p>
          <h2>
            <Link href={`/reports/${report.id}`}>{report.title}</Link>
          </h2>
        </div>
        <SimulatedBadge />
      </div>

      <p className="insight-summary">{insight.educational_summary}</p>

      {insight.biomarkers.length > 0 ? (
        <section className="biomarker-section" aria-labelledby={`biomarkers-${report.id}`}>
          <h3 id={`biomarkers-${report.id}`}>Returned biomarkers</h3>
          <BiomarkerList biomarkers={insight.biomarkers} idPrefix={report.id} />
        </section>
      ) : null}

      {insight.suggested_dietary_tags.length > 0 ? (
        <div className="dietary-tags" aria-label="Suggested dietary tags">
          {insight.suggested_dietary_tags.map((tag) => (
            <Badge key={tag} tone="sage" icon={Sparkles}>{tag}</Badge>
          ))}
        </div>
      ) : null}

      <div className="insight-card-footer">
        <span>Generated {formatDateTime(insight.generated_at)}</span>
        <Link className="inline-link" href={`/reports/${report.id}`}>
          View report details
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
