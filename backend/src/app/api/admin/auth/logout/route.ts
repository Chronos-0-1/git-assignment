import { AuditAction } from "@prisma/client";
import { revokeAdminSessionByToken } from "@/auth/adminSession";
import { isAdminSessionToken, readBearerToken, tokensEqualSafe } from "@/auth/token";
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
      message: "admin_auth_logout_failed",
      meta: { reason: bearer.failureReason },
      requestContext,
    });
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Authentication required. Provide a valid Bearer token.",
    );
  }

  const adminApiKey = readConfiguredToken(process.env.ADMIN_API_KEY);
  const editorApiKey = readConfiguredToken(process.env.EDITOR_API_KEY);

  if (tokensEqualSafe(adminApiKey, bearer.token) || tokensEqualSafe(editorApiKey, bearer.token)) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: tokensEqualSafe(adminApiKey, bearer.token) ? "admin" : "editor",
      targetType: "AdminSession",
      message: "admin_auth_logout_stateless",
      meta: { mode: "api_key" },
      requestContext,
    });

    return dataResponse({ ok: true });
  }

  if (!isAdminSessionToken(bearer.token)) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "reader",
      targetType: "AdminSession",
      message: "admin_auth_logout_failed",
      meta: { reason: "invalid_admin_session_token" },
      requestContext,
    });
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid admin credentials.");
  }

  const revoked = await revokeAdminSessionByToken(bearer.token);
  if (revoked.count === 0) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "reader",
      targetType: "AdminSession",
      message: "admin_auth_logout_failed",
      meta: { reason: "session_not_found_or_revoked" },
      requestContext,
    });
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid admin credentials.");
  }

  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorRole: "admin",
    targetType: "AdminSession",
    message: "admin_auth_logout_success",
    meta: { mode: "session" },
    requestContext,
  });

  return dataResponse({ ok: true });
});
