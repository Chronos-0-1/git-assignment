import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { requireRole } from "@/auth";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";
import { mergeUsers } from "@/services/adminUserTools";

export const runtime = "nodejs";

const mergeUsersBodySchema = z
  .object({
    sourceUserId: z.string().trim().min(1).max(120),
    targetUserId: z.string().trim().min(1).max(120),
    dryRun: z.boolean().optional(),
  })
  .strict();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const auth = await requireRole(request, ["admin"]);
  const body = await validateBody(request, mergeUsersBodySchema);

  const result = await mergeUsers(body);

  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorUserId: auth.user?.id ?? null,
    actorRole: auth.role,
    targetType: "UserMerge",
    targetId: body.targetUserId,
    message: "admin_user_merge",
    meta: {
      sourceUserId: body.sourceUserId,
      targetUserId: body.targetUserId,
      dryRun: Boolean(body.dryRun),
      merged: result.merged,
      summary: result.summary,
    },
    requestContext,
  });

  return dataResponse({
    ok: true,
    dryRun: result.dryRun,
    merged: result.merged,
    summary: result.summary,
  });
});
