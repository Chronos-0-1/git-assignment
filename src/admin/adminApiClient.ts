import {
  clearAdminToken,
  getAdminToken,
  normalizeAdminTokenInput,
} from "./auth/adminTokenStorage";
import type {
  AdminContentLintResult,
  AdminRebuildDerivedResult,
  AdminAssetItem,
  AdminArticleDetail,
  AdminArticleListItem,
  AdminArticlePreviewTokenResult,
  AdminArticleRevisionDetail,
  AdminArticleRevisionItem,
  AdminArticleStatus,
  AdminMagazineDetail,
  AdminMagazineListItem,
  AdminMagazineStatus,
  AdminIapTransactionItem,
  AdminUserItem,
  AdminWebhookEventItem,
  AuditLogItem,
  CronJobName,
  CronRunItem,
  CronRunTriggerResponse,
  DataResponse,
  EntitlementItem,
  ErrorResponse,
  ListResponse,
  ReconcileResponse,
} from "./types";

interface RequestOptions extends Omit<RequestInit, "headers"> {
  headers?: HeadersInit;
}

interface QueryParams {
  [key: string]: string | number | boolean | undefined | null;
}

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

const LOCAL_BACKEND_ORIGIN = "http://localhost:3201";

function isLocalHostName(hostname: string) {
  const normalized = hostname.toLowerCase();
  return normalized === "localhost" || normalized === "127.0.0.1";
}

function isRunningOnLocalhost() {
  if (typeof window === "undefined") return false;
  return isLocalHostName(window.location.hostname);
}

function isLocalBackendUrl(url: string) {
  try {
    return isLocalHostName(new URL(url).hostname);
  } catch {
    return false;
  }
}

function resolveApiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured) {
    const normalized = trimTrailingSlash(configured);
    if (isRunningOnLocalhost() && !isLocalBackendUrl(normalized)) {
      return LOCAL_BACKEND_ORIGIN;
    }
    return normalized;
  }

  if (import.meta.env.DEV) {
    // In dev, use same-origin `/api` and rely on Vite proxy.
    return "";
  }

  if (isRunningOnLocalhost()) {
    // `vite preview`/static local testing has no /api proxy.
    return LOCAL_BACKEND_ORIGIN;
  }

  throw new Error("VITE_API_BASE_URL is required for production builds.");
}

function resolveApiFallbackBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (isRunningOnLocalhost()) {
    return LOCAL_BACKEND_ORIGIN;
  }
  if (configured) {
    return trimTrailingSlash(configured);
  }
  if (import.meta.env.DEV) {
    return LOCAL_BACKEND_ORIGIN;
  }
  return "";
}

function normalizePathWithBase(path: string, baseUrl?: string) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  if (!baseUrl) {
    if (path.startsWith("/")) return path;
    return `/${path}`;
  }
  if (path.startsWith("/")) {
    return new URL(path, `${baseUrl}/`).toString();
  }
  return new URL(`/${path}`, `${baseUrl}/`).toString();
}

function normalizePath(path: string) {
  return normalizePathWithBase(path, ADMIN_API_BASE_URL);
}

function buildQuery(params: QueryParams) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }
  return query.toString();
}

export class AdminApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;

  constructor({
    status,
    message,
    code,
    requestId,
  }: {
    status: number;
    message: string;
    code?: string;
    requestId?: string;
  }) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

function toNetworkAdminApiError(path: string) {
  return new AdminApiError({
    status: 0,
    code: "NETWORK_ERROR",
    message: `API 연결에 실패했습니다: ${path}. 백엔드 실행 상태와 API 주소/프록시(VITE_API_BASE_URL)를 확인하세요.`,
  });
}

function withAuthorizationHeader(headers: Headers, token: string) {
  const normalized = normalizeAdminTokenInput(token);
  if (!normalized) {
    throw new AdminApiError({
      status: 401,
      code: "UNAUTHORIZED",
      message: "Admin API key is required.",
    });
  }

  try {
    headers.set("authorization", `Bearer ${normalized}`);
  } catch {
    throw new AdminApiError({
      status: 400,
      code: "INVALID_ADMIN_KEY_FORMAT",
      message: "API key format is invalid. Remove hidden/special characters and retry.",
    });
  }
}

