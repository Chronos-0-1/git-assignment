import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { refreshSession } from "@/auth/user";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const refreshBodySchema = z
  .object({
    refreshToken: z.string().trim().min(1).max(1024),
  })
  .strict();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const body = await validateBody(request, refreshBodySchema);
  const refreshed = await refreshSession(body.refreshToken);

  if (!refreshed) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "UserSession",
      message: "refresh_failed",
      meta: { reason: "invalid_or_expired_refresh_token" },
      requestContext,
    });

    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid or expired refresh token.");
  }

  await writeAuditLog({
    action: AuditAction.AUTH_LOGIN,
    actorUserId: refreshed.user.id,
    actorRole: "reader",
    targetType: "UserSession",
    targetId: refreshed.sessionId,
    message: "refresh_success",
    emailToHash: refreshed.user.email,
    requestContext,
  });

  return dataResponse({
    token: refreshed.token,
    refreshToken: refreshed.refreshToken,
    expiresIn: refreshed.expiresIn,
    user: {
      id: refreshed.user.id,
      email: refreshed.user.email,
    },
  });
});
