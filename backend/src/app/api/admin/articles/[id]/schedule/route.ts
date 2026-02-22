import { requireRole } from "@/auth";
import {
  adminArticleIdParamsSchema,
  scheduleAdminArticle,
  scheduleArticleBodySchema,
} from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticleScheduleRouteContext {
  params: Promise<{ id: string }>;
}

const handleSchedule = withApiHandler<AdminArticleScheduleRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const body = await validateBody(request, scheduleArticleBodySchema);
    const article = await scheduleAdminArticle(id, body, {
      actorRole: auth.role,
    });

    return dataResponse(article);
  },
);

export const PUT = handleSchedule;
export const POST = handleSchedule;
