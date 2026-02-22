import { createRemoteJWKSet, jwtVerify } from "jose";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { VerifiedOAuthIdentity } from "@/auth/oauth/types";

const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"] as const;

function normalizeEmail(email: unknown) {
  if (typeof email !== "string") {
    return null;
  }

  const normalized = email.trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

function parseBooleanClaim(value: unknown) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }

  return false;
}

function parseGoogleClientIds() {
  const raw = process.env.GOOGLE_CLIENT_IDS?.trim();
  if (!raw) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Google OAuth is not configured.",
    );
  }

  const clientIds = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  if (clientIds.length === 0) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Google OAuth is not configured.",
    );
  }

  return clientIds;
}

export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedOAuthIdentity> {
  const normalizedToken = idToken.trim();
  if (!normalizedToken) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid identity token.");
  }

  const audiences = parseGoogleClientIds();

  let lastError: unknown;
  for (const issuer of GOOGLE_ISSUERS) {
    try {
      const { payload } = await jwtVerify(normalizedToken, GOOGLE_JWKS, {
        issuer,
        audience: audiences.length === 1 ? audiences[0] : audiences,
      });

      const providerUserId = typeof payload.sub === "string" ? payload.sub.trim() : "";
      if (!providerUserId) {
        throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid Google identity token.");
      }

      return {
        provider: "google",
        providerUserId,
        email: normalizeEmail(payload.email),
        emailVerified: parseBooleanClaim(payload.email_verified),
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      lastError = error;
    }
  }

  if (lastError instanceof ApiError) {
    throw lastError;
  }

  throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid Google identity token.");
}
