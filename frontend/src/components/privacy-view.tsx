"use client";

import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Database,
  FileText,
  KeyRound,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { api, getApiErrorMessage, isNetworkError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useReports } from "@/lib/use-reports";
import {
  formatDateTime,
  getConsentState,
  getUserDisplayName,
  getUserInitials,
} from "@/lib/format";
import { AI_POLICY_VERSION, type MedicalReport } from "@/lib/types";
import { Modal } from "@/components/modal";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui";

function ConsentStatus({ report }: { report: MedicalReport }) {
  const state = getConsentState(report.consent);
  if (state === "active") {
    return <Badge tone="sage" icon={CheckCircle2}>Consent active</Badge>;
  }
  if (state === "revoked") {
    return <Badge tone="amber" icon={Clock3}>Consent revoked</Badge>;
  }
  if (state === "inactive") {
    return <Badge tone="amber" icon={Clock3}>Consent inactive</Badge>;
  }
  return <Badge tone="coral" icon={AlertCircle}>Consent not requested</Badge>;
}

export function PrivacyView() {
  const { user } = useAuth();
  const { reports, loading, error, reload, updateReport } = useReports();
  const [confirmReport, setConfirmReport] = useState<MedicalReport | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState("");
  const [revokeNetworkFailure, setRevokeNetworkFailure] = useState(false);

  async function revokeConsent() {
    if (!confirmReport) return;
    setRevoking(true);
    setRevokeError("");
    setRevokeNetworkFailure(false);

    try {
      const updated = await api.revokeAiConsent(confirmReport.id);
      updateReport(updated);
      setConfirmReport(null);
    } catch (caught) {
      setRevokeNetworkFailure(isNetworkError(caught));
      setRevokeError(getApiErrorMessage(caught, "Consent could not be revoked. Please try again."));
    } finally {
      setRevoking(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Control and transparency"
        title="Privacy & data"
        description="Understand where your information lives, who can access it, and manage AI consent for every report."
        actions={<Badge tone="sage" icon={ShieldCheck}>Private by default</Badge>}
      />

      <section className="privacy-account-card card">
        <span className="avatar avatar-large" aria-hidden="true">
          {getUserInitials(user)}
        </span>
        <div>
          <p className="eyebrow">Signed-in account</p>
          <h2>{getUserDisplayName(user)}</h2>
          <p>{user?.email} · @{user?.username}</p>
        </div>
        <Badge tone="neutral" icon={KeyRound}>JWT session</Badge>
      </section>

      <section className="privacy-info-grid" aria-label="How your data is handled">
        <article className="card privacy-info-card">
          <Database size={22} aria-hidden="true" />
          <h2>What is stored</h2>
          <p>
            The backend stores your report metadata, original file, private notes,
            consent record, and any simulated insight. Reports are scoped to your
            authenticated user.
          </p>
        </article>
        <article className="card privacy-info-card">
          <ShieldCheck size={22} aria-hidden="true" />
          <h2>Who can access it</h2>
          <p>
            Report pages and downloads require your bearer token. Your documents
            are not shared with chefs, suppliers, or delivery partners.
          </p>
        </article>
        <article className="card privacy-info-card">
          <KeyRound size={22} aria-hidden="true" />
          <h2>This prototype session</h2>
          <p>
            JWTs are persisted in this browser&apos;s localStorage. Signing out removes
            them from this device. This storage method is for the prototype, not
            production medical data.
          </p>
        </article>
      </section>

      <Alert tone="warning" title="AI is optional and policy versioned">
        Each consent applies to one report under policy {AI_POLICY_VERSION}. Revoking
        consent stops future processing and hides the simulated insight; it does not
        delete your original report.
      </Alert>

      <section className="consent-section" aria-labelledby="consent-list-title">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">Per-report controls</p>
            <h2 id="consent-list-title">Your consent states</h2>
          </div>
          {!loading && !error ? <Badge tone="neutral">{reports.length} {reports.length === 1 ? "report" : "reports"}</Badge> : null}
        </div>

        {loading ? (
          <div className="consent-list" aria-busy="true">
            {[0, 1].map((item) => (
              <div className="card skeleton-card" key={item} aria-hidden="true">
                <span className="skeleton skeleton-title" />
                <span className="skeleton skeleton-line" />
                <span className="skeleton skeleton-short" />
              </div>
            ))}
            <p className="sr-only" role="status">Loading consent states…</p>
          </div>
        ) : error ? (
          <Alert
            tone={isNetworkError(error) ? "warning" : "error"}
            title={isNetworkError(error) ? "Could not load consent states" : "Privacy settings unavailable"}
          >
            <p>{getApiErrorMessage(error, "Please try again.")}</p>
            <button className="button button-secondary button-small" type="button" onClick={() => void reload()}>
              Try again
            </button>
          </Alert>
        ) : reports.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No reports to manage"
            action={<Link className="button button-primary" href="/reports/upload"><Upload size={17} aria-hidden="true" />Upload a report</Link>}
          >
            Consent controls appear here after you save a medical report.
          </EmptyState>
        ) : (
          <div className="consent-list">
            {reports.map((report) => (
              <article className="consent-card card" key={report.id}>
                <div className="consent-card-main">
                  <div className="consent-card-heading">
                    <div>
                      <h3><Link href={`/reports/${report.id}`}>{report.title}</Link></h3>
                      <p>{report.report_type} · Policy {report.consent.policy_version ?? "not accepted"}</p>
                    </div>
                    <ConsentStatus report={report} />
                  </div>
                  <dl className="consent-details">
                    <div>
                      <dt>Consented</dt>
                      <dd>{formatDateTime(report.consent.consented_at)}</dd>
                    </div>
                    <div>
                      <dt>Revoked</dt>
                      <dd>{formatDateTime(report.consent.revoked_at)}</dd>
                    </div>
                  </dl>
                </div>
                <div className="consent-card-actions">
                  {report.consent.active ? (
                    <button
                      type="button"
                      className="button button-danger-secondary button-small"
                      onClick={() => {
                        setRevokeError("");
                        setRevokeNetworkFailure(false);
                        setConfirmReport(report);
                      }}
                      aria-label={`Revoke AI consent for ${report.title}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Revoke consent
                    </button>
                  ) : (
                    <Link className="button button-secondary button-small" href={`/reports/${report.id}`}>
                      Review report
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="privacy-delete-note">
        <Trash2 size={18} aria-hidden="true" />
        <p>
          To permanently delete a report, its file, consent, and insight, open the
          report and choose <strong>Delete report</strong>. Deletion cannot be undone.
        </p>
      </div>

      <Modal
        open={Boolean(confirmReport)}
        titleId="revoke-consent-title"
        onClose={() => {
          if (!revoking) setConfirmReport(null);
        }}
        dismissible={!revoking}
      >
        <span className="modal-icon modal-icon-warning" aria-hidden="true"><ShieldCheck size={25} /></span>
        <p className="eyebrow">Confirm your choice</p>
        <h2 id="revoke-consent-title">Revoke AI consent?</h2>
        <p className="modal-description">
          This stops future AI processing for <strong>{confirmReport?.title}</strong> and
          hides its simulated insight. Your original report and private notes remain
          in your account.
        </p>
        {revokeError ? <Alert tone={revokeNetworkFailure ? "warning" : "error"} title={revokeNetworkFailure ? "Connection problem" : "Consent not revoked"}>{revokeError}</Alert> : null}
        <div className="modal-actions">
          <button className="button button-secondary" type="button" onClick={() => setConfirmReport(null)} disabled={revoking}>
            Keep consent
          </button>
          <button className="button button-danger" type="button" onClick={() => void revokeConsent()} disabled={revoking}>
            {revoking ? "Revoking…" : "Revoke consent"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
