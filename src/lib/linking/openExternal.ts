import { Capacitor } from "@capacitor/core";

export async function openExternal(url: string) {
  const target = url.trim();
  if (!target) return;

  if (Capacitor.isNativePlatform()) {
    try {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url: target });
      return;
    } catch {
      // Browser plugin can fail on unsupported native runtime.
    }
  }

  if (typeof window !== "undefined") {
    window.open(target, "_blank", "noopener,noreferrer");
  }
}
