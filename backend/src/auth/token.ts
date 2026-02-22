import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_TOKEN_PREFIX = "sess_";
export const REFRESH_TOKEN_PREFIX = "rfs_";
export const MAGIC_LINK_TOKEN_PREFIX = "ml_";
export const DELETION_CONFIRM_TOKEN_PREFIX = "del_";
export const ADMIN_SESSION_TOKEN_PREFIX = "adm_";

type BearerFailureReason = "missing_header" | "invalid_scheme";

export function readBearerToken(
  request: Request,
): { token: string } | { failureReason: BearerFailureReason } {
  const authorization = request.headers.get("authorization");
  if (!authorization) {
    return { failureReason: "missing_header" };
  }

  const [scheme, token, ...rest] = authorization.trim().split(/\s+/);
  if (scheme?.toLowerCase() !== "bearer" || !token || rest.length > 0) {
    return { failureReason: "invalid_scheme" };
  }

  return { token };
}

function getTokenPepper() {
  return process.env.AUTH_TOKEN_PEPPER?.trim() ?? "";
}

export function hashToken(token: string): string {
  return createHash("sha256")
    .update(`${token}:${getTokenPepper()}`)
    .digest("hex");
}

export function randomToken(
  prefix:
    | typeof SESSION_TOKEN_PREFIX
    | typeof REFRESH_TOKEN_PREFIX
    | typeof MAGIC_LINK_TOKEN_PREFIX
    | typeof DELETION_CONFIRM_TOKEN_PREFIX,
) {
  return `${prefix}${randomBytes(32).toString("base64url")}`;
}

export function isSessionToken(token: string) {
  return token.startsWith(SESSION_TOKEN_PREFIX);
}

export function isRefreshToken(token: string) {
  return token.startsWith(REFRESH_TOKEN_PREFIX);
}

export function isMagicLinkToken(token: string) {
  return token.startsWith(MAGIC_LINK_TOKEN_PREFIX);
}

export function isDeletionConfirmToken(token: string) {
  return token.startsWith(DELETION_CONFIRM_TOKEN_PREFIX);
}

export function isAdminSessionToken(token: string) {
  return token.startsWith(ADMIN_SESSION_TOKEN_PREFIX);
}

export function tokensEqualSafe(expected: string | undefined, provided: string) {
  if (!expected) return false;
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);

  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, providedBuffer);
}
