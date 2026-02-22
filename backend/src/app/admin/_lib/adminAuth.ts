const ADMIN_SESSION_KEY = "admin_api_key";

function hasSessionStorage() {
  return typeof window !== "undefined" && typeof window.sessionStorage !== "undefined";
}

const KEY_ASSIGNMENT_RE =
  /^(?:export\s+)?(?:ADMIN_API_KEY|EDITOR_API_KEY)\s*=\s*["'`]?([A-Za-z0-9._~+/=-]{24,})["'`]?$/i;
const BEARER_LINE_RE = /^Bearer\s+([A-Za-z0-9._~+/=-]{24,})$/i;
const TOKEN_ONLY_RE = /^[A-Za-z0-9._~+/=-]{24,}$/;

/**
 * Normalize pasted admin/editor key text so it is safe for HTTP headers.
 * Handles common paste patterns like:
 * - ADMIN_API_KEY="..."
 * - quoted tokens
 * - hidden unicode/control characters
 */
export function normalizeAdminTokenInput(value: string) {
  const sanitized = value
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, "")
    .trim();
  if (!sanitized) return "";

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
  normalized = normalized.replace(/^["'`]+|["'`]+$/g, "");
  normalized = normalized.replace(/\s+/g, "");
  if (!TOKEN_ONLY_RE.test(normalized)) {
    return "";
  }

  return normalized;
}

export function getAdminToken(): string | null {
  if (!hasSessionStorage()) return null;
  const token = window.sessionStorage.getItem(ADMIN_SESSION_KEY);
  if (!token) return null;
  const normalized = normalizeAdminTokenInput(token);
  if (!normalized) return null;
  if (normalized !== token) {
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, normalized);
  }
  return normalized;
}

export function setAdminToken(token: string) {
  if (!hasSessionStorage()) return;
  const normalized = normalizeAdminTokenInput(token);
  if (!normalized) {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    return;
  }
  window.sessionStorage.setItem(ADMIN_SESSION_KEY, normalized);
}

export function clearAdminToken() {
  if (!hasSessionStorage()) return;
  window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
}
