import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  LoaderCircle,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

export type BadgeTone = "sage" | "coral" | "amber" | "neutral";

export function Badge({
  children,
  tone = "neutral",
  icon: Icon,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: LucideIcon;
}) {
  return (
    <span className={`badge badge-${tone}`}>
      {Icon ? <Icon size={13} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

const alertIcons: Record<string, LucideIcon> = {
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
  success: CheckCircle2,
  sage: ShieldCheck,
};

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: "error" | "warning" | "info" | "success" | "sage";
  title?: string;
  children: ReactNode;
}) {
  const Icon = alertIcons[tone];
  return (
    <div className={`alert alert-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <Icon className="alert-icon" size={19} aria-hidden="true" />
      <div className="alert-content">
        {title ? <p className="alert-title">{title}</p> : null}
        <div className="alert-body">{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {description ? <div className="page-description">{description}</div> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}

export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div className="loading-block" role="status">
      <LoaderCircle className="spinner" size={22} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function FullPageLoader({
  label = "Loading your workspace",
  children,
}: {
  label?: string;
  children?: ReactNode;
}) {
  return (
    <div className="full-page-loader">
      <LoaderCircle className="spinner" size={26} aria-hidden="true" />
      <p role="status">{label}</p>
      {children}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        <Icon size={25} strokeWidth={1.6} />
      </span>
      <h2>{title}</h2>
      <div className="empty-copy">{children}</div>
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p className="field-error" id={id} role="alert">
      {children}
    </p>
  );
}
