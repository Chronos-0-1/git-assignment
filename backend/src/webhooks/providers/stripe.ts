import crypto from "node:crypto";
import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { WebhookProviderVerifier } from "@/webhooks/types";

const stripeEventSchema = z
  .object({
    id: z.string().min(1),
    type: z.string().min(1),
    data: z.unknown(),
  })
  .passthrough();

interface StripeSignature {
  timestamp: number;
  signatures: string[];
}

function parseStripeSignatureHeader(header: string): StripeSignature {
  const parts = header.split(",").map((part) => part.trim());
  let timestamp: number | null = null;
  const signatures: string[] = [];

  for (const part of parts) {
    const [key, value] = part.split("=", 2);
    if (!key || !value) continue;

    if (key === "t") {
      const parsedTimestamp = Number(value);
      if (!Number.isFinite(parsedTimestamp)) {
        throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid Stripe signature timestamp.");
      }
      timestamp = parsedTimestamp;
      continue;
    }

    if (key === "v1") {
      signatures.push(value);
    }
  }

  if (!timestamp || signatures.length === 0) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid Stripe signature header.");
  }

  return { timestamp, signatures };
}

function getToleranceSec() {
  const raw = process.env.WEBHOOK_SIGNATURE_TOLERANCE_SEC;
  if (!raw) return 300;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Invalid environment value: WEBHOOK_SIGNATURE_TOLERANCE_SEC",
    );
  }
  return parsed;
}

function safeCompareHex(expected: string, received: string) {
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

function validateStripeTimestamp(timestamp: number) {
  const nowSec = Math.floor(Date.now() / 1000);
  const toleranceSec = getToleranceSec();
  if (Math.abs(nowSec - timestamp) > toleranceSec) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Stripe signature timestamp is out of tolerance.");
  }
}

export const stripeWebhookVerifier: WebhookProviderVerifier = {
  provider: "stripe",
  async verify({ rawBody, headers }) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret) {
      throw new ApiError(
        API_ERROR_CODE.INTERNAL,
        "STRIPE_WEBHOOK_SECRET is not configured.",
      );
    }

    const signatureHeader = headers.get("stripe-signature");
    if (!signatureHeader) {
      throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Missing Stripe signature.");
    }

    const { timestamp, signatures } = parseStripeSignatureHeader(signatureHeader);
    validateStripeTimestamp(timestamp);

    const payloadToSign = `${timestamp}.${rawBody}`;
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(payloadToSign)
      .digest("hex");

    const matched = signatures.some((signature) => safeCompareHex(expectedSignature, signature));
    if (!matched) {
      throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid Stripe signature.");
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid JSON payload.");
    }

    const parsedEvent = stripeEventSchema.safeParse(json);
    if (!parsedEvent.success) {
      throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid Stripe event payload.");
    }

    return {
      provider: "stripe",
      eventId: parsedEvent.data.id,
      eventType: parsedEvent.data.type,
      payload: parsedEvent.data,
    };
  },
};
