import {
  clearAuthTokens,
  getRefreshToken,
  getToken,
  setAuthTokens,
} from "./auth/tokenStorage";
import { getOrCreateClientId } from "./clientId";
import * as Sentry from "@sentry/react";

export interface ApiServerError {
  code?: string;
  message?: string;
}

interface ApiErrorPayload {
  error?: ApiServerError;
}

interface ApiSuccessPayload {
  data?: {
    token?: string;
    refreshToken?: string;
  };
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;

  constructor(params: {
    status: number;
    message: string;
    code?: string;
    requestId?: string;
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId;
  }
}

export interface ApiDiagnosticEntry {
  at: string;
  status: number;
  requestId?: string;
  errorCode?: string;
}

const API_DIAGNOSTICS_STORAGE_KEY = "arte_api_diagnostics";
const API_DIAGNOSTICS_MAX_ENTRIES = 10;

function isApiDiagnosticEntry(value: unknown): value is ApiDiagnosticEntry {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ApiDiagnosticEntry>;
  return (
    typeof candidate.at === "string" &&
    typeof candidate.status === "number" &&
    (candidate.requestId === undefined || typeof candidate.requestId === "string") &&
    (candidate.errorCode === undefined || typeof candidate.errorCode === "string")
  );
}

function readDiagnosticsFromStorage(): ApiDiagnosticEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(API_DIAGNOSTICS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isApiDiagnosticEntry).slice(0, API_DIAGNOSTICS_MAX_ENTRIES);
  } catch {
    return [];
  }
}

function writeDiagnosticsToStorage(entries: ApiDiagnosticEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(API_DIAGNOSTICS_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota and private mode failures.
  }
}

function pushDiagnosticEntry(entry: ApiDiagnosticEntry) {
  const existing = readDiagnosticsFromStorage();
  const next = [entry, ...existing]
    .slice(0, API_DIAGNOSTICS_MAX_ENTRIES)
    .map((item) => ({
      at: item.at,
      status: item.status,
      requestId: item.requestId,
      errorCode: item.errorCode,
    }));
  writeDiagnosticsToStorage(next);
}

function rememberDiagnosticEvent(input: {
  status: number;
  requestId?: string;
  errorCode?: string;
}) {
  const requestId = input.requestId?.trim() || undefined;
  const errorCode = input.errorCode?.trim() || undefined;
  pushDiagnosticEntry({
    at: new Date().toISOString(),
    status: input.status,
    requestId,
    errorCode,
  });
}

function sanitizeApiPathForBreadcrumb(path: string) {
  try {
    return resolvePathname(path);
  } catch {
    const [withoutQuery] = path.split("?");
    return withoutQuery || path;
  }
}

function addApiErrorBreadcrumb(input: {
  path: string;
  status: number;
  code?: string;
  requestId?: string;
}) {
  const safePath = sanitizeApiPathForBreadcrumb(input.path);
  const safeCode = input.code?.trim() || "UNKNOWN";
  const safeRequestId = input.requestId?.trim();

  Sentry.addBreadcrumb({
    category: "api",
    level: "error",
    message: `API_ERROR ${safePath} -> ${safeCode}`,
    data: {
      path: safePath,
      status: input.status,
      code: safeCode,
      requestId: safeRequestId,
    },
  });
}

export function getRecentApiDiagnostics(limit = API_DIAGNOSTICS_MAX_ENTRIES) {
  const safeLimit = Number.isFinite(limit)
    ? Math.max(1, Math.min(API_DIAGNOSTICS_MAX_ENTRIES, Math.floor(limit)))
    : API_DIAGNOSTICS_MAX_ENTRIES;
  return readDiagnosticsFromStorage().slice(0, safeLimit);
}

export function getLatestApiDiagnostic() {
  const [latest] = readDiagnosticsFromStorage();
  return latest ?? null;
}

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

function resolveApiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured) {
    return trimTrailingSlash(configured);
  }

  if (import.meta.env.DEV) {
    // In dev, use same-origin `/api` and rely on Vite proxy.
    return "";
  }

  throw new Error(
    "VITE_API_BASE_URL is required for production builds.",
  );
}

export const API_BASE_URL = resolveApiBaseUrl();
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

function resolveRequestTimeoutMs() {
  const raw = import.meta.env.VITE_API_TIMEOUT_MS?.trim();
  if (!raw) return DEFAULT_REQUEST_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_REQUEST_TIMEOUT_MS;
  return Math.floor(parsed);
}

const REQUEST_TIMEOUT_MS = resolveRequestTimeoutMs();

let currentRequestId: string | undefined;
let unauthorizedHandler: (() => void) | undefined;
let refreshInFlight: Promise<string | null> | null = null;

export function setApiUnauthorizedHandler(handler?: () => void) {
  unauthorizedHandler = handler;
}

function saveRequestId(requestId: string) {
  currentRequestId = requestId;

  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.setItem("arte_request_id", requestId);
  } catch {
    // Ignore storage failures and keep in-memory request id.
  }
}

function readRequestIdFromStorage() {
  if (typeof window === "undefined") {
    return undefined;
  }

  try {
    const value = window.sessionStorage.getItem("arte_request_id")?.trim();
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

function resolveRequestId(explicit?: string) {
  const existing = explicit ?? currentRequestId ?? readRequestIdFromStorage();
  if (existing) {
    return existing;
  }
  const generated = generateRequestId();
  saveRequestId(generated);
  return generated;
}

function normalizePath(path: string) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  if (!API_BASE_URL) {
    if (path.startsWith("/")) return path;
    return `/${path}`;
  }

  if (path.startsWith("/")) {
    return new URL(path, `${API_BASE_URL}/`).toString();
  }

  return new URL(`/${path}`, `${API_BASE_URL}/`).toString();
}

function resolvePathname(path: string) {
  const normalized = normalizePath(path);
  if (/^https?:\/\//i.test(normalized)) {
    return new URL(normalized).pathname;
  }
  if (normalized.startsWith("/")) {
    return normalized;
  }
  return `/${normalized}`;
}

function isRefreshCandidatePath(pathname: string) {
  if (pathname === "/api/auth/refresh") return false;
  if (pathname === "/api/auth/login") return false;
  if (pathname === "/api/auth/signup") return false;
  if (pathname === "/api/auth/request-magic-link") return false;
  if (pathname === "/api/auth/verify-magic-link") return false;
  return true;
}

async function triggerUnauthorized() {
  await clearAuthTokens();
  unauthorizedHandler?.();
}

async function executeRefresh(requestId?: string): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  const headers = new Headers();
  headers.set("accept", "application/json");
  headers.set("content-type", "application/json");

  const outboundRequestId = resolveRequestId(requestId);
  if (outboundRequestId) {
    headers.set("x-request-id", outboundRequestId);
  }
  headers.set("x-client-id", getOrCreateClientId());

  let response: Response;
  try {
    response = await fetch(normalizePath("/api/auth/refresh"), {
      method: "POST",
      headers,
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    return null;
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
    if (response.status === 401) {
      await triggerUnauthorized();
    }
    return null;
  }

  const successPayload = payload as ApiSuccessPayload | null;
  const nextAccessToken = successPayload?.data?.token?.trim();
  if (!nextAccessToken) {
    await triggerUnauthorized();
    return null;
  }

  await setAuthTokens({
    accessToken: nextAccessToken,
    refreshToken: successPayload?.data?.refreshToken?.trim() || refreshToken,
  });

  return nextAccessToken;
}

async function refreshAccessTokenSingleFlight(requestId?: string): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = executeRefresh(requestId).finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

export interface ApiClientRequestOptions
  extends Omit<RequestInit, "headers"> {
  headers?: HeadersInit;
  requestId?: string;
  _retry?: boolean;
  _skipRefresh?: boolean;
}

export async function requestJson<T>(
  path: string,
  options: ApiClientRequestOptions = {},
): Promise<T> {
  const { requestId, _retry = false, _skipRefresh = false, ...fetchOptions } = options;
  const explicitHeaders = new Headers(fetchOptions.headers);
  const explicitAuthHeader = explicitHeaders.has("authorization");
  const headers = new Headers(explicitHeaders);

  if (!headers.has("accept")) {
    headers.set("accept", "application/json");
  }

  const outboundRequestId = resolveRequestId(requestId);
  if (outboundRequestId && !headers.has("x-request-id")) {
    headers.set("x-request-id", outboundRequestId);
  }

  if (!headers.has("x-client-id")) {
    headers.set("x-client-id", getOrCreateClientId());
  }

  if (!headers.has("authorization")) {
    const token = await getToken();
    if (token) {
      headers.set("authorization", `Bearer ${token}`);
    }
  }

  const timeoutController = !fetchOptions.signal ? new AbortController() : null;
  const timeoutId =
    timeoutController === null
      ? null
      : globalThis.setTimeout(() => {
          timeoutController.abort();
        }, REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(normalizePath(path), {
      ...fetchOptions,
      headers,
      cache: fetchOptions.cache ?? "no-store",
      signal: fetchOptions.signal ?? timeoutController?.signal,
    });
  } catch (error) {
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }

    const isAbortError =
      error instanceof DOMException
        ? error.name === "AbortError"
        : typeof error === "object" &&
          error !== null &&
          "name" in error &&
          String((error as { name?: unknown }).name) === "AbortError";

    if (isAbortError) {
      throw new ApiClientError({
        status: 0,
        code: "TIMEOUT",
        message: "서버 응답이 지연되고 있습니다. 잠시 후 다시 시도해주세요.",
        requestId: outboundRequestId,
      });
    }

    throw new ApiClientError({
      status: 0,
      code: "NETWORK_ERROR",
      message: "서버에 연결할 수 없습니다. 백엔드 실행 상태를 확인해주세요.",
      requestId: outboundRequestId,
    });
  }

  if (timeoutId !== null) {
    globalThis.clearTimeout(timeoutId);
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
    const pathname = resolvePathname(path);
    const canRefresh =
      response.status === 401 &&
      !_retry &&
      !_skipRefresh &&
      !explicitAuthHeader &&
      isRefreshCandidatePath(pathname);

    if (canRefresh) {
      const nextAccessToken = await refreshAccessTokenSingleFlight(
        inboundRequestId ?? outboundRequestId,
      );

      if (nextAccessToken) {
        const retryHeaders = new Headers(fetchOptions.headers);
        retryHeaders.set("authorization", `Bearer ${nextAccessToken}`);
        return requestJson<T>(path, {
          ...fetchOptions,
          headers: retryHeaders,
          requestId: inboundRequestId ?? outboundRequestId,
          _retry: true,
          _skipRefresh: true,
        });
      }
    }

    if (response.status === 401) {
      await triggerUnauthorized();
    }

    const errorPayload = payload as ApiErrorPayload | null;
    const backendError = errorPayload?.error;
    rememberDiagnosticEvent({
      status: response.status,
      requestId: inboundRequestId ?? outboundRequestId,
      errorCode: backendError?.code,
    });
    addApiErrorBreadcrumb({
      path,
      status: response.status,
      code: backendError?.code,
      requestId: inboundRequestId ?? outboundRequestId,
    });

    throw new ApiClientError({
      status: response.status,
      code: backendError?.code,
      message:
        backendError?.message ??
        `Request failed with status ${response.status}`,
      requestId: inboundRequestId,
    });
  }

  rememberDiagnosticEvent({
    status: response.status,
    requestId: inboundRequestId ?? outboundRequestId,
  });

  return payload as T;
}
