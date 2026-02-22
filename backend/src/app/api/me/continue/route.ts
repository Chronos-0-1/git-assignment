import { z } from "zod";
import { requireUser } from "@/auth/user";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listContinueReadingByUserId } from "@/repositories/userLibrary";

export const runtime = "nodejs";

const continueQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(20).default(6),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const query = validateQuery(request, continueQuerySchema);

  const items = await listContinueReadingByUserId(user.id, query.limit);
  return itemsResponse(items);
});
