import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { requireUser } from "@/auth/user";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";
import { createAccountDeletionRequest } from "@/repositories/accountDeletionRequests";
import { executeAccountDeletionByUserId } from "@/services/accountDeletion";

export const runtime = "nodejs";

const deleteAccountBodySchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(4000)
      .optional(),
  })
  .strict();

function getClientIp(request: Request) {
  const xForwardedFor = request.headers.get("x-forwarded-for")?.trim();
  if (xForwardedFor) {
    return xForwardedFor.split(",")[0]?.trim() ?? undefined;
  }

  const xRealIp = request.headers.get("x-real-ip")?.trim();
  if (xRealIp) {
    return xRealIp;
  }

  return undefined;
}

export const DELETE = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const { user } = await requireUser(request);

  let reason: string | undefined;
  try {
    const body = await validateBody(request, deleteAccountBodySchema);
    reason = body.reason;
  } catch {
    reason = undefined;
  }

  const created = await createAccountDeletionRequest({
    email: user.email ?? `${user.id}@example.invalid`,
    reason,
    via: "IN_APP",
    userId: user.id,
    status: "PROCESSING",
    meta: {
      ip: getClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    },
  });

  await executeAccountDeletionByUserId(user.id, {
    requestId: created.request.id,
    actor: "user",
  });

  await writeAuditLog({
    action: AuditAction.ACCOUNT_DELETE,
    actorUserId: user.id,
    actorRole: "reader",
    targetType: "User",
    targetId: user.id,
    message: "account_delete",
    emailToHash: user.email,
    requestContext,
  });

  return dataResponse({ ok: true });
});
