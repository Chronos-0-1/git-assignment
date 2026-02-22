import { requireRole } from "@/auth";
import { adminArticleListQuerySchema } from "@/contracts";
import {
  createAdminArticle,
  createAdminArticleBodySchema,
  listAdminArticles,
} from "@/lib/admin-articles";
import { dataResponse, listResponse, withApiHandler } from "@/lib/api-response";
import { validateBody, validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, adminArticleListQuerySchema);
  const { items, pageInfo } = await listAdminArticles(query);
  return listResponse(items, pageInfo);
});

export const POST = withApiHandler(async (request) => {
  const auth = await requireRole(request, ["admin", "editor"]);

  const body = await validateBody(request, createAdminArticleBodySchema);
  const article = await createAdminArticle(body, { actorRole: auth.role });
  return dataResponse(article, { status: 201 });
});
