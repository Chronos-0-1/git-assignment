import { createRemoteJWKSet, jwtVerify } from "jose";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { VerifiedOAuthIdentity } from "@/auth/oauth/types";

const APPLE_JWKS = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));
const APPLE_ISSUER = "https://appleid.apple.com";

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

function parseAppleAudiences() {
  const raw = process.env.APPLE_AUDIENCES?.trim();
  if (!raw) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Apple OAuth is not configured.",
    );
  }

  const audiences = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  if (audiences.length === 0) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Apple OAuth is not configured.",
    );
  }

  return audiences;
}

export async function verifyAppleIdToken(idToken: string): Promise<VerifiedOAuthIdentity> {
  const normalizedToken = idToken.trim();
  if (!normalizedToken) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid identity token.");
  }

  try {
    const audiences = parseAppleAudiences();
    const { payload } = await jwtVerify(normalizedToken, APPLE_JWKS, {
      issuer: APPLE_ISSUER,
      audience: audiences.length === 1 ? audiences[0] : audiences,
    });

    const providerUserId = typeof payload.sub === "string" ? payload.sub.trim() : "";
    if (!providerUserId) {
      throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid Apple identity token.");
    }

    return {
      provider: "apple",
      providerUserId,
      email: normalizeEmail(payload.email),
      emailVerified: parseBooleanClaim(payload.email_verified),
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid Apple identity token.");
  }
}
