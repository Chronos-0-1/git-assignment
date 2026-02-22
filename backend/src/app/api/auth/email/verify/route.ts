import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { verifyEmailByToken } from "@/auth/emailVerification";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { API_ERROR_CODE } from "@/lib/api-error";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const verifyBodySchema = z
  .object({
    token: z.string().trim().min(1).max(1024),
  })
  .strict();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const body = await validateBody(request, verifyBodySchema);

  try {
    const verified = await verifyEmailByToken(body.token);

    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorUserId: verified.userId,
      actorRole: "reader",
      targetType: "User",
      targetId: verified.userId,
      message: "email_verify_success",
      emailToHash: verified.email ?? undefined,
      requestContext,
    });

    return dataResponse({ ok: true });
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      message: "email_verify_failed",
      requestContext,
      meta: {
        reason: error instanceof Error ? error.name : API_ERROR_CODE.BAD_REQUEST,
      },
    });
    throw error;
  }
});
