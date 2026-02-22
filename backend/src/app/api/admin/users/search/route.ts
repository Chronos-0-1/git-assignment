import { z } from "zod";
import { requireRole } from "@/auth";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { searchAdminUsers } from "@/services/adminUserTools";

export const runtime = "nodejs";

const searchUsersQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(320),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(50).optional(),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const query = validateQuery(request, searchUsersQuerySchema);

  const result = await searchAdminUsers({
    q: query.q,
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
  });

  return listResponse(result.items, result.pageInfo);
});
