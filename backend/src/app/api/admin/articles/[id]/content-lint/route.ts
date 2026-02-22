import { requireRole } from "@/auth";
import { adminArticleIdParamsSchema } from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getArticleBlocksByKeyOrThrow } from "@/lib/content/derivedBuilder";
import { lintUnknownArticleBlocks } from "@/lib/content/lint";
import { prisma } from "@/lib/prisma";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticleContentLintRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withApiHandler<AdminArticleContentLintRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const article = await getArticleBlocksByKeyOrThrow(prisma, id);
    const issues = lintUnknownArticleBlocks(article.blocks);

    return dataResponse({
      slug: article.slug,
      issues,
    });
  },
);

