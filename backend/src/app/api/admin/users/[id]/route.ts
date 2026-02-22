import { z } from "zod";
import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import { getAdminUserDetail } from "@/services/adminUserTools";

export const runtime = "nodejs";

interface AdminUserDetailRouteContext {
  params: Promise<{ id: string }>;
}

const adminUserDetailParamsSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
  })
  .strict();

export const GET = withApiHandler<AdminUserDetailRouteContext>(async (request, context) => {
  await requireRole(request, ["admin"]);
  const params = await validateAsyncParams(context.params, adminUserDetailParamsSchema);
  const detail = await getAdminUserDetail(params.id);
  return dataResponse(detail);
});
