import { dataResponse, withApiHandler } from "@/lib/api-response";
import { cleanupAnalyticsEventsOlderThan } from "@/repositories/analytics";
import { requireCronSecretOrThrow } from "@/security/cronAuth";

export const runtime = "nodejs";

const DEFAULT_RETENTION_DAYS = 30;

function readRetentionDays() {
  const raw = process.env.ANALYTICS_RETENTION_DAYS?.trim();
  if (!raw) return DEFAULT_RETENTION_DAYS;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_RETENTION_DAYS;
  return Math.max(1, Math.min(3650, Math.floor(parsed)));
}

export const POST = withApiHandler(async (request) => {
  requireCronSecretOrThrow(request);

  const retentionDays = readRetentionDays();
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const deleted = await cleanupAnalyticsEventsOlderThan(cutoff);

  return dataResponse({
    ok: true,
    deleted,
  });
});

