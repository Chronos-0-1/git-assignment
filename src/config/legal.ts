function normalizeOptional(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

export const SUPPORT_EMAIL =
  normalizeOptional(import.meta.env.VITE_SUPPORT_EMAIL) ?? "support@example.com";

export const SUPPORT_RESPONSE_SLA =
  normalizeOptional(import.meta.env.VITE_SUPPORT_SLA) ?? "영업일 기준 1~2일";

export const PRIVACY_EXTERNAL_URL = normalizeOptional(
  import.meta.env.VITE_PRIVACY_EXTERNAL_URL,
);

export const TERMS_EXTERNAL_URL = normalizeOptional(
  import.meta.env.VITE_TERMS_EXTERNAL_URL,
);

export const SUPPORT_EXTERNAL_URL = normalizeOptional(
  import.meta.env.VITE_SUPPORT_EXTERNAL_URL,
) ?? normalizeOptional(import.meta.env.VITE_SUPPORT_URL);
