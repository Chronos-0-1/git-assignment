import { AuditAction } from "@prisma/client";
import { getAuthContext } from "@/auth";
import { requireUser } from "@/auth/user";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { createAccountDeletionRequest } from "@/repositories/accountDeletionRequests";
import { executeAccountDeletionByUserId } from "@/services/accountDeletion";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  const auth = await getAuthContext(request);
  if (!auth.user) {
    return dataResponse({
      user: null,
    });
  }

  return dataResponse({
    user: {
      id: auth.user.id,
      email: auth.user.email,
      createdAt: auth.user.createdAt.toISOString(),
    },
  });
});

export const DELETE = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const { user } = await requireUser(request);

  const created = await createAccountDeletionRequest({
    email: user.email ?? `${user.id}@example.invalid`,
    via: "IN_APP",
    userId: user.id,
    status: "PROCESSING",
  });

  await executeAccountDeletionByUserId(user.id, {
    requestId: created.request.id,
    actor: "user",
  });

  await writeAuditLog({
    action: AuditAction.ACCOUNT_DELETE,
    actorUserId: user.id,
    actorRole: "reader",
    targetType: "User",
    targetId: user.id,
    message: "Account soft-deleted by user.",
    requestContext,
  });
  return dataResponse({ ok: true });
});
