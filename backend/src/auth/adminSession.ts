import { randomBytes } from "node:crypto";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import {
  createAdminSessionRecord,
  revokeAdminSessionByTokenHash,
} from "@/repositories/adminSessions";
import { ADMIN_SESSION_TOKEN_PREFIX, hashToken } from "@/auth/token";

function resolveAdminSessionTtlMinutes() {
  const raw = process.env.AUTH_ADMIN_SESSION_TTL_MINUTES?.trim();
  if (!raw) return 60;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return 60;

  return Math.min(24 * 60, Math.max(5, Math.floor(parsed)));
}

function generateAdminSessionToken() {
  return `${ADMIN_SESSION_TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
}

export async function createAdminSession(role: "admin" | "editor") {
  const token = generateAdminSessionToken();
  const ttlMinutes = resolveAdminSessionTtlMinutes();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);

  await createAdminSessionRecord({
    tokenHash: hashToken(token),
    role,
    expiresAt,
  });

  return {
    token,
    expiresAt,
    expiresIn: ttlMinutes * 60,
  };
}

export async function revokeAdminSessionByToken(token: string) {
  const normalized = token.trim();
  if (!normalized) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid admin session token.");
  }

  return revokeAdminSessionByTokenHash(hashToken(normalized));
}
