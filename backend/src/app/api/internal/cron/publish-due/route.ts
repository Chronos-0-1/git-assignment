import { publishDueScheduledArticles } from "@/lib/cron";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { requireCronSecretOrThrow } from "@/security/cronAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withApiHandler(async (request) => {
  requireCronSecretOrThrow(request);

  const result = await publishDueScheduledArticles(new Date());
  return dataResponse({
    ok: true,
    processed: result.publishedCount,
  });
});
