const DEFAULT_APP_USER_ID_PREFIX = "u_";

function normalizePrefix(value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) return DEFAULT_APP_USER_ID_PREFIX;
  return trimmed;
}

export function getRevenueCatAppUserIdPrefix() {
  return normalizePrefix(process.env.REVENUECAT_APP_USER_ID_PREFIX);
}

export function toRevenueCatAppUserId(userId: string) {
  const normalizedUserId = userId.trim();
  const prefix = getRevenueCatAppUserIdPrefix();

  if (!normalizedUserId) return prefix;
  if (normalizedUserId.startsWith(prefix)) return normalizedUserId;

  return `${prefix}${normalizedUserId}`;
}

export function parseUserIdFromRevenueCatAppUserId(appUserId: string) {
  const normalizedAppUserId = appUserId.trim();
  const prefix = getRevenueCatAppUserIdPrefix();
  if (!normalizedAppUserId.startsWith(prefix)) {
    return null;
  }

  const userId = normalizedAppUserId.slice(prefix.length).trim();
  return userId || null;
}
