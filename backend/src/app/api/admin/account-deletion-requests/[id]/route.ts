import { requireRole } from "@/auth";
import {
  accountDeletionRequestIdParamsSchema,
  markAccountDeletionRequestBodySchema,
} from "@/contracts";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";
import { updateAccountDeletionRequest } from "@/repositories/accountDeletionRequests";
import { executeDeletionForRequest } from "@/services/accountDeletion";

export const runtime = "nodejs";

interface AccountDeletionRequestRouteContext {
  params: Promise<{ id: string }>;
}

export const PATCH = withApiHandler<AccountDeletionRequestRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, accountDeletionRequestIdParamsSchema);
    const body = await validateBody(request, markAccountDeletionRequestBodySchema);
    const updated = await updateAccountDeletionRequest({
      id,
      status: body.status,
      notes: body.notes,
    });

    if (body.status === "PROCESSING") {
      await executeDeletionForRequest(id, { actor: "admin" });
    }

    return dataResponse(updated);
  },
);
