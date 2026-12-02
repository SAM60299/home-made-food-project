import {
  clearStoredSession,
  readStoredSession,
  updateStoredAccess,
} from "@/lib/auth-storage";
import { AI_POLICY_VERSION, REPORT_TYPES } from "@/lib/types";
import type {
  AiInsights,
  AuthResponse,
  AuthSession,
  CreateDietPlanInput,
  CreateReportInput,
  CustomerHealthProfile,
  DietPlanDetail,
  DietPlanSummary,
  GroceryListResponse,
  LoginInput,
  MealAlternative,
  MedicalReport,
  RegisterInput,
  ReportConsent,
  ReportType,
  UpdateHealthProfileInput,
  UpdateProfileInput,
  UpdateReportInput,
  User,
} from "@/lib/types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL?.trim() || "").replace(/\/+$/, "");

export type ApiErrorKind = "network" | "validation" | "http";

export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly fieldErrors: Record<string, string[]>;

  constructor(
    message: string,
    status = 0,
    kind: ApiErrorKind = "http",
    fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.kind = kind;
    this.fieldErrors = fieldErrors;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectMessages(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectMessages);
  if (isRecord(value)) return Object.values(value).flatMap(collectMessages);
  return [];
}

function defaultHttpMessage(status: number): string {
  if (status === 401) return "Please sign in to continue.";
  if (status === 403) return "You do not have permission to perform this action.";
  if (status === 404) return "The requested report could not be found.";
  if (status === 429) return "Too many requests. Please wait and try again.";
  if (status >= 500) return "The server could not complete this request. Please try again.";
  return "The request could not be completed. Please try again.";
}

function toApiError(status: number, payload: unknown): ApiError {
  const fieldErrors: Record<string, string[]> = {};
  let detail = "";

  if (isRecord(payload)) {
    if (typeof payload.detail === "string") {
      detail = payload.detail;
    } else if (payload.detail !== undefined) {
      detail = collectMessages(payload.detail).join(" ");
    }

    for (const [field, value] of Object.entries(payload)) {
      if (field === "detail") continue;
      const messages = collectMessages(value);
      if (messages.length > 0) {
        fieldErrors[field === "non_field_errors" ? "_form" : field] = messages;
      }
    }
  } else if (typeof payload === "string" && payload.trim()) {
    detail = payload.trim();
  }

  const kind: ApiErrorKind =
    status === 400 || status === 422 ? "validation" : "http";
  const message =
    detail ||
    (Object.keys(fieldErrors).length > 0
      ? "Please correct the highlighted fields and try again."
      : defaultHttpMessage(status));

  return new ApiError(message, status, kind, fieldErrors);
}

function networkError(): ApiError {
  return new ApiError(
    "Could not reach the server. Check your connection and make sure the API is running, then try again.",
    0,
    "network",
  );
}

async function parseJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function parseVoidBody(): Promise<void> {
  return;
}

async function parseBlobBody(response: Response): Promise<Blob> {
  return response.blob();
}

let refreshInFlight: Promise<string | null> | null = null;

async function performTokenRefresh(): Promise<string | null> {
  const session = readStoredSession();
  if (!session?.refresh) return null;

  try {
    const response = await fetch(`${API_BASE}/api/auth/refresh/`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh: session.refresh }),
    });
    const payload = await parseJsonBody(response);

    if (!response.ok || !isRecord(payload) || typeof payload.access !== "string" || payload.access.length === 0) {
      clearStoredSession();
      return null;
    }

    const updated = updateStoredAccess(payload.access);
    return updated?.access ?? null;
  } catch {
    clearStoredSession();
    return null;
  }
}

