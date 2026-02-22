interface ImageSizeOptions {
  width?: number;
  quality?: number;
}

const DEFAULT_VARIANT_WIDTHS = [720, 1080, 1440];

function resolveResizeMode() {
  const mode = import.meta.env.VITE_IMAGE_RESIZE_MODE?.trim().toLowerCase();
  if (mode === "query") return "query";
  if (mode === "variant-path") return "variant-path";
  if (mode === "variant") return "variant-path";
  return "variant-path";
}

function resolveWidthParam() {
  const value = import.meta.env.VITE_IMAGE_WIDTH_PARAM?.trim();
  return value || "w";
}

function resolveQualityParam() {
  const value = import.meta.env.VITE_IMAGE_QUALITY_PARAM?.trim();
  return value || "q";
}

function resolveDefaultQuality() {
  const raw = import.meta.env.VITE_IMAGE_DEFAULT_QUALITY?.trim();
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100) {
    return 75;
  }
  return Math.floor(parsed);
}

function parseVariantWidths(raw: string | undefined) {
  if (!raw) return DEFAULT_VARIANT_WIDTHS;
  const parsed = raw
    .split(",")
    .map((token) => Number(token.trim()))
    .filter((token) => Number.isFinite(token) && token > 0)
    .map((token) => Math.floor(token));
  const unique = Array.from(new Set(parsed)).sort((a, b) => a - b);
  return unique.length > 0 ? unique : DEFAULT_VARIANT_WIDTHS;
}

function resolveVariantWidths() {
  return parseVariantWidths(import.meta.env.VITE_IMAGE_VARIANT_WIDTHS);
}

function withOrigin(pathname: string, parsed: URL) {
  return `${parsed.origin}${pathname}`;
}

function removeFileExtension(pathname: string) {
  return pathname.replace(/\.[^/.?#]+$/, "");
}

function encodePathSegments(pathname: string) {
  const [prefix, ...rest] = pathname.split("/");
  const encoded = rest.map((segment) => {
    try {
      return encodeURIComponent(decodeURIComponent(segment));
    } catch {
      return encodeURIComponent(segment);
    }
  });
  return `${prefix}/${encoded.join("/")}`;
}

function toVariantPathname(pathname: string, width: number) {
  if (pathname.includes("/variants/")) {
    const replacedWidth = pathname.replace(/\/w\d+\.(webp|png|jpe?g|avif)$/i, `/w${width}.webp`);
    return replacedWidth;
  }

  const replacementRules: Array<{ needle: string; replacement: string }> = [
    { needle: "/uploads/images/", replacement: "/uploads/images/variants/" },
    { needle: "/uploads/uploads/", replacement: "/uploads/uploads/variants/" },
    { needle: "/images/", replacement: "/images/variants/" },
    { needle: "/uploads/", replacement: "/uploads/variants/" },
  ];

  for (const rule of replacementRules) {
    const index = pathname.indexOf(rule.needle);
    if (index < 0) continue;

    const replaced = pathname.replace(rule.needle, rule.replacement);
    return `${removeFileExtension(replaced)}/w${width}.webp`;
  }

  return null;
}

function pickVariantWidth(requestedWidth: number | undefined, candidates: number[]) {
  if (candidates.length === 0) {
    return null;
  }

  if (!Number.isFinite(requestedWidth) || !requestedWidth || requestedWidth <= 0) {
    return candidates[Math.min(1, candidates.length - 1)];
  }

  const normalized = Math.floor(requestedWidth);
  const found = candidates.find((item) => item >= normalized);
  return found ?? candidates[candidates.length - 1];
}

function tryBuildVariantUrl(source: string, requestedWidth: number | undefined) {
  let parsed: URL;
  try {
    parsed =
      typeof window !== "undefined"
        ? new URL(source, window.location.origin)
        : new URL(source, "http://localhost");
  } catch {
    return null;
  }

  if (!/^https?:$/i.test(parsed.protocol)) {
    return null;
  }

  const width = pickVariantWidth(requestedWidth, resolveVariantWidths());
  if (!width) {
    return null;
  }

  const variantPathname = toVariantPathname(parsed.pathname, width);
  if (!variantPathname) {
    return null;
  }

  return withOrigin(encodePathSegments(variantPathname), parsed);
}

export function imageUrlForSize(url: string, options: ImageSizeOptions = {}) {
  const source = url.trim();
  if (!source) {
    return source;
  }

  const mode = resolveResizeMode();
  if (mode === "variant-path") {
    return tryBuildVariantUrl(source, options.width) ?? source;
  }

  if (mode !== "query") {
    return source;
  }

  let parsed: URL;
  try {
    parsed =
      typeof window !== "undefined"
        ? new URL(source, window.location.origin)
        : new URL(source, "http://localhost");
  } catch {
    return source;
  }

  if (!/^https?:$/i.test(parsed.protocol)) {
    return source;
  }

  const width = Number(options.width);
  if (Number.isFinite(width) && width > 0) {
    parsed.searchParams.set(resolveWidthParam(), String(Math.floor(width)));
  }

  const quality = Number(options.quality ?? resolveDefaultQuality());
  if (Number.isFinite(quality) && quality > 0 && quality <= 100) {
    parsed.searchParams.set(resolveQualityParam(), String(Math.floor(quality)));
  }

  return parsed.toString();
}

export function imageSrcSetForSizes(url: string, widths?: number[]) {
  const source = url.trim();
  if (!source || resolveResizeMode() !== "variant-path") {
    return undefined;
  }

  const candidates = widths && widths.length > 0 ? widths : resolveVariantWidths();
  const srcset = candidates
    .map((width) => {
      const variantUrl = tryBuildVariantUrl(source, width);
      if (!variantUrl) return null;
      return `${variantUrl} ${width}w`;
    })
    .filter((entry): entry is string => Boolean(entry));

  if (srcset.length === 0) {
    return undefined;
  }

  return srcset.join(", ");
}
