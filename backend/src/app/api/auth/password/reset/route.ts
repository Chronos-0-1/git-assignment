import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { API_ERROR_CODE } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";
import { writeAuditLog } from "@/lib/audit";
import { resetPasswordByToken } from "@/auth/passwordReset";

export const runtime = "nodejs";

const resetPasswordBodySchema = z
  .object({
    token: z.string().trim().min(1).max(1024),
    newPassword: z.string().min(8).max(128),
  })
  .strict();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const body = await validateBody(request, resetPasswordBodySchema);

  try {
    const reset = await resetPasswordByToken(body.token, body.newPassword);

    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorUserId: reset.userId,
      actorRole: "reader",
      targetType: "User",
      targetId: reset.userId,
      message: "password_reset_success",
      emailToHash: reset.email,
      requestContext,
    });

    return dataResponse({ ok: true });
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      message: "password_reset_failed",
      requestContext,
      meta: {
        reason:
          error instanceof Error
            ? error.name
            : API_ERROR_CODE.BAD_REQUEST,
      },
    });
    throw error;
  }
});
