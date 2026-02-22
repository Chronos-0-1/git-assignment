import { AuditAction } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/auth";
import { adminArticleIdParamsSchema } from "@/lib/admin-articles";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { rebuildArticleDerivedByKey } from "@/lib/content/derivedBuilder";
import { prisma } from "@/lib/prisma";
import { getRequestContext } from "@/lib/requestContext";
import { resolveRequestId } from "@/lib/request-id";
import { validateAsyncParams, validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const rebuildDerivedBodySchema = z
  .object({
    force: z.boolean().optional(),
  })
  .strict()
  .default({});

interface AdminArticleRebuildDerivedRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminArticleRebuildDerivedRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const body = await validateBody(request, rebuildDerivedBodySchema);

    if (body.force && auth.role !== "admin") {
      throw new ApiError(
        API_ERROR_CODE.FORBIDDEN,
        "Forbidden. force rebuild is admin-only.",
      );
    }

    const result = await rebuildArticleDerivedByKey(prisma, id, {
      force: body.force,
    });

    const requestId = resolveRequestId(request);
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: auth.role,
      targetType: "Article",
      targetId: result.articleId,
      message: "Rebuilt article derived content indexes.",
      meta: {
        slug: result.slug,
        updated: result.updated,
        figuresCount: result.figuresCount,
        force: !!body.force,
      },
      requestContext: getRequestContext(request, requestId),
    });

    return dataResponse({
      ok: true,
      slug: result.slug,
      updated: result.updated,
      figuresCount: result.figuresCount,
      blocksHash: result.blocksHash,
    });
  },
);

