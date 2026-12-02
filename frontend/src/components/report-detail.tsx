"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Download,
  FileImage,
  FileText,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { api, getApiErrorMessage, isNetworkError, isNotFoundError } from "@/lib/api";
import { useReport } from "@/lib/use-reports";
import {
  formatDateTime,
  formatDateOnly,
  formatFileSize,
} from "@/lib/format";
import { AI_POLICY_VERSION, type MedicalReport } from "@/lib/types";
import { ConsentPanel } from "@/components/consent-panel";
import { BiomarkerList } from "@/components/insight-card";
import { Modal } from "@/components/modal";
import { SimulatedBadge, getReportStatus } from "@/components/report-status";
import {
  Alert,
  Badge,
  EmptyState,
  LoadingBlock,
  PageHeader,
} from "@/components/ui";

function FileTypeLabel({ report }: { report: MedicalReport }) {
  if (report.content_type === "application/pdf") return "PDF document";
  if (report.content_type === "image/jpeg") return "JPG image";
  if (report.content_type === "image/png") return "PNG image";
  return report.content_type || "Document";
}

function AiInsightDetail({ report }: { report: MedicalReport }) {
  const insight = report.ai_insights;
  if (!insight) return null;

  return (
    <section className="insight-detail card" aria-labelledby="insight-detail-title">
      <div className="insight-detail-header">
        <div>
          <p className="eyebrow">Your requested insight</p>
          <h2 id="insight-detail-title">Simulated dietary context</h2>
        </div>
        <SimulatedBadge />
      </div>

      <Alert tone="warning" title="Educational only — no diagnosis">
        No document analysis was performed. This content may be incomplete or
        inaccurate and must not guide medical decisions.
      </Alert>

      <p className="insight-detail-summary">{insight.educational_summary}</p>

      {insight.biomarkers.length > 0 ? (
        <section className="biomarker-section" aria-labelledby="detail-biomarkers-title">
          <h3 id="detail-biomarkers-title">Returned biomarkers</h3>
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

      <p className="insight-generated">Generated {formatDateTime(insight.generated_at)}</p>
    </section>
  );
}

export function ReportDetail({ reportId }: { reportId: string }) {
  const router = useRouter();
  const { report, loading, error, reload, setReport } = useReport(reportId);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [downloadNetworkFailure, setDownloadNetworkFailure] = useState(false);
  const [modal, setModal] = useState<"delete" | "revoke" | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionNetworkFailure, setActionNetworkFailure] = useState(false);

  async function downloadFile() {
    if (!report) return;
    setDownloading(true);
    setDownloadError("");
    setDownloadNetworkFailure(false);

    try {
      const blob = await api.downloadReportFile(report.id);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = report.original_filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (caught) {
      setDownloadNetworkFailure(isNetworkError(caught));
      setDownloadError(getApiErrorMessage(caught, "The file could not be downloaded. Please try again."));
    } finally {
      setDownloading(false);
    }
  }

  function openModal(nextModal: "delete" | "revoke") {
    setActionError("");
    setActionNetworkFailure(false);
    setModal(nextModal);
  }

  async function performConfirmedAction() {
    if (!report || !modal) return;
    setActionPending(true);
    setActionError("");
    setActionNetworkFailure(false);

    try {
      if (modal === "delete") {
        await api.deleteReport(report.id);
        router.push("/reports");
      } else {
        const updated = await api.revokeAiConsent(report.id);
        setReport(updated);
        setModal(null);
      }
    } catch (caught) {
      setActionNetworkFailure(isNetworkError(caught));
      setActionError(getApiErrorMessage(caught, "The action could not be completed. Please try again."));
    } finally {
      setActionPending(false);
    }
  }

  if (loading) {
    return (
      <div className="page-stack">
        <Link className="back-link" href="/reports"><ArrowLeft size={16} aria-hidden="true" />Back to medical reports</Link>
        <LoadingBlock label="Loading report details" />
        <div className="card skeleton-card" aria-hidden="true">
          <span className="skeleton skeleton-title" />
          <span className="skeleton skeleton-line" />
          <span className="skeleton skeleton-line" />
        </div>
      </div>
    );
  }

  if (error || !report) {
    const notFound = isNotFoundError(error);
    return (
      <div className="page-stack">
        <Link className="back-link" href="/reports"><ArrowLeft size={16} aria-hidden="true" />Back to medical reports</Link>
        {notFound ? (
          <EmptyState
            icon={FileText}
            title="Report not found"
            action={<Link className="button button-primary" href="/reports">Return to reports</Link>}
          >
            This report does not exist or is not available to your account.
          </EmptyState>
        ) : (
          <Alert
            tone={isNetworkError(error) ? "warning" : "error"}
            title={isNetworkError(error) ? "Could not load this report" : "Report unavailable"}
          >
            <p>{getApiErrorMessage(error, "Please try again.")}</p>
            <button className="button button-secondary button-small" type="button" onClick={() => void reload()}>
              Try again
            </button>
          </Alert>
        )}
      </div>
    );
  }

  const status = getReportStatus(report);
  const StatusIcon = status.icon;
  const FileIcon = report.content_type.startsWith("image/") ? FileImage : FileText;

  return (
    <div className="page-stack report-detail-page">
      <Link className="back-link" href="/reports">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to medical reports
      </Link>

      <PageHeader
        eyebrow={report.report_type}
        title={report.title}
        description={
          <span className="header-badges">
            <Badge tone="sage" icon={LockKeyhole}>Private report</Badge>
            <Badge tone={status.tone} icon={StatusIcon}>{status.label}</Badge>
          </span>
        }
        actions={
          <>
            <button className="button button-secondary" type="button" onClick={() => void downloadFile()} disabled={downloading}>
              {downloading ? <LoaderCircle className="spinner" size={17} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
              {downloading ? "Preparing file…" : "Download file"}
            </button>
            <button className="button button-danger-secondary" type="button" onClick={() => openModal("delete")}>
              <Trash2 size={17} aria-hidden="true" />
              Delete report
            </button>
          </>
        }
      />

      {downloadError ? (
        <Alert tone={downloadNetworkFailure ? "warning" : "error"} title={downloadNetworkFailure ? "Connection problem" : "Download not completed"}>
          {downloadError}
        </Alert>
      ) : null}

      <section className="card report-document-card" aria-labelledby="document-title">
        <div className="document-summary">
          <span className="document-large-icon" aria-hidden="true"><FileIcon size={28} strokeWidth={1.6} /></span>
          <div>
            <p className="eyebrow">Original document</p>
            <h2 id="document-title">{report.original_filename}</h2>
            <p><FileTypeLabel report={report} /> · {formatFileSize(report.file_size)}</p>
          </div>
          <Badge tone="sage" icon={LockKeyhole}>Authenticated access</Badge>
        </div>

        <dl className="detail-metadata-grid">
          <div><dt>Report type</dt><dd>{report.report_type}</dd></div>
          <div><dt>Report date</dt><dd>{formatDateOnly(report.report_date)}</dd></div>
          <div><dt>Uploaded</dt><dd>{formatDateTime(report.created_at)}</dd></div>
          <div><dt>File name</dt><dd>{report.original_filename}</dd></div>
        </dl>
      </section>

      <section className="card notes-card" aria-labelledby="notes-title">
        <div className="card-heading-row">
          <div>
            <p className="eyebrow">Only visible to you</p>
            <h2 id="notes-title">Private notes</h2>
          </div>
          <LockKeyhole size={19} aria-hidden="true" />
        </div>
        {report.private_notes ? <p className="private-notes-text">{report.private_notes}</p> : <p className="muted-copy">No private notes were added to this report.</p>}
      </section>

      {report.consent.active ? (
        <>
          <section className="card consent-status-card" aria-labelledby="consent-status-title">
            <div className="card-heading-row">
              <div>
                <p className="eyebrow">AI permission</p>
                <h2 id="consent-status-title">Consent is active</h2>
              </div>
              <Badge tone="sage" icon={CheckCircle2}>Active</Badge>
            </div>
            <dl className="detail-metadata-grid compact">
              <div><dt>Policy</dt><dd>{report.consent.policy_version ?? AI_POLICY_VERSION}</dd></div>
              <div><dt>Consented</dt><dd>{formatDateTime(report.consent.consented_at)}</dd></div>
            </dl>
            <div className="consent-revoke-row">
              <p>Revoking hides the simulated insight and stops future processing. Your report stays private and available.</p>
              <button className="button button-danger-secondary button-small" type="button" onClick={() => openModal("revoke")}>
                <ShieldCheck size={16} aria-hidden="true" />
                Revoke consent
              </button>
            </div>
          </section>

          {report.ai_insights ? (
            <AiInsightDetail report={report} />
          ) : (
            <Alert tone="warning" title="No simulated insight is currently available">
              Consent is active, but the API did not return an insight. Reload the
              report to check again.
              <button className="button button-secondary button-small" type="button" onClick={() => void reload()}>
                Reload report
              </button>
            </Alert>
          )}
        </>
      ) : (
        <>
          {report.consent.revoked_at ? (
            <Alert tone="info" title="AI consent was revoked">
              Consent was revoked {formatDateTime(report.consent.revoked_at)}. The
              simulated insight is hidden. You may review a new consent choice below.
            </Alert>
          ) : null}
          <ConsentPanel report={report} onConsented={setReport} />
        </>
      )}

      <Modal
        open={Boolean(modal)}
        titleId="report-action-title"
        onClose={() => {
          if (!actionPending) setModal(null);
        }}
        dismissible={!actionPending}
      >
        <span className={`modal-icon ${modal === "delete" ? "modal-icon-danger" : "modal-icon-warning"}`} aria-hidden="true">
          {modal === "delete" ? <Trash2 size={25} /> : <Clock3 size={25} />}
        </span>
        <p className="eyebrow">Confirm your choice</p>
        <h2 id="report-action-title">{modal === "delete" ? "Delete this report?" : "Revoke AI consent?"}</h2>
        <p className="modal-description">
          {modal === "delete" ? (
            <>
              This permanently deletes <strong>{report.title}</strong>, its original
              file, private notes, consent record, and simulated insight. This cannot
              be undone.
            </>
          ) : (
            <>
              This stops future processing for <strong>{report.title}</strong> and
              hides its simulated insight. The original report and private notes
              remain in your account.
            </>
          )}
        </p>
        {actionError ? <Alert tone={actionNetworkFailure ? "warning" : "error"} title={actionNetworkFailure ? "Connection problem" : "Action not completed"}>{actionError}</Alert> : null}
        <div className="modal-actions">
          <button className="button button-secondary" type="button" onClick={() => setModal(null)} disabled={actionPending}>
            {modal === "delete" ? "Keep report" : "Keep consent"}
          </button>
          <button
            className={`button ${modal === "delete" ? "button-danger" : "button-primary"}`}
            type="button"
            onClick={() => void performConfirmedAction()}
            disabled={actionPending}
          >
            {actionPending ? <LoaderCircle className="spinner" size={17} aria-hidden="true" /> : modal === "delete" ? <Trash2 size={17} aria-hidden="true" /> : <ShieldCheck size={17} aria-hidden="true" />}
            {actionPending ? "Working…" : modal === "delete" ? "Delete permanently" : "Revoke consent"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
