import crypto from "node:crypto";
import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { WebhookProviderVerifier } from "@/webhooks/types";

const testWebhookPayloadSchema = z
  .object({
    id: z.string().min(1).optional(),
    eventId: z.string().min(1).optional(),
    type: z.string().min(1).optional(),
    data: z.unknown().optional(),
  })
  .passthrough();

function safeCompareHex(expected: string, received: string) {
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export const testWebhookVerifier: WebhookProviderVerifier = {
  provider: "test",
  async verify({ rawBody, headers }) {
    const secret = process.env.WEBHOOK_TEST_SECRET?.trim();
    if (!secret) {
      throw new ApiError(
        API_ERROR_CODE.INTERNAL,
        "WEBHOOK_TEST_SECRET is not configured.",
      );
    }

    const signature = headers.get("x-webhook-signature");
    if (!signature) {
      throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Missing webhook signature.");
    }

    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    if (!safeCompareHex(expected, signature)) {
      throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid webhook signature.");
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid JSON payload.");
    }

    const parsed = testWebhookPayloadSchema.safeParse(json);
    if (!parsed.success) {
      throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid test webhook payload.");
    }

    const eventId =
      headers.get("x-webhook-event-id") ??
      parsed.data.eventId ??
      parsed.data.id;

    if (!eventId) {
      throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Missing event id.");
    }

    return {
      provider: "test",
      eventId,
      eventType: headers.get("x-webhook-event-type") ?? parsed.data.type ?? "unknown",
      payload: parsed.data,
    };
  },
};
