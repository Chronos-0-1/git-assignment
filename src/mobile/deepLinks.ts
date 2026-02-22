import { initDeepLinking } from "./deeplinkListener";
import { parseIncomingUrl } from "./deeplink";

export function parseDeepLink(url: string): string | null {
  const parsed = parseIncomingUrl(url);
  return parsed?.path ?? null;
}

export async function installDeepLinkHandlers(
  navigateToPath: (path: string) => void,
): Promise<() => void> {
  return initDeepLinking(navigateToPath);
}
