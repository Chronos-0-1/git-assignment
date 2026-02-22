import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  Environment,
  SignedDataVerifier,
} from "@apple/app-store-server-library";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

interface AppleVerifierConfig {
  verifier: SignedDataVerifier;
  environment: Environment;
  environmentLabel: "SANDBOX" | "PRODUCTION";
  bundleId: string;
}

let cachedVerifierConfig: AppleVerifierConfig | null = null;

function resolveEnvironment(value: string | undefined) {
  const normalized = (value ?? "SANDBOX").trim().toUpperCase();
  if (normalized === "PRODUCTION") {
    return {
      environment: Environment.PRODUCTION,
      label: "PRODUCTION" as const,
    };
  }

  if (normalized === "SANDBOX") {
    return {
      environment: Environment.SANDBOX,
      label: "SANDBOX" as const,
    };
  }

  throw new ApiError(
    API_ERROR_CODE.INTERNAL,
    "APPLE_IAP_ENV must be SANDBOX or PRODUCTION.",
  );
}

function readBooleanFlag(value: string | undefined, fallback = false) {
  if (!value) return fallback;
  return value.trim() === "1";
}

function readAppleRootCertificates() {
  const certDirectory = path.join(process.cwd(), "src", "iap", "apple", "certs");
  let files: string[] = [];

  try {
    files = readdirSync(certDirectory)
      .filter((entry) => entry.toLowerCase().endsWith(".cer"))
      .sort();
  } catch {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Apple root certificates are not available.",
    );
  }

  if (files.length === 0) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Apple root certificates are missing.",
    );
  }

  return files.map((file) => readFileSync(path.join(certDirectory, file)));
}

export function getAppleSignedDataVerifier() {
  if (cachedVerifierConfig) {
    return cachedVerifierConfig;
  }

  const bundleId = process.env.APPLE_IAP_BUNDLE_ID?.trim();
  if (!bundleId) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "APPLE_IAP_BUNDLE_ID is not configured.",
    );
  }

  const { environment, label } = resolveEnvironment(process.env.APPLE_IAP_ENV);
  const appAppleIdRaw = process.env.APPLE_IAP_APPLE_ID?.trim();
  const appAppleId = appAppleIdRaw ? Number(appAppleIdRaw) : undefined;

  if (appAppleIdRaw && !Number.isFinite(appAppleId)) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "APPLE_IAP_APPLE_ID must be numeric when provided.",
    );
  }

  const verifier = new SignedDataVerifier(
    readAppleRootCertificates(),
    readBooleanFlag(process.env.APPLE_IAP_ENABLE_ONLINE_CHECKS, false),
    environment,
    bundleId,
    appAppleId,
  );

  cachedVerifierConfig = {
    verifier,
    environment,
    environmentLabel: label,
    bundleId,
  };

  return cachedVerifierConfig;
}
