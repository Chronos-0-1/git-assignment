const DEFAULT_COMPANY_NAME = "ARTE";
const DEFAULT_SUPPORT_EMAIL = "support@example.com";
const DEFAULT_PRIVACY_EMAIL = "privacy@example.com";

interface PublicPageContext {
  companyName: string;
  companyAddress: string | null;
  supportEmail: string;
  privacyEmail: string;
  publicWebBaseUrl: string;
  lastUpdated: string;
}

function trimValue(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export function escapeHtml(input: string) {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function resolvePublicWebBaseUrl() {
  const explicit = trimValue(process.env.PUBLIC_WEB_BASE_URL);
  if (explicit) {
    return explicit.replace(/\/+$/, "");
  }

  const appBaseUrl = trimValue(process.env.APP_BASE_URL);
  if (appBaseUrl) {
    return appBaseUrl.replace(/\/+$/, "");
  }

  return "http://localhost:3201";
}

export function resolvePublicPageContext(): PublicPageContext {
  const companyName = trimValue(process.env.COMPANY_LEGAL_NAME) ?? DEFAULT_COMPANY_NAME;
  const companyAddress = trimValue(process.env.COMPANY_ADDRESS);
  const supportEmail = trimValue(process.env.SUPPORT_EMAIL) ?? DEFAULT_SUPPORT_EMAIL;
  const privacyEmail = trimValue(process.env.PRIVACY_CONTACT_EMAIL) ?? DEFAULT_PRIVACY_EMAIL;

  return {
    companyName,
    companyAddress,
    supportEmail,
    privacyEmail,
    publicWebBaseUrl: resolvePublicWebBaseUrl(),
    lastUpdated: "2026-02-15",
  };
}

interface RenderPublicHtmlPageInput {
  title: string;
  description: string;
  body: string;
}

export function renderPublicHtmlPage(input: RenderPublicHtmlPageInput) {
  const safeTitle = escapeHtml(input.title);
  const safeDescription = escapeHtml(input.description);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="${safeDescription}" />
    <title>${safeTitle}</title>
    <style>
      :root {
        color-scheme: light;
        --bg: #f4f4f1;
        --paper: #ffffff;
        --text: #222;
        --muted: #666;
        --line: #deddd8;
        --accent: #1d4ed8;
      }
      body {
        margin: 0;
        font-family: "Noto Sans", "Helvetica Neue", Arial, sans-serif;
        background: linear-gradient(180deg, #f2f2ef 0%, #ecebe6 100%);
        color: var(--text);
        line-height: 1.55;
      }
      main {
        max-width: 860px;
        margin: 0 auto;
        padding: 32px 16px 56px;
      }
      article {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 24px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
      }
      h1 {
        font-size: 1.75rem;
        margin: 0 0 4px;
      }
      h2 {
        font-size: 1.15rem;
        margin-top: 28px;
        margin-bottom: 8px;
      }
      h3 {
        font-size: 1rem;
        margin-top: 18px;
        margin-bottom: 6px;
      }
      p, li {
        font-size: 0.98rem;
      }
      ul {
        padding-left: 1.1rem;
      }
      .muted {
        color: var(--muted);
      }
      .top-links {
        display: flex;
        gap: 14px;
        flex-wrap: wrap;
        margin-top: 10px;
        margin-bottom: 18px;
      }
      a {
        color: var(--accent);
        text-decoration: none;
      }
      a:hover {
        text-decoration: underline;
      }
      .card {
        border: 1px solid var(--line);
        border-radius: 10px;
        padding: 12px;
        background: #fafaf8;
      }
      table {
        border-collapse: collapse;
        width: 100%;
      }
      th, td {
        border: 1px solid var(--line);
        padding: 8px;
        font-size: 0.94rem;
        text-align: left;
        vertical-align: top;
      }
      th {
        background: #f7f7f3;
      }
      input, textarea, button {
        font: inherit;
      }
      input, textarea {
        width: 100%;
        border: 1px solid #cfcfc8;
        border-radius: 8px;
        padding: 10px 12px;
        box-sizing: border-box;
      }
      button {
        border: 0;
        border-radius: 8px;
        padding: 11px 14px;
        background: #111827;
        color: #fff;
        cursor: pointer;
      }
      button:disabled {
        opacity: 0.6;
        cursor: default;
      }
      .status {
        margin-top: 10px;
        min-height: 1.25em;
      }
      .status.ok { color: #166534; }
      .status.warn { color: #9a3412; }
    </style>
  </head>
  <body>
    ${input.body}
  </body>
</html>`;
}

export function htmlResponse(html: string) {
  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}
