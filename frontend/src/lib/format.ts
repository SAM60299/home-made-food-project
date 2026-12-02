import type { ReportConsent, User } from "@/lib/types";

const DATE_ONLY_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDateOnly(value: string | null | undefined): string {
  if (!value) return "Not provided";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;

  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return Number.isNaN(date.getTime()) ? value : DATE_ONLY_FORMATTER.format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : DATE_TIME_FORMATTER.format(date);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getUserDisplayName(user: User | null): string {
  if (!user) return "Your account";
  const fullName = `${user.first_name} ${user.last_name}`.trim();
  return fullName || user.username;
}

export function getUserInitials(user: User | null): string {
  if (!user) return "?";
  const source = `${user.first_name} ${user.last_name}`.trim() || user.username;
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export type ConsentState = "not-requested" | "active" | "revoked" | "inactive";

export function getConsentState(consent: ReportConsent): ConsentState {
  if (consent.active) return "active";
  if (consent.revoked_at) return "revoked";
  if (consent.exists) return "inactive";
  return "not-requested";
}
