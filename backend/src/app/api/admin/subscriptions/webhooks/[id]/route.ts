import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateQuery } from "@/lib/validate";
import { getAdminSubscriptionWebhookById } from "@/repositories/adminSubscriptions";

export const runtime = "nodejs";

interface SubscriptionWebhookDetailRouteContext {
  params: Promise<{ id: string }>;
}

const paramsSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
  })
  .strict();

const querySchema = z
  .object({
    includePayload: z.string().trim().optional(),
  })
  .strict();

export const GET = withApiHandler<SubscriptionWebhookDetailRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin"]);

    const params = await validateAsyncParams(context.params, paramsSchema);
    const query = validateQuery(request, querySchema);
    const includePayload =
      query.includePayload === "1" || query.includePayload?.toLowerCase() === "true";

    const detail = await getAdminSubscriptionWebhookById(params.id, includePayload);
    if (!detail) {
      throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Webhook event not found.");
    }

    return dataResponse(detail);
  },
);
