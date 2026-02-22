import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { API_ERROR_CODE } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";
import { writeAuditLog } from "@/lib/audit";
import { changePassword } from "@/auth/passwordReset";
import { requireUser } from "@/auth/user";

export const runtime = "nodejs";

const changePasswordBodySchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
  })
  .strict();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const { user, session } = await requireUser(request);
  const body = await validateBody(request, changePasswordBodySchema);

  if (body.currentPassword === body.newPassword) {
    return dataResponse({ ok: true });
  }

  try {
    const changed = await changePassword({
      userId: user.id,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      keepSessionId: session.id,
    });

    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "User",
      targetId: user.id,
      message: "password_change_success",
      emailToHash: changed.email,
      requestContext,
    });
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "User",
      targetId: user.id,
      message: "password_change_failed",
      requestContext,
      meta: {
        reason:
          error instanceof Error
            ? error.name
            : API_ERROR_CODE.UNAUTHORIZED,
      },
    });
    throw error;
  }

  return dataResponse({ ok: true });
});
