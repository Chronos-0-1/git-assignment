import { requireRole } from "@/auth";
import {
  iapProductIdParamsSchema,
  updateIapProductBodySchema,
} from "@/contracts";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";
import {
  deleteIapProduct,
  updateIapProduct,
} from "@/repositories/iapProducts";

export const runtime = "nodejs";

interface AdminIapProductRouteContext {
  params: Promise<{ id: string }>;
}

export const PUT = withApiHandler<AdminIapProductRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, iapProductIdParamsSchema);
    const body = await validateBody(request, updateIapProductBodySchema);
    const updated = await updateIapProduct(id, body);
    return dataResponse(updated);
  },
);

export const DELETE = withApiHandler<AdminIapProductRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, iapProductIdParamsSchema);
    const deleted = await deleteIapProduct(id);
    return dataResponse(deleted);
  },
);
