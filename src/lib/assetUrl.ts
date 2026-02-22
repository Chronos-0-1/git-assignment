function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

function resolveBaseUrl(overrideBase?: string) {
  const explicit = overrideBase?.trim();
  if (explicit) {
    return trimTrailingSlash(explicit);
  }

  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured) {
    return trimTrailingSlash(configured);
  }

  if (import.meta.env.DEV) {
    // In local dev, media files are served by backend (3201) unless explicitly overridden.
    return "http://localhost:3201";
  }

  if (typeof window !== "undefined") {
    return trimTrailingSlash(window.location.origin);
  }

  return "";
}

function toAbsoluteUrl(pathOrUrl: string, baseUrl: string) {
  if (!baseUrl) return pathOrUrl;
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(pathOrUrl, normalizedBase).toString();
}

function extractUploadsPath(pathname: string) {
  const uploadsIndex = pathname.indexOf("/uploads/");
  if (uploadsIndex < 0) return null;
  return pathname.slice(uploadsIndex);
}

export function resolveRenderableAssetUrl(input: string, overrideBase?: string) {
  const value = input.trim();
  if (!value) return "";
  if (/^(blob:|data:|about:)/i.test(value)) return value;

  const baseUrl = resolveBaseUrl(overrideBase);
  const runtimeOrigin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost";

  try {
    const parsed = new URL(value, runtimeOrigin);
    if (!/^https?:$/i.test(parsed.protocol)) {
      return value;
    }

    const uploadsPath = extractUploadsPath(parsed.pathname);
    if (uploadsPath) {
      return toAbsoluteUrl(`${uploadsPath}${parsed.search}${parsed.hash}`, baseUrl);
    }

    return parsed.toString();
  } catch {
    const normalizedPath = value.startsWith("/") ? value : `/${value}`;
    return toAbsoluteUrl(normalizedPath, baseUrl);
  }
}
