import { z } from "zod";
import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { retryWebhookEvent } from "@/lib/webhooks";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

const retryWebhookParamsSchema = z
  .object({
    id: z.string().trim().min(1),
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
    ok: true,
    webhookEvent,
  });
});
