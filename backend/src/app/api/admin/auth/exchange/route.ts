import { AuditAction } from "@prisma/client";
import { createAdminSession } from "@/auth/adminSession";
import { readBearerToken, tokensEqualSafe } from "@/auth/token";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getRequestContext } from "@/lib/requestContext";

export const runtime = "nodejs";

function readConfiguredToken(value: string | undefined) {
  const token = value?.trim();
  return token ? token : undefined;
}

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const bearer = readBearerToken(request);

  if ("failureReason" in bearer) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "reader",
      targetType: "AdminSession",
      message: "admin_auth_exchange_failed",
      meta: {
        reason: bearer.failureReason,
      },
      requestContext,
    });
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Authentication required. Provide a valid Bearer token.",
    );
  }

  const adminApiKey = readConfiguredToken(process.env.ADMIN_API_KEY);
  const editorApiKey = readConfiguredToken(process.env.EDITOR_API_KEY);

  let role: "admin" | "editor" | null = null;
  if (tokensEqualSafe(adminApiKey, bearer.token)) {
    role = "admin";
  } else if (tokensEqualSafe(editorApiKey, bearer.token)) {
    role = "editor";
  }

  if (!role) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "reader",
      targetType: "AdminSession",
      message: "admin_auth_exchange_failed",
      meta: {
        reason: "invalid_admin_key",
      },
      requestContext,
    });
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid admin credentials.");
  }

  const session = await createAdminSession(role);

  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorRole: role,
    targetType: "AdminSession",
    message: "admin_auth_exchange_success",
    meta: {
      role,
      expiresAt: session.expiresAt.toISOString(),
    },
    requestContext,
  });

  return dataResponse({
    token: session.token,
    expiresIn: session.expiresIn,
    role,
  });
});
