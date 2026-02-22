import {
  isSupportedExternalUrl,
  resolveRouteFromExternalUrl,
} from "../lib/deepLinking";

export interface ParsedIncomingDeepLink {
  path: string;
}

export function parseIncomingUrl(url: string): ParsedIncomingDeepLink | null {
  const route = resolveRouteFromExternalUrl(url);
  if (!route) return null;
  return {
    path: `${route.pathname}${route.search}`,
  };
}

export function isKnownDeepLinkUrl(url: string) {
  return isSupportedExternalUrl(url);
}
