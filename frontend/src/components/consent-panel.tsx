"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { api, getApiErrorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { AI_POLICY_VERSION, type MedicalReport } from "@/lib/types";
import { Alert } from "@/components/ui";

const disclosures = [
  {
    title: "Purpose",
    body: "Create a clearly labeled simulated educational summary and general dietary tags for this report. This prototype does not perform real document analysis.",
  },
  {
    title: "Data shared",
    body: "The selected report and its metadata are sent to this prototype backend when you consent. No external AI provider receives your document in this prototype.",
  },
  {
    title: "Limits",
    body: "The output is simulated, may be incomplete or inaccurate, and is not a diagnosis or treatment recommendation. It does not replace a qualified clinician.",
  },
  {
    title: "Your choice",
    body: "Consent is optional and limited to this report. You can continue without it, revoke it later, or permanently delete the report and its associated data.",
  },
];

export function ConsentPanel({
  report,
  onConsented,
}: {
  report: MedicalReport;
  onConsented: (updated: MedicalReport) => void;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submitConsent() {
    if (!checked || pending) return;
    setPending(true);
    setError("");

    try {
      const updated = await api.consentToAi(report.id);
      onConsented(updated);
    } catch (caught) {
      setError(getApiErrorMessage(caught, "Consent could not be saved. Please try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="consent-panel card" aria-labelledby="consent-panel-title">
      <div className="consent-panel-heading">
        <span className="consent-panel-icon" aria-hidden="true"><Sparkles size={23} /></span>
        <div>
          <p className="eyebrow">Optional simulated analysis</p>
          <h2 id="consent-panel-title">Before AI processing begins</h2>
          <p>Review every point below before making your choice.</p>
        </div>
      </div>

      <Alert tone="warning" title="Educational only — no diagnosis">
        The insight is simulated and no document analysis is performed. Do not use
        it to make medical decisions.
      </Alert>

      {report.consent.revoked_at ? (
        <Alert tone="info" title="AI consent was revoked">
          Consent was revoked {formatDateTime(report.consent.revoked_at)}. The
          simulated insight is hidden. You can make a new choice below under
          policy {AI_POLICY_VERSION}.
        </Alert>
      ) : null}

      <div className="disclosure-grid">
        {disclosures.map((item) => (
          <article className="disclosure-item" key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </article>
        ))}
      </div>

      {error ? <Alert tone="error" title="Consent not saved">{error}</Alert> : null}

      <label className={`consent-checkbox ${checked ? "is-checked" : ""}`}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => {
            setChecked(event.target.checked);
            setError("");
          }}
          disabled={pending}
          aria-describedby="consent-policy-note"
        />
        <span>
          <strong>I explicitly consent to simulated AI processing of this report.</strong>
          <span id="consent-policy-note">
            I understand this is optional educational content under policy {AI_POLICY_VERSION},
            not medical advice or a diagnosis.
          </span>
        </span>
      </label>

      <div className="consent-actions">
        <button
          className="button button-secondary"
          type="button"
          onClick={() => router.push("/reports")}
          disabled={pending}
        >
          Not now
        </button>
        <button
          className="button button-primary"
          type="button"
          disabled={!checked || pending}
          onClick={() => void submitConsent()}
        >
          {pending ? <LoaderCircle className="spinner" size={18} aria-hidden="true" /> : <ShieldCheck size={18} aria-hidden="true" />}
          {pending ? "Saving consent…" : "Consent & view insight"}
          {!pending ? <ArrowRight size={17} aria-hidden="true" /> : null}
        </button>
      </div>
      <p className="consent-action-note">The checkbox is required. Nothing is sent until you choose consent.</p>
    </section>
  );
}
