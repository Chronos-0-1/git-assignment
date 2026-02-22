const ADMIN_TOKEN_KEY = "arte.adminSessionToken";

const KEY_ASSIGNMENT_RE =
  /^(?:export\s+)?(?:ADMIN_API_KEY|EDITOR_API_KEY)\s*=\s*["'`]?([A-Za-z0-9._~+/=-]{24,})["'`]?$/i;
const BEARER_LINE_RE = /^Bearer\s+([A-Za-z0-9._~+/=-]{24,})$/i;
const TOKEN_ONLY_RE = /^[A-Za-z0-9._~+/=-]{24,}$/;

/**
 * Normalize pasted admin key text so it is safe in HTTP headers.
 * Handles:
 * - raw key
 * - ADMIN_API_KEY="..."
 * - Bearer <token>
 * - copied shell output containing the key
 */
export function normalizeAdminTokenInput(value: string) {
  const sanitized = String(value ?? "")
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, "")
    .trim();

  if (!sanitized) {
    return "";
  }

  const lines = sanitized
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let normalized = "";
  for (const line of lines) {
    const assignmentMatch = line.match(KEY_ASSIGNMENT_RE);
    if (assignmentMatch?.[1]) {
      normalized = assignmentMatch[1];
      break;
    }
  }

  if (!normalized) {
    for (const line of lines) {
      const bearerMatch = line.match(BEARER_LINE_RE);
      if (bearerMatch?.[1]) {
        normalized = bearerMatch[1];
        break;
      }
    }
  }

  if (!normalized) {
    if (lines.length !== 1) {
      return "";
    }
    normalized = lines[0] ?? "";
  }

  normalized = normalized.replace(/^Bearer\s+/i, "").trim();
  normalized = normalized.replace(/^["'`]+|["'`]+$/g, "").trim();
  normalized = normalized.replace(/\s+/g, "");

  if (!TOKEN_ONLY_RE.test(normalized)) {
    return "";
  }

  return normalized;
}

export function setAdminToken(token: string) {
  if (typeof window === "undefined") {
    return;
  }

  const normalized = normalizeAdminTokenInput(token);
  if (!normalized) {
    clearAdminToken();
    return;
  }

  window.sessionStorage.setItem(ADMIN_TOKEN_KEY, normalized);
}

export function getAdminToken() {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
  if (!raw) {
    return null;
  }

  const normalized = normalizeAdminTokenInput(raw);
  if (!normalized) {
    window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    return null;
  }

  if (normalized !== raw) {
    window.sessionStorage.setItem(ADMIN_TOKEN_KEY, normalized);
  }
  return normalized;
}

export function clearAdminToken() {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}
