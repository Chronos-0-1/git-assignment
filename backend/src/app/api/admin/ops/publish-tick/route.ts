import { requireRole } from "@/auth";
import { publishDueScheduledArticles } from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request) => {
  const auth = await requireRole(request, ["admin"]);

  const result = await publishDueScheduledArticles(new Date(), {
    actorRole: auth.role,
    actorUserId: auth.user?.id ?? null,
  });

  return dataResponse({
    processed: result.publishedCount,
    now: result.now,
  });
});