export const ADMIN_API_BASE_URL = resolveApiBaseUrl();
export const ADMIN_API_FALLBACK_BASE_URL = resolveApiFallbackBaseUrl();
export const ADMIN_AUTH_EXPIRED_EVENT = "arte:admin-auth-expired";

let currentRequestId: string | undefined;

function saveRequestId(requestId: string) {
  currentRequestId = requestId;
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.setItem("arte_admin_request_id", requestId);
  } catch {
    // ignore storage failures
  }
}

function readRequestIdFromStorage() {
  if (typeof window === "undefined") {
    return undefined;
  }
  try {
    const value = window.sessionStorage.getItem("arte_admin_request_id")?.trim();
    return value || undefined;
  } catch {
    return undefined;
  }
}

function generateRequestId() {
  if (typeof globalThis !== "undefined") {
    const candidate = globalThis.crypto?.randomUUID?.();
    if (candidate) {
      return candidate;
    }
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function resolveRequestId() {
  const existing = currentRequestId ?? readRequestIdFromStorage();
  if (existing) return existing;
  const generated = generateRequestId();
  saveRequestId(generated);
  return generated;
}

async function fetchWithFallback(path: string, options: RequestInit) {
  const primaryUrl = normalizePath(path);
  const fallbackBase = ADMIN_API_FALLBACK_BASE_URL;
  const fallbackUrl = fallbackBase ? normalizePathWithBase(path, fallbackBase) : "";

  const shouldRetryWithFallback = (response: Response) => {
    if (!fallbackUrl || fallbackUrl === primaryUrl) {
      return false;
    }
    if (!path.startsWith("/api/")) {
      return false;
    }
    if (!(response.status === 404 || response.status === 502 || response.status === 503 || response.status === 504)) {
      return false;
    }
    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    return contentType.includes("text/html") || contentType === "";
  };

  try {
    const primaryResponse = await fetch(primaryUrl, options);
    if (!shouldRetryWithFallback(primaryResponse)) {
      return primaryResponse;
    }
    return fetch(fallbackUrl, options);
  } catch (primaryError) {
    if (!fallbackUrl || fallbackUrl === primaryUrl) {
      throw primaryError;
    }
    return fetch(fallbackUrl, options);
  }
}

export async function exchangeAdminSession(adminApiKey: string) {
  const normalized = normalizeAdminTokenInput(adminApiKey);
  if (!normalized) {
    throw new AdminApiError({
      status: 401,
      code: "UNAUTHORIZED",
      message: "Admin API key is required.",
    });
  }

  const headers = new Headers({
    accept: "application/json",
    "x-request-id": resolveRequestId(),
  });
  withAuthorizationHeader(headers, normalized);

  let response: Response;
  try {
    response = await fetchWithFallback("/api/admin/auth/exchange", {
      method: "POST",
      headers,
    });
  } catch {
    throw toNetworkAdminApiError("/api/admin/auth/exchange");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorPayload = payload as ErrorResponse | null;
    throw new AdminApiError({
      status: response.status,
      code: errorPayload?.error?.code,
      message: errorPayload?.error?.message ?? `Request failed with status ${response.status}`,
      requestId: response.headers.get("x-request-id") ?? undefined,
    });
  }

  const inboundRequestId = response.headers.get("x-request-id")?.trim();
  if (inboundRequestId) {
    saveRequestId(inboundRequestId);
  }

  return (payload as DataResponse<{ token: string; expiresIn: number; role: string }>).data;
}

export async function logoutAdminSession() {
  const token = getAdminToken();
  if (!token) {
    return { ok: true as const };
  }

  const headers = new Headers({
    accept: "application/json",
    "x-request-id": resolveRequestId(),
  });
  withAuthorizationHeader(headers, token);

  let response: Response;
  try {
    response = await fetchWithFallback("/api/admin/auth/logout", {
      method: "POST",
      headers,
    });
  } catch {
    throw toNetworkAdminApiError("/api/admin/auth/logout");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorPayload = payload as ErrorResponse | null;
    throw new AdminApiError({
      status: response.status,
      code: errorPayload?.error?.code,
      message: errorPayload?.error?.message ?? `Request failed with status ${response.status}`,
      requestId: response.headers.get("x-request-id") ?? undefined,
    });
  }

  const inboundRequestId = response.headers.get("x-request-id")?.trim();
  if (inboundRequestId) {
    saveRequestId(inboundRequestId);
  }

  return (payload as DataResponse<{ ok: true }>).data;
}

async function adminRequestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getAdminToken();
  if (!token) {
    if (typeof window !== "undefined") {
      clearAdminToken();
      window.dispatchEvent(new CustomEvent(ADMIN_AUTH_EXPIRED_EVENT));
    }
    throw new AdminApiError({
      status: 401,
      code: "UNAUTHORIZED",
      message: "Admin token is required.",
    });
  }

  const headers = new Headers(options.headers);
  headers.set("accept", "application/json");
  withAuthorizationHeader(headers, token);
  if (!headers.has("x-request-id")) {
    headers.set("x-request-id", resolveRequestId());
  }

  let response: Response;
  try {
    response = await fetchWithFallback(path, {
      ...options,
      headers,
    });
  } catch {
    throw toNetworkAdminApiError(path);
  }

  const inboundRequestId = response.headers.get("x-request-id")?.trim();
  if (inboundRequestId) {
    saveRequestId(inboundRequestId);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorPayload = payload as ErrorResponse | null;
    if (response.status === 401 && typeof window !== "undefined") {
      clearAdminToken();
      window.dispatchEvent(new CustomEvent(ADMIN_AUTH_EXPIRED_EVENT));
    }
    throw new AdminApiError({
      status: response.status,
      code: errorPayload?.error?.code,
      message:
        errorPayload?.error?.message ??
        `Request failed with status ${response.status}`,
      requestId: response.headers.get("x-request-id") ?? undefined,
    });
  }

  return payload as T;
}

function jsonBody(body?: unknown): RequestOptions {
  return {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  };
}

export async function validateAdminToken() {
  const query = buildQuery({ page: 1, pageSize: 1 });
  await adminRequestJson<ListResponse<AdminUserItem>>(`/api/admin/users?${query}`);
}

export async function listUsers(input: {
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    q: input.q,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  return adminRequestJson<ListResponse<AdminUserItem>>(`/api/admin/users?${query}`);
}

export async function getUserEntitlements(userId: string) {
  const response = await adminRequestJson<{ items: EntitlementItem[] }>(
    `/api/admin/users/${encodeURIComponent(userId)}/entitlements`,
  );
  return response.items;
}

export async function runUserReconcile(userId: string) {
  const response = await adminRequestJson<DataResponse<ReconcileResponse>>(
    "/api/admin/iap/reconcile-user",
    jsonBody({ userId }),
  );
  return response.data;
}

export async function listAdminArticles(input: {
  status?: AdminArticleStatus;
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    status: input.status,
    q: input.q,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  return adminRequestJson<ListResponse<AdminArticleListItem>>(`/api/admin/articles?${query}`);
}

export async function listAdminMagazines(input: {
  status?: AdminMagazineStatus;
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    status: input.status,
    q: input.q,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  return adminRequestJson<ListResponse<AdminMagazineListItem>>(`/api/admin/magazines?${query}`);
}

export async function listAdminAssets(input: {
  q?: string;
  page?: number;
  pageSize?: number;
  includeDeleted?: boolean;
}) {
  const query = buildQuery({
    q: input.q,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
    includeDeleted: input.includeDeleted ? "1" : undefined,
  });
  return adminRequestJson<ListResponse<AdminAssetItem>>(`/api/admin/assets?${query}`);
}

export async function uploadAdminAsset(input: {
  file: File;
  alt: string;
  caption?: string;
  credit?: string;
}) {
  const formData = new FormData();
  formData.set("file", input.file);
  formData.set("alt", input.alt);
  if (input.caption?.trim()) {
    formData.set("caption", input.caption.trim());
  }
  if (input.credit?.trim()) {
    formData.set("credit", input.credit.trim());
  }

  const response = await adminRequestJson<DataResponse<AdminAssetItem>>(
    "/api/admin/assets/upload",
    {
      method: "POST",
      body: formData,
    },
  );
  return response.data;
}

export async function getAdminArticle(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<AdminArticleDetail>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}`,
  );
  return response.data;
}

export async function createAdminArticle(payload: {
  title: string;
  slug?: string;
  dek?: string;
  blocks?: AdminArticleDetail["blocks"];
}) {
  const response = await adminRequestJson<DataResponse<AdminArticleDetail>>(
    "/api/admin/articles",
    jsonBody(payload),
  );
  return response.data;
}

export async function createAdminMagazine(payload: {
  slug: string;
  title: string;
  subtitle?: string;
  templateKey: string;
  themeKey: string;
  coverAssetId?: string | null;
  coverPlacement?: {
    x: number;
    y: number;
    zoom: number;
    textX?: number;
    textY?: number;
    textWidth?: number;
    textAlign?: "left" | "center" | "right";
    mediaType?: "image" | "video" | null;
    playbackMode?: "loop" | "intro_then_hold" | "intro_then_loop";
    holdAssetId?: string | null;
    holdMediaUrl?: string | null;
    holdMediaAlt?: string;
    holdMediaType?: "image" | "video" | null;
    holdX?: number;
    holdY?: number;
    holdZoom?: number;
  } | null;
  featured?: boolean;
}) {
  const response = await adminRequestJson<DataResponse<AdminMagazineDetail>>(
    "/api/admin/magazines",
    jsonBody(payload),
  );
  return response.data;
}

export async function getAdminMagazine(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<AdminMagazineDetail>>(
    `/api/admin/magazines/${encodeURIComponent(idOrSlug)}`,
  );
  return response.data;
}

export async function updateAdminMagazine(
  idOrSlug: string,
  payload: {
    slug?: string;
    title?: string;
    subtitle?: string | null;
    templateKey?: string;
    themeKey?: string;
    coverAssetId?: string | null;
    coverPlacement?: {
      x: number;
      y: number;
      zoom: number;
      textX?: number;
      textY?: number;
      textWidth?: number;
      textAlign?: "left" | "center" | "right";
      mediaType?: "image" | "video" | null;
      playbackMode?: "loop" | "intro_then_hold" | "intro_then_loop";
      holdAssetId?: string | null;
      holdMediaUrl?: string | null;
      holdMediaAlt?: string;
      holdMediaType?: "image" | "video" | null;
      holdX?: number;
      holdY?: number;
      holdZoom?: number;
    } | null;
    featured?: boolean;
  },
) {
  const response = await adminRequestJson<DataResponse<AdminMagazineDetail>>(
    `/api/admin/magazines/${encodeURIComponent(idOrSlug)}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  return response.data;
}

export async function getAdminMagazineCuration(idOrSlug: string) {
  const response = await adminRequestJson<
    DataResponse<{
      slug: string;
      title: string;
      sections: Array<{
        key: string;
        title: string;
        description?: string;
        articleSlugs: string[];
        layout?: "list" | "grid" | "carousel";
      }>;
    }>
  >(`/api/admin/magazines/${encodeURIComponent(idOrSlug)}/curation`);
  return response.data;
}

export async function updateAdminMagazineCuration(
  idOrSlug: string,
  payload: {
    sections: Array<{
      key: string;
      title: string;
      description?: string;
      articleSlugs: string[];
      layout?: "list" | "grid" | "carousel";
    }>;
  },
) {
  const response = await adminRequestJson<DataResponse<{ ok: true }>>(
    `/api/admin/magazines/${encodeURIComponent(idOrSlug)}/curation`,
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  return response.data;
}

export async function publishAdminMagazine(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<AdminMagazineDetail>>(
    `/api/admin/magazines/${encodeURIComponent(idOrSlug)}/publish`,
    jsonBody(),
  );
  return response.data;
}

export async function updateAdminArticle(idOrSlug: string, payload: {
  title?: string;
  slug?: string;
  dek?: string;
  blocks?: AdminArticleDetail["blocks"];
}) {
  const response = await adminRequestJson<DataResponse<AdminArticleDetail>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  return response.data;
}

export async function publishAdminArticle(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<AdminArticleDetail>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/publish`,
    jsonBody(),
  );
  return response.data;
}

export async function unpublishAdminArticle(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<AdminArticleDetail>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/unpublish`,
    jsonBody(),
  );
  return response.data;
}

export async function scheduleAdminArticle(idOrSlug: string, scheduledAt: string) {
  const response = await adminRequestJson<DataResponse<AdminArticleDetail>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/schedule`,
    {
      method: "PUT",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ scheduledAt }),
    },
  );
  return response.data;
}

export async function clearAdminArticleSchedule(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<AdminArticleDetail>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/schedule`,
    {
      method: "PUT",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ scheduledAt: null }),
    },
  );
  return response.data;
}

