const DEFAULT_PUBLIC_APP_BASE_URL = "https://app.arte.example";
const DEFAULT_STAGING_ORIGIN = "https://staging.app.arte.example";
const DEFAULT_DEEPLINK_SCHEME = "arte";
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

function normalizeOrigin(value?: string) {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.replace(/\/+$/, "");
}

function decodeSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function sanitizeSlug(raw: string) {
  const decoded = decodeSegment(raw).trim().toLowerCase();
  if (!SLUG_PATTERN.test(decoded)) {
    return null;
  }
  return decoded;
}

export interface DeepLinkRoute {
  pathname: string;
  search: string;
}

export function getSupportedWebOrigins() {
  const configuredAppBase = normalizeOrigin(import.meta.env.VITE_PUBLIC_APP_BASE_URL);
  const configuredWebOrigin = normalizeOrigin(import.meta.env.VITE_PUBLIC_WEB_ORIGIN);
  return new Set(
    [configuredAppBase, configuredWebOrigin, DEFAULT_PUBLIC_APP_BASE_URL, DEFAULT_STAGING_ORIGIN].filter(
      Boolean,
    ),
  );
}

export function getSupportedCustomSchemes() {
  const configuredScheme = (import.meta.env.VITE_DEEPLINK_SCHEME as string | undefined)?.trim().toLowerCase();
  const stagingScheme = `${DEFAULT_DEEPLINK_SCHEME}-staging`;
  return new Set([configuredScheme, DEFAULT_DEEPLINK_SCHEME, stagingScheme].filter(Boolean));
}

function getAllowedWebHosts() {
  return new Set(
    Array.from(getSupportedWebOrigins())
      .map((origin) => {
        try {
          return new URL(origin).host.toLowerCase();
        } catch {
          return "";
        }
      })
      .filter(Boolean),
  );
}

export function isSupportedExternalUrl(inputUrl: string) {
  let parsed: URL;
  try {
    parsed = new URL(inputUrl);
  } catch {
    return false;
  }

  const protocol = parsed.protocol.replace(":", "").toLowerCase();
  if (getSupportedCustomSchemes().has(protocol)) {
    return true;
  }

  if (protocol === "https") {
    return getAllowedWebHosts().has(parsed.host.toLowerCase());
  }

  return false;
}

export function resolveRouteFromExternalUrl(inputUrl: string): DeepLinkRoute | null {
  let parsed: URL;
  try {
    parsed = new URL(inputUrl);
  } catch {
    return null;
  }

  const protocol = parsed.protocol.replace(":", "").toLowerCase();
  const host = parsed.host.toLowerCase();
  const pathname = parsed.pathname || "/";
  const search = parsed.search || "";

  if (getSupportedCustomSchemes().has(protocol)) {
    if (host === "article") {
      const slug = sanitizeSlug(pathname.replace(/^\/+/, "").split("/")[0] ?? "");
      if (!slug) return null;
      return { pathname: `/articles/${slug}`, search: "" };
    }

    if (host === "magazine") {
      const slug = sanitizeSlug(pathname.replace(/^\/+/, "").split("/")[0] ?? "");
      if (!slug) return null;
      return { pathname: `/magazines/${slug}`, search: "" };
    }

    if (host === "preview") {
      const matched = pathname.match(/^\/articles\/([^/]+)$/i);
      if (!matched) return null;
      const slug = sanitizeSlug(matched[1]);
      if (!slug) return null;
      return {
        pathname: `/preview/articles/${slug}`,
        search,
      };
    }

    if (host === "auth" && /^\/magic$/i.test(pathname)) {
      return { pathname: "/auth/magic", search };
    }

    return null;
  }

  if (protocol === "https") {
    const allowedHosts = getAllowedWebHosts();

    if (!allowedHosts.has(host)) {
      return null;
    }

    const articleMatch = pathname.match(/^\/articles\/([^/]+)$/i);
    if (articleMatch) {
      const slug = sanitizeSlug(articleMatch[1]);
      if (!slug) return null;
      return { pathname: `/articles/${slug}`, search: "" };
    }

    const singularArticleMatch = pathname.match(/^\/article\/([^/]+)$/i);
    if (singularArticleMatch) {
      const slug = sanitizeSlug(singularArticleMatch[1]);
      if (!slug) return null;
      return { pathname: `/articles/${slug}`, search: "" };
    }

    const magazineMatch = pathname.match(/^\/magazines\/([^/]+)$/i);
    if (magazineMatch) {
      const slug = sanitizeSlug(magazineMatch[1]);
      if (!slug) return null;
      return { pathname: `/magazines/${slug}`, search: "" };
    }

    const previewMatch = pathname.match(/^\/preview\/articles\/([^/]+)$/i);
    if (previewMatch) {
      const slug = sanitizeSlug(previewMatch[1]);
      if (!slug) return null;
      return {
        pathname: `/preview/articles/${slug}`,
        search,
      };
    }

    if (/^\/auth\/magic$/i.test(pathname)) {
      return { pathname: "/auth/magic", search };
    }

    if (/^\/account\/delete\/confirm$/i.test(pathname)) {
      return { pathname: "/account/delete/confirm", search };
    }
  }

  return null;
}
