import { importPKCS8, SignJWT } from "jose";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { PushOutboundMessage, PushSendResult } from "@/lib/push/types";

interface ApnsContext {
  keyId: string;
  teamId: string;
  topic: string;
  privateKey: string;
  production: boolean;
}

let cachedContext: ApnsContext | null = null;
type ApnsSigningKey = Awaited<ReturnType<typeof importPKCS8>>;

let cachedSigningKey: ApnsSigningKey | null = null;
let cachedBearerToken: { token: string; issuedAtSec: number } | null = null;

const INVALID_APNS_REASONS = new Set([
  "BadDeviceToken",
  "Unregistered",
  "DeviceTokenNotForTopic",
]);

function readBooleanFlag(value: string | undefined, fallback: boolean) {
  if (!value) return fallback;
  return value.trim() === "1";
}

function decodePrivateKey(base64Value: string) {
  try {
    return Buffer.from(base64Value, "base64").toString("utf8");
  } catch {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "APNs auth key configuration is invalid.");
  }
}

function resolveApnsContext(): ApnsContext {
  if (cachedContext) {
    return cachedContext;
  }

  const keyId = process.env.APNS_KEY_ID?.trim();
  const teamId = process.env.APNS_TEAM_ID?.trim();
  const authKeyBase64 = process.env.APNS_AUTH_KEY_BASE64?.trim();
  const topic = process.env.APNS_TOPIC?.trim();

  if (!keyId || !teamId || !authKeyBase64 || !topic) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "APNs is not configured.");
  }

  cachedContext = {
    keyId,
    teamId,
    topic,
    privateKey: decodePrivateKey(authKeyBase64),
    production: readBooleanFlag(process.env.APNS_PRODUCTION, false),
  };

  return cachedContext;
}

async function resolveSigningKey(context: ApnsContext): Promise<ApnsSigningKey> {
  if (cachedSigningKey) {
    return cachedSigningKey;
  }

  cachedSigningKey = await importPKCS8(context.privateKey, "ES256");
  return cachedSigningKey;
}

async function resolveBearerToken(context: ApnsContext): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);

  if (cachedBearerToken && nowSec - cachedBearerToken.issuedAtSec < 50 * 60) {
    return cachedBearerToken.token;
  }

  const signingKey = await resolveSigningKey(context);
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: context.keyId, typ: "JWT" })
    .setIssuer(context.teamId)
    .setIssuedAt(nowSec)
    .sign(signingKey);

  cachedBearerToken = {
    token,
    issuedAtSec: nowSec,
  };

  return token;
}

function toApnsBody(message: PushOutboundMessage) {
  const payload: Record<string, unknown> = {
    aps: {
      alert: {
        title: message.title,
        body: message.body,
      },
      sound: "default",
    },
  };

  if (message.data) {
    for (const [key, value] of Object.entries(message.data)) {
      const normalizedKey = key.trim();
      if (!normalizedKey) continue;
      payload[normalizedKey] = value;
    }
  }

  return payload;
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

function extractReason(payload: Record<string, unknown> | null) {
  const reason = payload?.reason;
  if (typeof reason === "string" && reason.trim()) {
    return reason.trim();
  }
  return "APNS_SEND_FAILED";
}

export async function sendApnsPush(
  deviceToken: string,
  message: PushOutboundMessage,
): Promise<PushSendResult> {
  const context = resolveApnsContext();
  const authToken = await resolveBearerToken(context);

  const host = context.production ? "https://api.push.apple.com" : "https://api.sandbox.push.apple.com";
  const response = await fetch(
    `${host}/3/device/${encodeURIComponent(deviceToken)}`,
    {
      method: "POST",
      headers: {
        authorization: `bearer ${authToken}`,
        "apns-topic": context.topic,
        "apns-push-type": "alert",
        "content-type": "application/json",
      },
      body: JSON.stringify(toApnsBody(message)),
      cache: "no-store",
    },
  );

  if (response.ok) {
    return { ok: true };
  }

  const payload = await parseJsonSafely(response);
  const errorCode = extractReason(payload);

  return {
    ok: false,
    errorCode,
    invalidToken: INVALID_APNS_REASONS.has(errorCode),
  };
}
