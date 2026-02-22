import { google } from "googleapis";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

interface GooglePlayConfig {
  packageName: string;
  useSubscriptionsV2: boolean;
  client: ReturnType<typeof google.androidpublisher>;
}

let cachedConfig: GooglePlayConfig | null = null;

interface ServiceAccountJson {
  client_email?: string;
  private_key?: string;
}

function parseServiceAccountJson(encoded: string): ServiceAccountJson {
  try {
    const decoded = Buffer.from(encoded, "base64").toString("utf8");
    const parsed = JSON.parse(decoded) as ServiceAccountJson;
    return parsed;
  } catch {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Google Play service account configuration is invalid.",
    );
  }
}

function readBooleanFlag(value: string | undefined, defaultValue: boolean) {
  if (!value) return defaultValue;
  return value.trim() === "1";
}

export function getGooglePlayConfig(): GooglePlayConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const serviceAccountBase64 =
    process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_BASE64?.trim();
  const packageName = process.env.GOOGLE_PLAY_PACKAGE_NAME?.trim();

  if (!serviceAccountBase64 || !packageName) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Google Play env is not configured.",
    );
  }

  const serviceAccount = parseServiceAccountJson(serviceAccountBase64);
  if (!serviceAccount.client_email || !serviceAccount.private_key) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Google Play service account JSON is missing required fields.",
    );
  }

  const auth = new google.auth.JWT({
    email: serviceAccount.client_email,
    key: serviceAccount.private_key,
    scopes: ["https://www.googleapis.com/auth/androidpublisher"],
  });

  const client = google.androidpublisher({
    version: "v3",
    auth,
  });

  cachedConfig = {
    packageName,
    useSubscriptionsV2: readBooleanFlag(
      process.env.GOOGLE_PLAY_USE_SUBSCRIPTIONS_V2,
      true,
    ),
    client,
  };

  return cachedConfig;
}
