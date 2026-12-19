import type {
  AdminSettings,
  Assessment,
  AuditLogEntry,
  Audit,
  Bulletin,
  Campaign,
  ChangeRequest,
  DashboardData,
  Department,
  Hazard,
  Location,
  Me,
  Report,
  RiskCriteria,
  SafetyAction,
  SPI,
  Training,
  User,
  UserBrief,
} from "@/types";

const TOKEN_KEY = "nilesky_sms_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; query?: Query } = {},
): Promise<T> {
  const { method = "GET", body, query } = options;
  let url = `${path}`;
  if (query) {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, String(value));
      }
    });
    const serialized = params.toString();
    if (serialized) url += `?${serialized}`;
  }
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const payload = await response.json();
      if (typeof payload?.detail === "string") detail = payload.detail;
      else if (Array.isArray(payload?.detail)) {
        detail = payload.detail
          .map((item: { loc?: string[]; msg?: string }) => item.msg ?? "Invalid value")
          .join("; ");
      }
    } catch {
      // Keep the generic message when the response is not JSON.
    }
    if (response.status === 401 && path !== "/api/auth/login") {
      setToken(null);
      if (!window.location.pathname.startsWith("/login")) window.location.href = "/login";
    }
    throw new ApiError(detail, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ access_token: string; token_type: string; user: Me }>("/api/auth/login", {
        method: "POST",
        body: { email, password },
      }),
    me: () => request<Me>("/api/auth/me"),
  },
  users: {
    assignable: () => request<UserBrief[]>("/api/users/assignable"),
  },
  organization: {
    departments: () => request<Department[]>("/api/departments"),
    locations: () => request<Location[]>("/api/locations"),
  },
  dashboard: {
    summary: () => request<DashboardData>("/api/dashboard/summary"),
  },
  reports: {
    list: (query?: Query) => request<Report[]>("/api/reports", { query }),
    get: (id: number) => request<Report>(`/api/reports/${id}`),
    create: (body: unknown) => request<Report>("/api/reports", { method: "POST", body }),
    startReview: (id: number) => request<Report>(`/api/reports/${id}/start-review`, { method: "POST" }),
    review: (id: number, body: unknown) => request<Report>(`/api/reports/${id}/review`, { method: "POST", body }),
  },
  hazards: {
    list: (query?: Query) => request<Hazard[]>("/api/hazards", { query }),
    get: (id: number) => request<Hazard>(`/api/hazards/${id}`),
    create: (body: unknown) => request<Hazard>("/api/hazards", { method: "POST", body }),
    update: (id: number, body: unknown) => request<Hazard>(`/api/hazards/${id}`, { method: "PATCH", body }),
    linkReport: (id: number, reportId: number) =>
      request<Hazard>(`/api/hazards/${id}/link-report`, { method: "POST", body: { report_id: reportId } }),
    close: (id: number, closureNotes: string) =>
      request<Hazard>(`/api/hazards/${id}/close`, {
        method: "POST",
        body: { closure_notes: closureNotes },
      }),
  },
  risk: {
    criteria: () => request<RiskCriteria>("/api/risk/criteria"),
    assessments: (hazardId: number) =>
      request<Assessment[]>(`/api/hazards/${hazardId}/assessments`),
    addAssessment: (hazardId: number, body: unknown, type: "initial" | "residual") =>
      request<Assessment>(`/api/hazards/${hazardId}/assessments?assessment_type=${type}`, {
        method: "POST",
        body,
      }),
    accept: (hazardId: number, justification: string) =>
      request<{ message: string; hazard_status: string }>(`/api/hazards/${hazardId}/accept-risk`, {
        method: "POST",
        body: { justification },
      }),
  },
  actions: {
    list: (query?: Query) => request<SafetyAction[]>("/api/actions", { query }),
    get: (id: number) => request<SafetyAction>(`/api/actions/${id}`),
    create: (body: unknown) => request<SafetyAction>("/api/actions", { method: "POST", body }),
    update: (id: number, body: unknown) =>
      request<SafetyAction>(`/api/actions/${id}`, { method: "PATCH", body }),
    progress: (id: number, body: unknown) =>
      request<SafetyAction>(`/api/actions/${id}/progress`, { method: "POST", body }),
    evidence: (id: number, body: unknown) =>
      request<SafetyAction>(`/api/actions/${id}/evidence`, { method: "POST", body }),
    verify: (id: number, body: unknown) =>
      request<SafetyAction>(`/api/actions/${id}/verify`, { method: "POST", body }),
  },
  changes: {
    list: () => request<ChangeRequest[]>("/api/changes"),
    get: (id: number) => request<ChangeRequest>(`/api/changes/${id}`),
    create: (body: unknown) => request<ChangeRequest>("/api/changes", { method: "POST", body }),
    update: (id: number, body: unknown) =>
      request<ChangeRequest>(`/api/changes/${id}`, { method: "PATCH", body }),
    linkHazard: (id: number, hazardId: number) =>
      request<ChangeRequest>(`/api/changes/${id}/link-hazard`, {
        method: "POST",
        body: { hazard_id: hazardId },
      }),
    submit: (id: number) => request<ChangeRequest>(`/api/changes/${id}/submit`, { method: "POST" }),
    startReview: (id: number) =>
      request<ChangeRequest>(`/api/changes/${id}/start-review`, { method: "POST" }),
    authorize: (id: number, body: unknown) =>
      request<ChangeRequest>(`/api/changes/${id}/authorize`, { method: "POST", body }),
    implement: (id: number, implementationNotes: string) =>
      request<ChangeRequest>(`/api/changes/${id}/implement`, {
        method: "POST",
        body: { implementation_notes: implementationNotes },
      }),
    postReview: (id: number, body: unknown) =>
      request<ChangeRequest>(`/api/changes/${id}/post-review`, { method: "POST", body }),
  },
  assurance: {
    spis: () => request<SPI[]>("/api/assurance/spis"),
    createSpi: (body: unknown) => request<SPI>("/api/assurance/spis", { method: "POST", body }),
    addMeasurement: (id: number, body: unknown) =>
      request<SPI>(`/api/assurance/spis/${id}/measurements`, { method: "POST", body }),
    audits: () => request<Audit[]>("/api/assurance/audits"),
    createAudit: (body: unknown) => request<Audit>("/api/assurance/audits", { method: "POST", body }),
    updateAudit: (id: number, body: unknown) =>
      request<Audit>(`/api/assurance/audits/${id}`, { method: "PATCH", body }),
    addFinding: (id: number, body: unknown) =>
      request<Audit>(`/api/assurance/audits/${id}/findings`, { method: "POST", body }),
    updateFinding: (id: number, body: unknown) =>
      request<{ id: number; status: string }>(`/api/assurance/findings/${id}`, { method: "PATCH", body }),
  },
  promotion: {
    bulletins: () => request<Bulletin[]>("/api/promotion/bulletins"),
    createBulletin: (body: unknown) =>
      request<Bulletin>("/api/promotion/bulletins", { method: "POST", body }),
    publishBulletin: (id: number) =>
      request<Bulletin>(`/api/promotion/bulletins/${id}/publish`, { method: "POST" }),
    campaigns: () => request<Campaign[]>("/api/promotion/campaigns"),
    createCampaign: (body: unknown) =>
      request<Campaign>("/api/promotion/campaigns", { method: "POST", body }),
    updateCampaignStatus: (id: number, status: string) =>
      request<Campaign>(`/api/promotion/campaigns/${id}/status`, {
        method: "PATCH",
        body: { status },
      }),
    training: () => request<Training[]>("/api/promotion/training"),
    createTraining: (body: unknown) =>
      request<Training>("/api/promotion/training", { method: "POST", body }),
    updateTraining: (id: number, body: unknown) =>
      request<Training>(`/api/promotion/training/${id}`, { method: "PATCH", body }),
  },
  admin: {
    users: () => request<User[]>("/api/admin/users"),
    createUser: (body: unknown) => request<User>("/api/admin/users", { method: "POST", body }),
    updateUser: (id: number, body: unknown) =>
      request<User>(`/api/admin/users/${id}`, { method: "PATCH", body }),
    createDepartment: (body: unknown) =>
      request<Department>("/api/admin/departments", { method: "POST", body }),
    createLocation: (body: unknown) =>
      request<Location>("/api/admin/locations", { method: "POST", body }),
    settings: () => request<AdminSettings>("/api/admin/settings"),
    loadDemoData: () => request<AdminSettings>("/api/admin/demo-data", { method: "POST" }),
  },
  auditLog: {
    list: (query?: Query) => request<AuditLogEntry[]>("/api/audit-log", { query }),
  },
};