function refreshStoredAccess(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = performTokenRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

interface RequestOptions extends RequestInit {
  authenticated?: boolean;
}

async function sendRequest<T>(
  path: string,
  options: RequestOptions,
  parse: (response: Response) => Promise<T>,
  allowRefresh = true,
): Promise<T> {
  const { authenticated = true, headers, ...init } = options;
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");

  if (authenticated) {
    const access = readStoredSession()?.access;
    if (access) requestHeaders.set("Authorization", `Bearer ${access}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: requestHeaders,
    });
  } catch {
    throw networkError();
  }

  if (response.status === 401 && authenticated && allowRefresh) {
    const refreshedAccess = await refreshStoredAccess();
    if (refreshedAccess) {
      return sendRequest<T>(path, options, parse, false);
    }
  }

  if (!response.ok) {
    const payload = path.endsWith("/file/") && response.status !== 401
      ? await response.text()
      : await parseJsonBody(response);
    throw toApiError(response.status, payload);
  }

  return parse(response);
}

async function requestJson<T>(
  path: string,
  options: RequestOptions = {},
  allowRefresh = true,
): Promise<T> {
  return sendRequest<T>(
    path,
    options,
    (response) => parseJsonBody(response) as Promise<T>,
    allowRefresh,
  );
}

function isUser(value: unknown): value is User {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "number" &&
    typeof value.username === "string" &&
    typeof value.email === "string" &&
    typeof value.first_name === "string" &&
    typeof value.last_name === "string"
  );
}

function isConsent(value: unknown): value is ReportConsent {
  if (!isRecord(value)) return false;
  return (
    typeof value.exists === "boolean" &&
    typeof value.explicitly_consented === "boolean" &&
    typeof value.active === "boolean" &&
    (value.policy_version === null || typeof value.policy_version === "string") &&
    (value.consented_at === null || typeof value.consented_at === "string") &&
    (value.revoked_at === null || typeof value.revoked_at === "string")
  );
}

function isAiInsights(value: unknown): value is AiInsights {
  if (!isRecord(value)) return false;
  return (
    typeof value.educational_summary === "string" &&
    Array.isArray(value.biomarkers) &&
    Array.isArray(value.suggested_dietary_tags) &&
    value.suggested_dietary_tags.every((tag) => typeof tag === "string") &&
    typeof value.generated_at === "string" &&
    typeof value.simulated === "boolean"
  );
}

function isMedicalReport(value: unknown): value is MedicalReport {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.report_type === "string" &&
    REPORT_TYPES.includes(value.report_type as ReportType) &&
    (value.report_date === null || typeof value.report_date === "string") &&
    typeof value.private_notes === "string" &&
    typeof value.original_filename === "string" &&
    typeof value.file_size === "number" &&
    typeof value.content_type === "string" &&
    typeof value.file_url === "string" &&
    typeof value.created_at === "string" &&
    isConsent(value.consent) &&
    (value.ai_insights === null || isAiInsights(value.ai_insights))
  );
}

function unexpectedResponse(): ApiError {
  return new ApiError(
    "The server returned an unexpected response. Please try again.",
    502,
    "http",
  );
}

function requireAuthResponse(value: unknown): AuthResponse {
  if (
    !isRecord(value) ||
    !isUser(value.user) ||
    typeof value.access !== "string" ||
    value.access.length === 0 ||
    typeof value.refresh !== "string" ||
    value.refresh.length === 0
  ) {
    throw unexpectedResponse();
  }
  return { user: value.user, access: value.access, refresh: value.refresh };
}

function requireReport(value: unknown): MedicalReport {
  if (!isMedicalReport(value)) throw unexpectedResponse();
  return value;
}

export const api = {
  async login(input: LoginInput): Promise<AuthResponse> {
    const payload = await requestJson<unknown>(
      "/api/auth/login/",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        authenticated: false,
      },
    );
    return requireAuthResponse(payload);
  },

  async register(input: RegisterInput): Promise<AuthResponse> {
    const payload = await requestJson<unknown>(
      "/api/auth/register/",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        authenticated: false,
      },
    );
    return requireAuthResponse(payload);
  },

  async getCurrentUser(): Promise<User> {
    const payload = await requestJson<unknown>("/api/auth/me/");
    if (!isRecord(payload) || !isUser(payload.user)) throw unexpectedResponse();
    return payload.user;
  },

  async updateCurrentUser(input: UpdateProfileInput): Promise<User> {
    const payload = await requestJson<unknown>("/api/auth/me/", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!isRecord(payload) || !isUser(payload.user)) throw unexpectedResponse();
    return payload.user;
  },

  async getHealthProfile(): Promise<CustomerHealthProfile> {
    return requestJson<CustomerHealthProfile>("/api/health-profile/");
  },

  async updateHealthProfile(input: UpdateHealthProfileInput): Promise<CustomerHealthProfile> {
    return requestJson<CustomerHealthProfile>("/api/health-profile/", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  },

  async listReports(): Promise<MedicalReport[]> {
    const payload = await requestJson<unknown>("/api/medical-reports/");
    if (!Array.isArray(payload) || !payload.every(isMedicalReport)) {
      throw unexpectedResponse();
    }
    return payload;
  },

  async getReport(id: string): Promise<MedicalReport> {
    const payload = await requestJson<unknown>(
      `/api/medical-reports/${encodeURIComponent(id)}/`,
    );
    return requireReport(payload);
  },

  async createReport(input: CreateReportInput): Promise<MedicalReport> {
    const body = new FormData();
    body.append("title", input.title);
    body.append("report_type", input.report_type);
    body.append("file", input.file);
    if (input.report_date) body.append("report_date", input.report_date);
    if (input.private_notes) body.append("private_notes", input.private_notes);

    const payload = await requestJson<unknown>("/api/medical-reports/", {
      method: "POST",
      body,
    });
    return requireReport(payload);
  },

  async updateReport(id: string, input: UpdateReportInput): Promise<MedicalReport> {
    const payload = await requestJson<unknown>(
      `/api/medical-reports/${encodeURIComponent(id)}/`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      },
    );
    return requireReport(payload);
  },

  async deleteReport(id: string): Promise<void> {
    await sendRequest<void>(
      `/api/medical-reports/${encodeURIComponent(id)}/`,
      { method: "DELETE" },
      parseVoidBody,
    );
  },

  async downloadReportFile(id: string): Promise<Blob> {
    return sendRequest<Blob>(
      `/api/medical-reports/${encodeURIComponent(id)}/file/`,
      { method: "GET" },
      parseBlobBody,
    );
  },

  async consentToAi(id: string): Promise<MedicalReport> {
    const payload = await requestJson<unknown>(
      `/api/medical-reports/${encodeURIComponent(id)}/consent-ai/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          explicitly_consented: true,
          policy_version: AI_POLICY_VERSION,
        }),
      },
    );
    return requireReport(payload);
  },

  async revokeAiConsent(id: string): Promise<MedicalReport> {
    const payload = await requestJson<unknown>(
      `/api/medical-reports/${encodeURIComponent(id)}/revoke-ai-consent/`,
      { method: "POST" },
    );
    return requireReport(payload);
  },

  async listDietPlans(): Promise<DietPlanSummary[]> {
    return requestJson<DietPlanSummary[]>("/api/diet-plans/");
  },

  async getDietPlan(id: string): Promise<DietPlanDetail> {
    return requestJson<DietPlanDetail>(`/api/diet-plans/${encodeURIComponent(id)}/`);
  },

  async createDietPlan(input: CreateDietPlanInput): Promise<DietPlanDetail> {
    return requestJson<DietPlanDetail>("/api/diet-plans/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  },

  async updateDietPlan(id: string, input: Partial<CreateDietPlanInput>): Promise<DietPlanDetail> {
    return requestJson<DietPlanDetail>(`/api/diet-plans/${encodeURIComponent(id)}/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  },

  async deleteDietPlan(id: string): Promise<void> {
    await sendRequest<void>(
      `/api/diet-plans/${encodeURIComponent(id)}/`,
      { method: "DELETE" },
      parseVoidBody,
    );
  },

  async saveDietPlan(id: string): Promise<DietPlanDetail> {
    return requestJson<DietPlanDetail>(
      `/api/diet-plans/${encodeURIComponent(id)}/save-plan/`,
      { method: "POST" },
    );
  },

  async regenerateDietPlan(id: string): Promise<DietPlanDetail> {
    return requestJson<DietPlanDetail>(
      `/api/diet-plans/${encodeURIComponent(id)}/regenerate/`,
      { method: "POST" },
    );
  },

  async updateMealServingSize(
    planId: string,
    mealId: string,
    servingSize: number,
  ): Promise<DietPlanDetail> {
    return requestJson<DietPlanDetail>(
      `/api/diet-plans/${encodeURIComponent(planId)}/meals/${encodeURIComponent(mealId)}/serving-size/`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serving_size: servingSize }),
      },
    );
  },

  async replaceMeal(
    planId: string,
    mealId: string,
    mealCode?: string,
  ): Promise<DietPlanDetail> {
    return requestJson<DietPlanDetail>(
      `/api/diet-plans/${encodeURIComponent(planId)}/meals/${encodeURIComponent(mealId)}/replace/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mealCode ? { meal_code: mealCode } : {}),
      },
    );
  },

  async getMealAlternatives(
    planId: string,
    mealId: string,
  ): Promise<MealAlternative[]> {
    const payload = await requestJson<{ alternatives: MealAlternative[] }>(
      `/api/diet-plans/${encodeURIComponent(planId)}/meals/${encodeURIComponent(mealId)}/alternatives/`,
    );
    return payload.alternatives;
  },

  async getDietPlanGroceryList(id: string): Promise<GroceryListResponse> {
    return requestJson<GroceryListResponse>(
      `/api/diet-plans/${encodeURIComponent(id)}/grocery-list/`,
    );
  },
};

export function getApiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.kind === "network";
}

export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export type { AuthSession };
