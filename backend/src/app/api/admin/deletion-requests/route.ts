import { z } from "zod";
import { requireRole } from "@/auth";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listAccountDeletionRequests } from "@/repositories/accountDeletionRequests";

export const runtime = "nodejs";

const deletionRequestsQuerySchema = z
  .object({
    status: z.enum(["REQUESTED", "PROCESSING", "DONE", "REJECTED"]).optional(),
    emailNorm: z.string().trim().email().optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, deletionRequestsQuerySchema);
  const items = await listAccountDeletionRequests(query);
  return itemsResponse(items);
});
