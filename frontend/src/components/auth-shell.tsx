import { FileText, ShieldCheck, Sparkles } from "lucide-react";
import { AuthForm } from "@/components/auth-form";
import { Brand } from "@/components/brand";

export function AuthShell({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";

  return (
    <main className="auth-page">
      <section className="auth-intro" aria-labelledby="auth-intro-title">
        <Brand />
        <div className="auth-intro-copy">
          <p className="eyebrow">Your reports, your choice</p>
          <h1 id="auth-intro-title">
            A calmer way to understand your health reports.
          </h1>
          <p>
            Keep medical documents in one private place and choose whether to
            request general, educational dietary context.
          </p>
        </div>
        <ul className="auth-feature-list">
          <li>
            <span className="feature-icon"><FileText size={19} aria-hidden="true" /></span>
            <div>
              <strong>Private report storage</strong>
              <span>Only your authenticated account can access your files.</span>
            </div>
          </li>
          <li>
            <span className="feature-icon"><ShieldCheck size={19} aria-hidden="true" /></span>
            <div>
              <strong>Explicit AI consent</strong>
              <span>Uploading never turns on analysis. You opt in report by report.</span>
            </div>
          </li>
          <li>
            <span className="feature-icon"><Sparkles size={19} aria-hidden="true" /></span>
            <div>
              <strong>Educational, not diagnostic</strong>
              <span>Insights are simulated and never replace a clinician.</span>
            </div>
          </li>
        </ul>
        <p className="auth-safety-note">
          If you have urgent symptoms or concerns, contact a qualified healthcare
          professional. Do not use this prototype for medical decisions.
        </p>
      </section>

      <section className="auth-panel" aria-labelledby="auth-form-title">
        <div className="auth-form-wrap">
          <p className="eyebrow">{isRegister ? "Get started" : "Welcome back"}</p>
          <h2 id="auth-form-title">
            {isRegister ? "Create your private account" : "Sign in to your workspace"}
          </h2>
          <p className="auth-form-description">
            {isRegister
              ? "Register with the details you want associated with your private reports."
              : "Use your username and password to access your reports and consent settings."}
          </p>
          <AuthForm mode={mode} />
        </div>
      </section>
    </main>
  );
}
