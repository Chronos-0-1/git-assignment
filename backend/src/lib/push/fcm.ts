import { google } from "googleapis";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { PushOutboundMessage, PushSendResult } from "@/lib/push/types";

interface FcmServiceAccount {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

interface FcmContext {
  projectId: string;
  auth: InstanceType<typeof google.auth.JWT>;
}

interface FcmAccessToken {
  token: string;
  expiresAt: number;
}

let cachedContext: FcmContext | null = null;
let cachedAccessToken: FcmAccessToken | null = null;

const FCM_SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const INVALID_FCM_ERROR_CODES = new Set([
  "UNREGISTERED",
  "INVALID_ARGUMENT",
  "NOT_FOUND",
]);

function parseServiceAccount(base64Value: string): FcmServiceAccount {
  try {
    const decoded = Buffer.from(base64Value, "base64").toString("utf8");
    const parsed = JSON.parse(decoded) as FcmServiceAccount;
    return parsed;
  } catch {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "FCM service account configuration is invalid.",
    );
  }
}

function resolveFcmContext(): FcmContext {
  if (cachedContext) {
    return cachedContext;
  }

  const serviceAccountBase64 = process.env.FCM_SERVICE_ACCOUNT_BASE64?.trim();
  if (!serviceAccountBase64) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "FCM is not configured.");
  }

  const serviceAccount = parseServiceAccount(serviceAccountBase64);
  if (
    !serviceAccount.project_id ||
    !serviceAccount.client_email ||
    !serviceAccount.private_key
  ) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "FCM service account JSON is missing required fields.",
    );
  }

  const auth = new google.auth.JWT({
    email: serviceAccount.client_email,
    key: serviceAccount.private_key,
    scopes: [FCM_SCOPE],
  });

  cachedContext = {
    projectId: serviceAccount.project_id,
    auth,
  };

  return cachedContext;
}

async function resolveAccessToken(context: FcmContext): Promise<string> {
  const now = Date.now();
  if (cachedAccessToken && cachedAccessToken.expiresAt - now > 60_000) {
    return cachedAccessToken.token;
  }

  const authResult = await context.auth.authorize();
  const token = authResult.access_token?.trim();
  if (!token) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "FCM access token request failed.");
  }

  const expiresAt =
    typeof authResult.expiry_date === "number" && Number.isFinite(authResult.expiry_date)
      ? authResult.expiry_date
      : now + 55 * 60 * 1000;

  cachedAccessToken = {
    token,
    expiresAt,
  };

  return token;
}

function toStringMap(data: Record<string, string> | undefined) {
  if (!data) return undefined;
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    const normalizedKey = key.trim();
    if (!normalizedKey) continue;
    next[normalizedKey] = value;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

async function parseJsonSafely(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const payload = (await response.json()) as unknown;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return null;
    }
    return payload as Record<string, unknown>;
  } catch {
    return null;
  }
}

function extractFcmErrorCode(payload: Record<string, unknown> | null): string {
  const error = payload?.error;
  if (!error || typeof error !== "object" || Array.isArray(error)) {
    return "FCM_SEND_FAILED";
  }

  const details = (error as Record<string, unknown>).details;
  if (Array.isArray(details)) {
    for (const detail of details) {
      if (!detail || typeof detail !== "object" || Array.isArray(detail)) {
        continue;
      }
      const code = (detail as Record<string, unknown>).errorCode;
      if (typeof code === "string" && code.trim()) {
        return code.trim().toUpperCase();
      }
    }
  }

  const status = (error as Record<string, unknown>).status;
  if (typeof status === "string" && status.trim()) {
    return status.trim().toUpperCase();
  }

  return "FCM_SEND_FAILED";
}

export async function sendFcmPush(
  token: string,
  message: PushOutboundMessage,
): Promise<PushSendResult> {
  const context = resolveFcmContext();
  const accessToken = await resolveAccessToken(context);
  const data = toStringMap(message.data);

  const response = await fetch(
    `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
      context.projectId,
    )}/messages:send`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token,
          notification: {
            title: message.title,
            body: message.body,
          },
          data,
        },
      }),
      cache: "no-store",
    },
  );

  if (response.ok) {
    return { ok: true };
  }

  const payload = await parseJsonSafely(response);
  const errorCode = extractFcmErrorCode(payload);

  return {
    ok: false,
    errorCode,
    invalidToken: INVALID_FCM_ERROR_CODES.has(errorCode),
  };
}
