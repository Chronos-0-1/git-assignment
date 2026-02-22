import { google } from "googleapis";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

interface GoogleRtdnAuthResult {
  skipped: boolean;
  email?: string;
}

let cachedOauthClient: InstanceType<typeof google.auth.OAuth2> | null = null;

function getOauthClient() {
  if (cachedOauthClient) {
    return cachedOauthClient;
  }

  cachedOauthClient = new google.auth.OAuth2();
  return cachedOauthClient;
}

function readBearerToken(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization) {
    return null;
  }

  const [scheme, token, ...rest] = authorization.trim().split(/\s+/);
  if (scheme?.toLowerCase() !== "bearer" || !token || rest.length > 0) {
    return null;
  }

  return token;
}

function isProductionRuntime() {
  return process.env.NODE_ENV === "production" || process.env.APP_ENV === "production";
}

function isAuthRequired() {
  if (isProductionRuntime()) {
    return true;
  }
  return process.env.GOOGLE_RTDN_REQUIRE_AUTH !== "0";
}

function getRequiredAudience() {
  const audience = process.env.GOOGLE_RTDN_OIDC_AUDIENCE?.trim();
  if (!audience) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "GOOGLE_RTDN_OIDC_AUDIENCE is not configured.",
    );
  }
  return audience;
}

function getExpectedEmail() {
  const email = process.env.GOOGLE_RTDN_OIDC_EMAIL?.trim();
  return email ? email.toLowerCase() : null;
}

export async function verifyGoogleRtdnOidcAuth(
  request: Request,
): Promise<GoogleRtdnAuthResult> {
  if (!isAuthRequired()) {
    return { skipped: true };
  }

  const token = readBearerToken(request);
  if (!token) {
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Unauthorized Pub/Sub push request.",
    );
  }

  const audience = getRequiredAudience();
  const client = getOauthClient();

  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken: token,
      audience,
    });
  } catch {
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Invalid Pub/Sub OIDC token.",
    );
  }

  const payload = ticket.getPayload();
  if (!payload) {
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Invalid Pub/Sub token payload.",
    );
  }

  const expectedEmail = getExpectedEmail();
  const actualEmail = payload.email?.toLowerCase();

  if (expectedEmail && actualEmail !== expectedEmail) {
    throw new ApiError(
      API_ERROR_CODE.FORBIDDEN,
      "Forbidden Pub/Sub caller.",
    );
  }

  if (payload.email && payload.email_verified === false) {
    throw new ApiError(
      API_ERROR_CODE.FORBIDDEN,
      "Forbidden Pub/Sub caller.",
    );
  }

  return {
    skipped: false,
    email: payload.email ?? undefined,
  };
}
