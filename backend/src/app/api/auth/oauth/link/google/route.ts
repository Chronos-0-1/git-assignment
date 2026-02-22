import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { linkOAuthAccountToUser, verifyGoogleIdToken } from "@/auth/oauth";
import { requireUser } from "@/auth/user";
import { ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const linkBodySchema = z
  .object({
    idToken: z.string().trim().min(1).max(8192),
    email: z.email().max(320).optional(),
  })
  .strict();

function resolveFailureReason(error: unknown) {
  if (error instanceof ApiError) {
    return error.code;
  }
  return "UNKNOWN";
}

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const { user } = await requireUser(request);
  const body = await validateBody(request, linkBodySchema);

  try {
    const identity = await verifyGoogleIdToken(body.idToken);
    await linkOAuthAccountToUser({
      userId: user.id,
      identity,
      emailFromClient: body.email,
    });

    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "OAuthAccount",
      targetId: identity.providerUserId,
      message: "oauth_link_success",
      emailToHash: user.email,
      meta: {
        provider: "google",
      },
      requestContext,
    });

    return dataResponse({ ok: true });
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "OAuthAccount",
      message: "oauth_link_failed",
      emailToHash: user.email,
      meta: {
        provider: "google",
        reason: resolveFailureReason(error),
      },
      requestContext,
    });
    throw error;
  }
});
