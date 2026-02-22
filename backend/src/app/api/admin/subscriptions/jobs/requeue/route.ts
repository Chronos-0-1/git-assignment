import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateBody } from "@/lib/validate";
import { requeueAdminSubscriptionJob } from "@/repositories/adminSubscriptions";

export const runtime = "nodejs";

const requeueJobBodySchema = z
  .object({
    jobId: z.string().trim().min(1).optional(),
    appUserId: z.string().trim().min(1).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.jobId || value.appUserId), {
    message: "One of jobId or appUserId is required.",
    path: ["jobId"],
  });

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const body = await validateBody(request, requeueJobBodySchema);

  const row = await requeueAdminSubscriptionJob(body);
  if (!row) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Subscription sync job not found.");
  }

  return dataResponse({
    ok: true,
    jobId: row.id,
    appUserId: row.appUserId,
    status: row.status,
    nextRunAt: row.nextRunAt.toISOString(),
  });
});
