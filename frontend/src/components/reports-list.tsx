"use client";

import Link from "next/link";
import { FileText, Search, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { useReports } from "@/lib/use-reports";
import { getApiErrorMessage, isNetworkError } from "@/lib/api";
import { ReportCard } from "@/components/report-card";
import {
  Alert,
  Badge,
  EmptyState,
  PageHeader,
} from "@/components/ui";

export function ReportsList() {
  const { reports, loading, error, reload } = useReports();
  const [query, setQuery] = useState("");

  const visibleReports = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return reports;
    return reports.filter((report) =>
      `${report.title} ${report.report_type} ${report.original_filename}`
        .toLowerCase()
        .includes(normalized),
    );
  }, [query, reports]);

  const insightCount = reports.filter(
    (report) => report.consent.active && report.ai_insights,
  ).length;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Your private documents"
        title="Medical reports"
        description="Upload, download, and manage reports. Saving a file never starts AI processing."
        actions={
          <Link className="button button-primary" href="/reports/upload">
            <Upload size={17} aria-hidden="true" />
            Upload report
          </Link>
        }
      />

      {loading ? (
        <div className="report-list" aria-label="Loading reports" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <div className="report-card skeleton-card" key={item} aria-hidden="true">
              <span className="skeleton skeleton-short" />
              <span className="skeleton skeleton-title" />
              <span className="skeleton skeleton-line" />
              <span className="skeleton skeleton-line" />
            </div>
          ))}
          <p className="sr-only" role="status">Loading your medical reports…</p>
        </div>
      ) : error ? (
        <Alert
          tone={isNetworkError(error) ? "warning" : "error"}
          title={isNetworkError(error) ? "Could not load your reports" : "Reports unavailable"}
        >
          <p>{getApiErrorMessage(error, "Please try again.")}</p>
          <button className="button button-secondary button-small" type="button" onClick={() => void reload()}>
            Try again
          </button>
        </Alert>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No medical reports yet"
          action={
            <Link className="button button-primary" href="/reports/upload">
              <Upload size={17} aria-hidden="true" />
              Upload your first report
            </Link>
          }
        >
          Your uploaded PDFs and images will appear here. They stay private until
          you make a separate AI consent choice for each report.
        </EmptyState>
      ) : (
        <>
          <section className="summary-grid" aria-label="Report summary">
            <div className="summary-card">
              <span className="summary-value" data-testid="report-count">{reports.length}</span>
              <span className="summary-label">
                {reports.length === 1 ? "Private report" : "Private reports"}
              </span>
            </div>
            <div className="summary-card">
              <span className="summary-value">
                {reports.filter((report) => report.consent.active).length}
              </span>
              <span className="summary-label">Active AI consents</span>
            </div>
            <div className="summary-card">
              <span className="summary-value">{insightCount}</span>
              <span className="summary-label">Simulated insights</span>
            </div>
          </section>

          <div className="list-toolbar">
            <div>
              <h2>All reports</h2>
              <Badge tone="neutral">{reports.length} total</Badge>
            </div>
            <div className="search-field">
              <Search size={17} aria-hidden="true" />
              <label className="sr-only" htmlFor="report-search">Search reports</label>
              <input
                id="report-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title, type, or file"
              />
            </div>
          </div>

          {visibleReports.length > 0 ? (
            <div className="report-list">
              {visibleReports.map((report) => (
                <ReportCard key={report.id} report={report} />
              ))}
            </div>
          ) : (
            <EmptyState icon={Search} title="No reports match your search">
              Try another title, report type, or file name, or clear the search to
              see all {reports.length} {reports.length === 1 ? "report" : "reports"}.
              <button className="button button-secondary button-small" type="button" onClick={() => setQuery("")}>
                Clear search
              </button>
            </EmptyState>
          )}
        </>
      )}
    </div>
  );
}
