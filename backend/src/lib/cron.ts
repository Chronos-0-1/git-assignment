import { publishDueScheduledArticles as publishDueScheduledArticlesInternal } from "@/lib/admin-articles";
import { requireCronSecretOrThrow } from "@/security/cronAuth";

export function requireCronSecret(request: Request) {
  // Backward compatibility: keep internal helper signature while delegating to shared security utility.
  // Existing external callers rely on x-cron-secret.
  requireCronSecretOrThrow(request);
}

export async function publishDueScheduledArticles(now = new Date()) {
  return publishDueScheduledArticlesInternal(now, {
    actorRole: "system",
  });
}
