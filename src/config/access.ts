export type GatingMode = "articleDetailAll" | "none";

function parseGatingMode(input?: string): GatingMode {
  if (input === "none") {
    return "none";
  }
  return "articleDetailAll";
}

const devAppleStoreProductId =
  import.meta.env.VITE_DEV_APPLE_STORE_PRODUCT_ID?.trim();
const envGatingMode = import.meta.env.VITE_GATING_MODE?.trim();

export const GATING_MODE = parseGatingMode(envGatingMode);
export const DEV_APPLE_STORE_PRODUCT_ID =
  devAppleStoreProductId || "com.yourcompany.arte.premium.monthly";

export const DEV_IAP_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEV_IAP === "1";
