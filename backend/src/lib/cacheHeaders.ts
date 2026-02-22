import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

export interface PublicCacheOptions {
  maxAgeSeconds: number;
  staleWhileRevalidateSeconds?: number;
}

export function buildPublicCacheControl(options: PublicCacheOptions) {
  const staleWhileRevalidate = options.staleWhileRevalidateSeconds ?? 0;
  if (staleWhileRevalidate > 0) {
    return `public, max-age=${options.maxAgeSeconds}, stale-while-revalidate=${staleWhileRevalidate}`;
  }
  return `public, max-age=${options.maxAgeSeconds}`;
}

export function publicCacheHeaders(options: PublicCacheOptions) {
  return {
    "cache-control": buildPublicCacheControl(options),
  } as const;
}

export function noStoreHeaders() {
  return {
    "cache-control": "no-store",
  } as const;
}

function stableSerialize(value: unknown): string {
  if (value === null || value === undefined) {
    return "null";
  }

  if (typeof value === "string") {
    return JSON.stringify(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableSerialize(entry)).join(",")}]`;
  }

  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entryValue]) => entryValue !== undefined)
      .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey));

    return `{${entries
      .map(([key, entryValue]) => `${JSON.stringify(key)}:${stableSerialize(entryValue)}`)
      .join(",")}}`;
  }

  return JSON.stringify(String(value));
}

function normalizeEtag(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const weakNormalized = trimmed.startsWith("W/") ? trimmed.slice(2).trim() : trimmed;
  if (weakNormalized.startsWith('"') && weakNormalized.endsWith('"') && weakNormalized.length >= 2) {
    return weakNormalized.slice(1, -1);
  }

  return weakNormalized;
}

export function buildEtagFromValue(value: unknown) {
  const digest = createHash("sha256").update(stableSerialize(value)).digest("hex");
  return `"${digest}"`;
}

export function withEtagHeaders(
  headers: Readonly<Record<string, string>>,
  etag: string,
) {
  return {
    ...headers,
    etag,
  };
}

export function ifNoneMatchSatisfied(request: Request, etag: string) {
  const candidate = request.headers.get("if-none-match");
  if (!candidate) return false;

  const normalizedEtag = normalizeEtag(etag);
  if (!normalizedEtag) return false;

  const values = candidate
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (values.some((entry) => entry === "*")) {
    return true;
  }

  return values.some((entry) => normalizeEtag(entry) === normalizedEtag);
}

export function notModifiedResponse(
  request: Request,
  headers: Readonly<Record<string, string>>,
  etag: string,
) {
  if (!ifNoneMatchSatisfied(request, etag)) {
    return null;
  }

  return new NextResponse(null, {
    status: 304,
    headers: withEtagHeaders(headers, etag),
  });
}
