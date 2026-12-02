export const REPORT_TYPES = [
  "Blood Test",
  "Lipid Panel",
  "Diabetes Screening",
  "Thyroid Panel",
  "Other",
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
}

export interface AuthResponse {
  user: User;
  access: string;
  refresh: string;
}

export type AuthSession = AuthResponse;

export interface LoginInput {
  username: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  email: string;
  first_name: string;
  last_name: string;
}

export interface ReportConsent {
  exists: boolean;
  explicitly_consented: boolean;
  active: boolean;
  policy_version: string | null;
  consented_at: string | null;
  revoked_at: string | null;
}

export interface AiInsights {
  educational_summary: string;
  biomarkers: unknown[];
  suggested_dietary_tags: string[];
  generated_at: string;
  simulated: boolean;
}

export interface MedicalReport {
  id: string;
  title: string;
  report_type: ReportType;
  report_date: string | null;
  private_notes: string;
  original_filename: string;
  file_size: number;
  content_type: string;
  file_url: string;
  created_at: string;
  consent: ReportConsent;
  ai_insights: AiInsights | null;
}

export interface CreateReportInput {
  title: string;
  report_type: ReportType;
  report_date?: string;
  private_notes?: string;
  file: File;
}

export const AI_POLICY_VERSION = "v1.0-2026";
export const MAX_REPORT_FILE_BYTES = 10 * 1024 * 1024;
