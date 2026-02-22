const APP_USER_PREFIX = "u_";

export function toRevenueCatAppUserId(userId?: string | null) {
  const normalized = userId?.trim() ?? "";
  if (!normalized) {
    return null;
  }
  if (normalized.startsWith(APP_USER_PREFIX)) {
    return normalized;
  }
  return `${APP_USER_PREFIX}${normalized}`;
}
