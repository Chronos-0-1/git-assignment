const DEFAULT_PUBLIC_WEB_ORIGIN = "https://app.arte.example";
const DEFAULT_DEEPLINK_SCHEME = "arte";
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

function normalizeBaseUrl(value: string | undefined) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return DEFAULT_PUBLIC_WEB_ORIGIN;
  return trimmed.replace(/\/+$/, "");
}

function sanitizeSlug(slug: string) {
  const normalized = slug.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
  if (!SLUG_PATTERN.test(normalized)) {
    throw new Error("Invalid slug");
  }
  return normalized;
}

function resolvePublicWebOrigin() {
  return normalizeBaseUrl(import.meta.env.VITE_PUBLIC_WEB_ORIGIN ?? import.meta.env.VITE_PUBLIC_APP_BASE_URL);
}

function resolvePublicShareOrigin() {
  return normalizeBaseUrl(
    import.meta.env.VITE_PUBLIC_SHARE_ORIGIN ??
      import.meta.env.VITE_PUBLIC_WEB_ORIGIN ??
      import.meta.env.VITE_PUBLIC_APP_BASE_URL,
  );
}

function resolveDeepLinkScheme() {
  const configured = (import.meta.env.VITE_DEEPLINK_SCHEME as string | undefined)?.trim().toLowerCase();
  return configured || DEFAULT_DEEPLINK_SCHEME;
}

export function buildArticleUrl(slug: string) {
  return `${resolvePublicWebOrigin()}/articles/${sanitizeSlug(slug)}`;
}

export function buildMagazineUrl(slug: string) {
  return `${resolvePublicWebOrigin()}/magazines/${sanitizeSlug(slug)}`;
}

export function buildArticleShareUrl(slug: string) {
  return `${resolvePublicShareOrigin()}/share/articles/${sanitizeSlug(slug)}`;
}

export function buildMagazineShareUrl(slug: string) {
  return `${resolvePublicShareOrigin()}/share/magazines/${sanitizeSlug(slug)}`;
}

export function buildArticleDeepLink(slug: string) {
  return `${resolveDeepLinkScheme()}://article/${sanitizeSlug(slug)}`;
}

export function buildMagazineDeepLink(slug: string) {
  return `${resolveDeepLinkScheme()}://magazine/${sanitizeSlug(slug)}`;
}

interface ShareUrlInput {
  title?: string;
  text?: string;
  url: string;
}

export async function shareUrl(input: ShareUrlInput): Promise<"shared" | "copied" | "unsupported"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    await navigator.share({
      title: input.title,
      text: input.text,
      url: input.url,
    });
    return "shared";
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(input.url);
    return "copied";
  }

  return "unsupported";
}
