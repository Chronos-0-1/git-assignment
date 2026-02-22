import { getAdminToken } from "./adminAuth";

export interface AdminPageInfo {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface AdminDataResponse<T> {
  data: T;
}

export interface AdminListResponse<T> {
  items: T[];
  pageInfo: AdminPageInfo;
}

interface AdminErrorShape {
  error: {
    code: string;
    message: string;
  };
}

export class AdminApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }
}

export function isAdminApiError(error: unknown): error is AdminApiError {
  return error instanceof AdminApiError;
}

export function formatAdminError(error: unknown) {
  if (isAdminApiError(error)) {
    return `${error.code}: ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Request failed.";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractError(payload: unknown): AdminErrorShape["error"] | null {
  if (!isObject(payload)) return null;
  const errorValue = payload.error;
  if (!isObject(errorValue)) return null;

  const code = typeof errorValue.code === "string" ? errorValue.code : null;
  const message = typeof errorValue.message === "string" ? errorValue.message : null;
  if (!code || !message) return null;

  return { code, message };
}

interface AdminFetchOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  rawBody?: BodyInit | null;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export async function adminFetch<T>(path: string, options: AdminFetchOptions = {}) {
  const token = getAdminToken();
  if (!token) {
    throw new AdminApiError(401, "UNAUTHORIZED", "Admin API key is required.");
  }

  const headers = new Headers(options.headers);
  try {
    headers.set("authorization", `Bearer ${token}`);
  } catch {
    throw new AdminApiError(
      400,
      "INVALID_ADMIN_KEY_FORMAT",
      "API key format is invalid. Remove hidden/special characters and try again.",
    );
  }
  headers.set("accept", "application/json");

  let body: BodyInit | null | undefined = options.rawBody ?? undefined;
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(options.body);
  }

  const response = await fetch(path, {
    method: options.method ?? "GET",
    headers,
    body,
    cache: "no-store",
    signal: options.signal,
  });

  let payload: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  const error = extractError(payload);
  if (error) {
    throw new AdminApiError(response.status, error.code, error.message);
  }

  if (!response.ok) {
    throw new AdminApiError(
      response.status,
      "REQUEST_FAILED",
      `Request failed with status ${response.status}.`,
    );
  }

  return payload as T;
}
