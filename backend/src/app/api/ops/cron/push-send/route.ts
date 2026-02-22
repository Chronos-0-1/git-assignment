import { AuditAction } from "@prisma/client";
import { z } from "zod";
import { dataResponse } from "@/lib/api-response";
import { getKillSwitches } from "@/lib/appConfig";
import { requireCronSecret } from "@/lib/cron";
import { writeAuditLog } from "@/lib/audit";
import { getRequestContext } from "@/lib/requestContext";
import { withRoute } from "@/lib/routeWrapper";
import { validateQuery } from "@/lib/validate";
import { sendDuePushCampaignBatch } from "@/services/pushSender";

export const runtime = "nodejs";

const pushSendCronQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(500).optional(),
  })
  .strict();

export const POST = withRoute(async (request) => {
  const requestContext = getRequestContext(request);

  try {
    requireCronSecret(request);
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "reader",
      targetType: "CronJob",
      message: "cron_push_send_unauthorized",
      meta: { job: "push_send" },
      requestContext,
    });
    throw error;
  }

  const query = validateQuery(request, pushSendCronQuerySchema);
  const batchSize = query.limit ?? 250;
  const killSwitches = await getKillSwitches();

  if (killSwitches.pushSend) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "system",
      targetType: "CronJob",
      targetId: "push_send",
      message: "cron_push_send_skipped_kill_switch",
      meta: {
        key: "KILL_PUSH_SEND",
      },
      requestContext,
    });

    return dataResponse({
      ok: true,
      campaignId: null,
      processed: 0,
      succeeded: 0,
      failed: 0,
      done: true,
      skipped: true,
      reason: "KILL_PUSH_SEND",
    });
  }

  const result = await sendDuePushCampaignBatch({
    batchSize,
  });

  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorRole: "system",
    targetType: "CronJob",
    targetId: "push_send",
    message: result.skipped ? "cron_push_send_skipped" : "cron_push_send_run",
    meta: {
      campaignId: result.campaignId,
      processed: result.processed,
      succeeded: result.succeeded,
      failed: result.failed,
      done: result.done,
      skipped: result.skipped,
      batchSize,
    },
    requestContext,
  });

  return dataResponse({
    ok: true,
    campaignId: result.campaignId,
    processed: result.processed,
    succeeded: result.succeeded,
    failed: result.failed,
    done: result.done,
    skipped: result.skipped,
  });
});
