import { publishDueScheduledArticles, requireCronSecret } from "@/lib/cron";
import { dataResponse, withApiHandler } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withApiHandler(async (request) => {
  requireCronSecret(request);

  const result = await publishDueScheduledArticles(new Date());

  return dataResponse(result);
});
