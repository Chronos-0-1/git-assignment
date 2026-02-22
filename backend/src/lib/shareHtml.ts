import { escapeHtml } from "@/lib/public-pages";

const DEFAULT_DESCRIPTION = "ARTE - Digital Art Magazine";
const DEFAULT_WEB_ORIGIN = "http://localhost:3201";
const DEFAULT_DEEPLINK_SCHEME = "arte";
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

export type ShareOgType = "article" | "website";

interface ShareOrigins {
  webOrigin: string;
  shareOrigin: string;
  defaultOgImageUrl: string;
}

interface BuildOgHtmlInput {
  title: string;
  description: string;
  imageUrl: string;
  pageUrl: string;
  canonicalUrl: string;
  appOpenUrl: string;
  webOpenUrl: string;
  type: ShareOgType;
}

function trimValue(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function normalizeOrigin(origin: string | null, fallback: string) {
  const candidate = origin ?? fallback;
  try {
    const parsed = new URL(candidate);
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

export function resolveShareOrigins(): ShareOrigins {
  const webOrigin = normalizeOrigin(
    trimValue(process.env.PUBLIC_WEB_ORIGIN) ??
      trimValue(process.env.PUBLIC_WEB_BASE_URL) ??
      trimValue(process.env.APP_BASE_URL),
    DEFAULT_WEB_ORIGIN,
  );

  const shareOrigin = normalizeOrigin(trimValue(process.env.PUBLIC_SHARE_ORIGIN), webOrigin);
  const defaultOgImageUrl = resolveAbsoluteUrl(
    trimValue(process.env.PUBLIC_DEFAULT_OG_IMAGE_URL),
    shareOrigin,
    "/og-default.jpg",
  );

  return {
    webOrigin,
    shareOrigin,
    defaultOgImageUrl,
  };
}

export function sanitizeSlug(input: string) {
  const normalized = input.trim().toLowerCase();
  if (!SLUG_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}

export function buildDeepLink(path: "article" | "magazine", slug: string) {
  const normalizedSlug = sanitizeSlug(slug) ?? "home";
  return `${DEFAULT_DEEPLINK_SCHEME}://${path}/${normalizedSlug}`;
}

export function resolveAbsoluteUrl(
  value: string | null | undefined,
  origin: string,
  fallbackPath = "/",
) {
  const fallback = new URL(fallbackPath, origin).toString();
  const raw = trimValue(value);
  if (!raw) {
    return fallback;
  }

  try {
    return new URL(raw).toString();
  } catch {
    try {
      const path = raw.startsWith("/") ? raw : `/${raw}`;
      return new URL(path, origin).toString();
    } catch {
      return fallback;
    }
  }
}

function renderDocument(input: BuildOgHtmlInput, bodyTitle: string, bodyDescription: string) {
  const safeTitle = escapeHtml(input.title);
  const safeDescription = escapeHtml(input.description || DEFAULT_DESCRIPTION);
  const safeImageUrl = escapeHtml(input.imageUrl);
  const safePageUrl = escapeHtml(input.pageUrl);
  const safeCanonicalUrl = escapeHtml(input.canonicalUrl);
  const safeAppOpenUrl = escapeHtml(input.appOpenUrl);
  const safeWebOpenUrl = escapeHtml(input.webOpenUrl);
  const safeBodyTitle = escapeHtml(bodyTitle);
  const safeBodyDescription = escapeHtml(bodyDescription);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDescription}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDescription}" />
    <meta property="og:image" content="${safeImageUrl}" />
    <meta property="og:url" content="${safePageUrl}" />
    <meta property="og:type" content="${input.type}" />
    <meta property="og:site_name" content="ARTE" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDescription}" />
    <meta name="twitter:image" content="${safeImageUrl}" />
    <link rel="canonical" href="${safeCanonicalUrl}" />
    <style>
      :root { color-scheme: light dark; }
      body {
        margin: 0;
        font-family: "Noto Sans", "Helvetica Neue", Arial, sans-serif;
        background: #111;
        color: #f5f5f5;
      }
      main {
        max-width: 720px;
        margin: 0 auto;
        padding: 48px 20px;
      }
      h1 {
        margin: 0 0 10px;
        font-size: 32px;
        line-height: 1.25;
      }
      p {
        margin: 0 0 20px;
        color: #d4d4d4;
        line-height: 1.6;
      }
      .actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
      }
      .button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        text-decoration: none;
        border-radius: 8px;
        border: 1px solid #3f3f46;
        padding: 10px 14px;
        color: #f5f5f5;
        background: #18181b;
        font-size: 14px;
      }
      .button.primary {
        border-color: #71717a;
        background: #27272a;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>${safeBodyTitle}</h1>
      <p>${safeBodyDescription}</p>
      <div class="actions">
        <a class="button primary" href="${safeAppOpenUrl}">앱에서 열기</a>
        <a class="button" href="${safeWebOpenUrl}">웹에서 열기</a>
      </div>
    </main>
  </body>
</html>`;
}

export function buildOgHtml(input: BuildOgHtmlInput) {
  return renderDocument(input, input.title, input.description || DEFAULT_DESCRIPTION);
}

interface BuildNotFoundHtmlInput {
  pageUrl: string;
  canonicalUrl: string;
  imageUrl: string;
  appOpenUrl: string;
  webOpenUrl: string;
}

export function buildNotFoundShareHtml(input: BuildNotFoundHtmlInput) {
  return renderDocument(
    {
      title: "콘텐츠를 찾을 수 없습니다 | ARTE",
      description: DEFAULT_DESCRIPTION,
      imageUrl: input.imageUrl,
      pageUrl: input.pageUrl,
      canonicalUrl: input.canonicalUrl,
      appOpenUrl: input.appOpenUrl,
      webOpenUrl: input.webOpenUrl,
      type: "website",
    },
    "콘텐츠를 찾을 수 없습니다",
    "요청한 링크를 찾지 못했습니다. 앱 또는 웹에서 다른 콘텐츠를 확인해 주세요.",
  );
}

interface ShareHtmlResponseOptions {
  status?: number;
  cacheControl?: string;
}

export function shareHtmlResponse(html: string, options?: ShareHtmlResponseOptions) {
  return new Response(html, {
    status: options?.status ?? 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control":
        options?.cacheControl ?? "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
