import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

function readExpectedCronSecret() {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "CRON_SECRET is not configured.");
  }
  return secret;
}

function readProvidedCronSecret(request: Request) {
  const fromHeader = request.headers.get("x-cron-secret")?.trim();
  if (fromHeader) return fromHeader;

  const auth = request.headers.get("authorization")?.trim();
  if (!auth) return null;

  const [scheme, token, ...rest] = auth.split(/\s+/);
  if (scheme?.toLowerCase() !== "bearer" || !token || rest.length > 0) {
    return null;
  }

  return token;
}

export function verifyCronSecret(request: Request) {
  const expected = readExpectedCronSecret();
  const provided = readProvidedCronSecret(request);
  return Boolean(provided && provided === expected);
}

export function requireCronSecretOrThrow(request: Request) {
  if (!verifyCronSecret(request)) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Unauthorized cron request.");
  }
}
