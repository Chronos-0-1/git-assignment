import { requireRole } from "@/auth";
import { retryWebhookEvent } from "@/lib/webhooks";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import { z } from "zod";

export const runtime = "nodejs";

const retryWebhookParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

interface RetryWebhookRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<RetryWebhookRouteContext>(async (request, context) => {
  await requireRole(request, ["admin"]);

  const { id } = await validateAsyncParams(context.params, retryWebhookParamsSchema);
  const webhookEvent = await retryWebhookEvent(id);

  return dataResponse({
    retried: true,
    webhookEvent,
  });
});
