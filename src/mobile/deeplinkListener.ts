import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { isKnownDeepLinkUrl, parseIncomingUrl } from "./deeplink";

export async function initDeepLinking(
  navigateToPath: (path: string) => void,
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  const handleUrl = (url: string) => {
    const parsed = parseIncomingUrl(url);
    if (parsed) {
      navigateToPath(parsed.path);
      return;
    }

    if (isKnownDeepLinkUrl(url)) {
      navigateToPath("/");
    }
  };

  const listener = await CapacitorApp.addListener("appUrlOpen", (event) => {
    handleUrl(event.url);
  });

  try {
    const launch = await CapacitorApp.getLaunchUrl();
    if (launch?.url) {
      handleUrl(launch.url);
    }
  } catch {
    // Keep app boot resilient when launch URL query fails.
  }

  return () => {
    void listener.remove();
  };
}