export async function archiveAdminArticle(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<AdminArticleDetail>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/archive`,
    jsonBody(),
  );
  return response.data;
}

export async function createArticlePreviewToken(idOrSlug: string, ttlMinutes?: number) {
  const response = await adminRequestJson<DataResponse<AdminArticlePreviewTokenResult>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/preview-token`,
    jsonBody({
      ttlMinutes,
    }),
  );
  return response.data;
}

export async function createArticlePreviewLink(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<{ url: string }>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/preview-link`,
    jsonBody(),
  );
  return response.data.url;
}

export async function listArticleRevisions(idOrSlug: string, input?: {
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    page: input?.page ?? 1,
    pageSize: input?.pageSize ?? 20,
  });
  return adminRequestJson<ListResponse<AdminArticleRevisionItem>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/revisions?${query}`,
  );
}

export async function getArticleRevision(idOrSlug: string, revision: number) {
  const response = await adminRequestJson<DataResponse<AdminArticleRevisionDetail>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/revisions/${revision}`,
  );
  return response.data;
}

export async function rollbackArticle(idOrSlug: string, revision: number) {
  const response = await adminRequestJson<DataResponse<{ ok: true }>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/rollback`,
    jsonBody({ revision }),
  );
  return response.data;
}

export async function getArticleContentLint(idOrSlug: string) {
  const response = await adminRequestJson<DataResponse<AdminContentLintResult>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/content-lint`,
  );
  return response.data;
}

export async function rebuildArticleDerived(idOrSlug: string, force?: boolean) {
  const response = await adminRequestJson<DataResponse<AdminRebuildDerivedResult>>(
    `/api/admin/articles/${encodeURIComponent(idOrSlug)}/rebuild-derived`,
    jsonBody({ force }),
  );
  return response.data;
}

export async function listTransactions(input: {
  userId?: string;
  platform?: "APPLE" | "GOOGLE";
  status?: string;
  storeProductId?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    ...input,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  return adminRequestJson<ListResponse<AdminIapTransactionItem>>(
    `/api/admin/iap/transactions?${query}`,
  );
}

export async function listWebhookEvents(input: {
  provider?: string;
  status?: "RECEIVED" | "PROCESSING" | "PROCESSED" | "FAILED";
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    ...input,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  return adminRequestJson<ListResponse<AdminWebhookEventItem>>(
    `/api/admin/webhook-events?${query}`,
  );
}

export async function listAuditLogs(input: {
  action?: string;
  actorUserId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    ...input,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  return adminRequestJson<ListResponse<AuditLogItem>>(`/api/admin/audit-logs?${query}`);
}

export async function listCronRuns(input: {
  jobName?: CronJobName;
  status?: "RUNNING" | "SUCCESS" | "FAILED" | "SKIPPED";
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    ...input,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  return adminRequestJson<ListResponse<CronRunItem>>(`/api/admin/cron/runs?${query}`);
}

export async function runCronJob(jobName: CronJobName, force = false) {
  const response = await adminRequestJson<DataResponse<CronRunTriggerResponse>>(
    "/api/admin/cron/run",
    jsonBody({ jobName, force }),
  );
  return response.data;
}
