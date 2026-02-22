import {
  AppStoreServerAPIClient,
  Environment,
} from "@apple/app-store-server-library";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

interface AppleIapConfig {
  environment: Environment;
  environmentLabel: "SANDBOX" | "PRODUCTION";
  bundleId: string;
  client: AppStoreServerAPIClient;
}

let cachedConfig: AppleIapConfig | null = null;

function decodePrivateKey(base64Value: string) {
  try {
    return Buffer.from(base64Value, "base64").toString("utf8");
  } catch {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Apple IAP configuration is invalid.",
    );
  }
}

function resolveEnvironment(value: string | undefined) {
  const normalized = (value ?? "SANDBOX").trim().toUpperCase();
  if (normalized === "PRODUCTION") {
    return {
      label: "PRODUCTION" as const,
      environment: Environment.PRODUCTION,
    };
  }

  if (normalized === "SANDBOX") {
    return {
      label: "SANDBOX" as const,
      environment: Environment.SANDBOX,
    };
  }

  throw new ApiError(
    API_ERROR_CODE.INTERNAL,
    "APPLE_IAP_ENV must be SANDBOX or PRODUCTION.",
  );
}

export function getAppleIapConfig(): AppleIapConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const issuerId = process.env.APPLE_IAP_ISSUER_ID?.trim();
  const keyId = process.env.APPLE_IAP_KEY_ID?.trim();
  const privateKeyBase64 = process.env.APPLE_IAP_PRIVATE_KEY_BASE64?.trim();
  const bundleId = process.env.APPLE_IAP_BUNDLE_ID?.trim();

  if (!issuerId || !keyId || !privateKeyBase64 || !bundleId) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Apple IAP env is not configured.",
    );
  }

  const signingKey = decodePrivateKey(privateKeyBase64);
  const { environment, label } = resolveEnvironment(process.env.APPLE_IAP_ENV);

  const client = new AppStoreServerAPIClient(
    signingKey,
    keyId,
    issuerId,
    bundleId,
    environment,
  );

  cachedConfig = {
    environment,
    environmentLabel: label,
    bundleId,
    client,
  };

  return cachedConfig;
}
