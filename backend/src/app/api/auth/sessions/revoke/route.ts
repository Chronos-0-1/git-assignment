import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { requireUser, revokeUserSessionForUser } from "@/auth/user";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const revokeSessionBodySchema = z
  .object({
    sessionId: z.string().trim().min(1).max(128),
  })
  .strict();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const { user } = await requireUser(request);
  const body = await validateBody(request, revokeSessionBodySchema);

  await revokeUserSessionForUser(body.sessionId, user.id);

  await writeAuditLog({
    action: AuditAction.AUTH_LOGOUT,
    actorUserId: user.id,
    actorRole: "reader",
    targetType: "UserSession",
    targetId: body.sessionId,
    message: "session_revoke",
    emailToHash: user.email,
    requestContext,
  });

  return dataResponse({ ok: true });
});
