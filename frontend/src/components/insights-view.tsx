"use client";

import Link from "next/link";
import { FileText, Sparkles } from "lucide-react";
import { useReports } from "@/lib/use-reports";
import { getApiErrorMessage, isNetworkError } from "@/lib/api";
import { InsightCard } from "@/components/insight-card";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui";

export function InsightsView() {
  const { reports, loading, error, reload } = useReports();
  const insights = reports.filter((report) => report.consent.active && report.ai_insights);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Optional educational context"
        title="Dietary insights"
        description="Simulated insights you explicitly requested, linked back to the report that produced them."
        actions={
          <Link className="button button-secondary" href="/reports">
            <FileText size={17} aria-hidden="true" />
            View reports
          </Link>
        }
      />

      <Alert tone="warning" title="Educational only — not a diagnosis">
        These simulated insights do not analyze your document, confirm a condition,
        or recommend treatment. They may be incomplete or inaccurate. Discuss every
        health decision with a qualified healthcare professional.
      </Alert>

      {loading ? (
        <div className="insight-list" aria-busy="true" aria-label="Loading insights">
          {[0, 1].map((item) => (
            <div className="card skeleton-card" key={item} aria-hidden="true">
              <span className="skeleton skeleton-short" />
              <span className="skeleton skeleton-title" />
              <span className="skeleton skeleton-line" />
              <span className="skeleton skeleton-line" />
            </div>
          ))}
          <p className="sr-only" role="status">Loading your simulated insights…</p>
        </div>
      ) : error ? (
        <Alert
          tone={isNetworkError(error) ? "warning" : "error"}
          title={isNetworkError(error) ? "Could not load insights" : "Insights unavailable"}
        >
          <p>{getApiErrorMessage(error, "Please try again.")}</p>
          <button className="button button-secondary button-small" type="button" onClick={() => void reload()}>
            Try again
          </button>
        </Alert>
      ) : insights.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No simulated insights yet"
          action={
            <Link className="button button-primary" href="/reports">
              Review your reports
            </Link>
          }
        >
          Insights appear only after you give explicit consent for a specific report.
          Uploading or saving a report never creates one automatically.
        </EmptyState>
      ) : (
        <>
          <div className="list-toolbar">
            <div>
              <h2>Available insights</h2>
              <Badge tone="coral" icon={Sparkles}>Simulated analysis</Badge>
            </div>
            <span className="muted-count">
              {insights.length} {insights.length === 1 ? "insight" : "insights"}
            </span>
          </div>
          <div className="insight-list">
            {insights.map((report) => <InsightCard key={report.id} report={report} />)}
          </div>
        </>
      )}
    </div>
  );
}
