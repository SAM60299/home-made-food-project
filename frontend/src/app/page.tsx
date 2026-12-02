import Link from "next/link";
import {
  ArrowRight,
  FileText,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { RootGate } from "@/components/root-gate";
import { Alert, Badge } from "@/components/ui";

export default function HomePage() {
  return (
    <RootGate>
      <main className="landing-page">
        <header className="landing-header">
          <Brand />
          <nav className="landing-nav" aria-label="Account access">
            <Link className="button button-secondary button-small" href="/login">
              Sign in
            </Link>
            <Link className="button button-primary button-small" href="/register">
              Create account
            </Link>
          </nav>
        </header>

        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <Badge tone="sage" icon={ShieldCheck}>Private by default</Badge>
            <h1 id="landing-title">
              Your health reports, kept personal.
            </h1>
            <p>
              Store medical documents privately behind your account, download the
              original file, and decide whether to request simulated dietary
              insights—one report at a time.
            </p>
            <div className="landing-actions">
              <Link className="button button-primary" href="/register">
                Create your private workspace
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className="button button-secondary" href="/login">
                I already have an account
              </Link>
            </div>
            <p className="landing-reassurance">
              <LockKeyhole size={15} aria-hidden="true" />
              Uploading a report never triggers AI processing.
            </p>
          </div>

          <div className="landing-visual" aria-label="How private report consent works">
            <div className="landing-document">
              <div className="landing-document-top">
                <span className="document-icon"><FileText size={24} aria-hidden="true" /></span>
                <Badge tone="sage" icon={ShieldCheck}>Private</Badge>
              </div>
              <p className="document-label">Medical report</p>
              <p className="document-title">Your document stays in your account</p>
              <div className="document-lines" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className="document-consent">
                <Sparkles size={19} aria-hidden="true" />
                <div>
                  <strong>AI is off</strong>
                  <span>Separate consent is required before any simulated insight.</span>
                </div>
              </div>
            </div>
            <div className="landing-floating-card">
              <ShieldCheck size={20} aria-hidden="true" />
              <span>You control access and consent</span>
            </div>
          </div>
        </section>

        <section className="landing-steps" aria-labelledby="landing-steps-title">
          <div className="section-heading">
            <p className="eyebrow">A simple, deliberate flow</p>
            <h2 id="landing-steps-title">Private first. Optional insight second.</h2>
          </div>
          <div className="landing-step-grid">
            <article className="landing-step">
              <span className="step-number">01</span>
              <h3>Upload your report</h3>
              <p>Add a PDF, JPG, or PNG up to 10 MB with private notes only you can see.</p>
            </article>
            <article className="landing-step">
              <span className="step-number">02</span>
              <h3>Review your choice</h3>
              <p>See the purpose, data shared, limits, and policy before checking consent.</p>
            </article>
            <article className="landing-step">
              <span className="step-number">03</span>
              <h3>Stay in control</h3>
              <p>Download the original, revoke AI consent, or permanently delete a report.</p>
            </article>
          </div>
        </section>

        <Alert tone="warning" title="Educational prototype only">
          Nourish does not diagnose conditions, interpret results, or provide medical
          advice. Simulated insights are general educational content. Always speak with
          a qualified healthcare professional about your health.
        </Alert>

        <footer className="landing-footer">
          <Brand />
          <p>Private medical-report prototype · AI policy v1.0-2026</p>
        </footer>
      </main>
    </RootGate>
  );
}
