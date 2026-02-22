import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { stripeWebhookVerifier } from "@/webhooks/providers/stripe";
import { testWebhookVerifier } from "@/webhooks/providers/test";
import type { WebhookProviderVerifier } from "@/webhooks/types";

const WEBHOOK_VERIFIERS: Record<string, WebhookProviderVerifier> = {
  stripe: stripeWebhookVerifier,
  test: testWebhookVerifier,
};

export function getWebhookProviderVerifier(provider: string) {
  const normalized = provider.trim().toLowerCase();
  const verifier = WEBHOOK_VERIFIERS[normalized];
  if (!verifier) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Unsupported webhook provider: ${provider}`,
    );
  }
  return verifier;
}

export function getSupportedWebhookProviders() {
  return Object.keys(WEBHOOK_VERIFIERS);
}
