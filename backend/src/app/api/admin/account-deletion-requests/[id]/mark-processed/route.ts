import { requireRole } from "@/auth";
import { accountDeletionRequestIdParamsSchema } from "@/contracts";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import { updateAccountDeletionRequest } from "@/repositories/accountDeletionRequests";

export const runtime = "nodejs";

interface MarkProcessedRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<MarkProcessedRouteContext>(async (request, context) => {
  await requireRole(request, ["admin"]);
  const { id } = await validateAsyncParams(context.params, accountDeletionRequestIdParamsSchema);
  const updated = await updateAccountDeletionRequest({
    id,
    status: "DONE",
  });

  return dataResponse({
    ok: true,
    request: updated,
  });
});

