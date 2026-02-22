import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { requireUser, revokeAllUserSessions } from "@/auth/user";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const revokeAllBodySchema = z
  .object({
    keepCurrent: z.boolean().optional(),
  })
  .strict()
  .optional();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const { user, session } = await requireUser(request);
  const body = await validateBody(request, revokeAllBodySchema);

  await revokeAllUserSessions(user.id, {
    exceptSessionId: body?.keepCurrent ? session.id : undefined,
  });

  await writeAuditLog({
    action: AuditAction.AUTH_LOGOUT,
    actorUserId: user.id,
    actorRole: "reader",
    targetType: "UserSession",
    targetId: user.id,
    message: "session_revoke_all",
    meta: {
      keepCurrent: body?.keepCurrent === true,
    },
    emailToHash: user.email,
    requestContext,
  });

  return dataResponse({ ok: true });
});
