import { AuditAction } from "@prisma/client";
import { requireUser, revokeSession } from "@/auth/user";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const { user, session } = await requireUser(request);
  await revokeSession(session.id);
  await writeAuditLog({
    action: AuditAction.AUTH_LOGOUT,
    actorUserId: user.id,
    actorRole: "reader",
    targetType: "UserSession",
    targetId: session.id,
    message: "logout",
    emailToHash: user.email,
    requestContext,
  });
  return dataResponse({ ok: true });
});
