import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { loginOrCreateUserWithOAuth, verifyGoogleIdToken } from "@/auth/oauth";
import { authResponseSchema } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const oauthBodySchema = z
  .object({
    idToken: z.string().trim().min(1).max(8192),
    email: z.email().max(320).optional(),
    fullName: z
      .object({
        givenName: z.string().trim().min(1).max(100).optional(),
        familyName: z.string().trim().min(1).max(100).optional(),
      })
      .strict()
      .optional(),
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
  const body = await validateBody(request, oauthBodySchema);

  try {
    const identity = await verifyGoogleIdToken(body.idToken);
    const result = await loginOrCreateUserWithOAuth({
      identity,
      emailFromClient: body.email,
      fullName: body.fullName,
      request,
    });

    if (!result.user.email) {
      throw new ApiError(API_ERROR_CODE.INTERNAL, "OAuth user email is missing.");
    }

    const basePayload = authResponseSchema.parse({
      token: result.token,
      user: {
        id: result.user.id,
        email: result.user.email,
      },
    });

    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorUserId: result.user.id,
      actorRole: "reader",
      targetType: "User",
      targetId: result.user.id,
      message: "oauth_login_success",
      emailToHash: result.user.email,
      meta: {
        provider: "google",
        linkedByEmail: result.linkedByEmail,
        created: result.created,
      },
      requestContext,
    });

    return dataResponse({
      ...basePayload,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
    });
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "OAuthAccount",
      message: "oauth_login_failed",
      meta: {
        provider: "google",
        reason: resolveFailureReason(error),
      },
      requestContext,
    });
    throw error;
  }
});
