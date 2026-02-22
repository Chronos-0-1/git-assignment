import { AuditAction } from "@prisma/client";
import { dataResponse } from "@/lib/api-response";
import { requireCronSecret } from "@/lib/cron";
import { writeAuditLog } from "@/lib/audit";
import { getRequestContext } from "@/lib/requestContext";
import { withRoute } from "@/lib/routeWrapper";
import { readAlertsConfig, runAlertsCron } from "@/ops/alerts";

export const runtime = "nodejs";

export const POST = withRoute(async (request) => {
  const requestContext = getRequestContext(request);

  try {
    requireCronSecret(request);
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "reader",
      targetType: "CronJob",
      message: "cron_alerts_unauthorized",
      meta: { job: "alerts" },
      requestContext,
    });
    throw error;
  }

  const config = readAlertsConfig();
  const result = await runAlertsCron(config);

  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorRole: "system",
    targetType: "CronJob",
    targetId: "alerts",
    message: result.skipped ? "cron_alerts_skipped" : "cron_alerts_run",
    meta: {
      sent: result.sent,
      suppressed: result.suppressed,
      metricsSummary: result.metricsSummary,
      enabled: config.enabled,
    },
    requestContext,
  });

  return dataResponse({
    ok: true,
    skipped: result.skipped,
    sent: result.sent,
    suppressed: result.suppressed,
    metricsSummary: result.metricsSummary,
  });
});
