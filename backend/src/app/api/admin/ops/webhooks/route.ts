import { WebhookEventStatus } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listAdminOpsWebhooks } from "@/repositories/adminOps";

export const runtime = "nodejs";

const webhookStatusSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toUpperCase() : value),
  z.enum(["RECEIVED", "PROCESSING", "PROCESSED", "FAILED"]).default("FAILED"),
);

const adminOpsWebhookQuerySchema = z
  .object({
    provider: z.string().trim().min(1).optional(),
    status: webhookStatusSchema,
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const query = validateQuery(request, adminOpsWebhookQuerySchema);
  const status = query.status as WebhookEventStatus;
  if (!Object.values(WebhookEventStatus).includes(status)) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid webhook status filter.");
  }

  const result = await listAdminOpsWebhooks({
    provider: query.provider,
    status,
    page: query.page,
    pageSize: query.pageSize,
  });

  return listResponse(result.items, result.pageInfo);
});
