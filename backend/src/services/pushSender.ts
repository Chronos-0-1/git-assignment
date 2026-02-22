import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { sendPushToDevice } from "@/lib/push";
import type { PushOutboundMessage } from "@/lib/push/types";
import {
  claimNextPushCampaign,
  finalizePushCampaignBatch,
  listPushDevicesForCampaign,
  markPushCampaignFailed,
  type PushCampaignRecord,
} from "@/repositories/pushCampaigns";

const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

interface PushCampaignData {
  type: "article" | "magazine";
  slug: string;
}

export interface PushSendBatchResult {
  ok: true;
  campaignId: string | null;
  processed: number;
  succeeded: number;
  failed: number;
  done: boolean;
  skipped: boolean;
}

interface SendDuePushCampaignBatchInput {
  batchSize: number;
  now?: Date;
}

interface DeviceSendOutcome {
  deviceId: string;
  provider: string;
  ok: boolean;
  errorCode?: string;
  invalidToken: boolean;
}

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function normalizeSlug(value: string) {
  const normalized = value.trim().toLowerCase();
  if (!SLUG_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}

function parseCampaignData(raw: unknown): PushCampaignData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const data = raw as Record<string, unknown>;
  const type = typeof data.type === "string" ? data.type.trim().toLowerCase() : "";
  const slug = typeof data.slug === "string" ? normalizeSlug(data.slug) : null;

  if (!slug) {
    return null;
  }

  if (type !== "article" && type !== "magazine") {
    return null;
  }

  return {
    type,
    slug,
  };
}

function toPushMessage(campaign: PushCampaignRecord): PushOutboundMessage {
  const data = parseCampaignData(campaign.data);
  const payloadData: Record<string, string> = {};

  if (data) {
    payloadData.type = data.type;
    payloadData.slug = data.slug;
    if (data.type === "article") {
      payloadData.articleSlug = data.slug;
    }
    if (data.type === "magazine") {
      payloadData.magazineSlug = data.slug;
    }
  }

  return {
    title: campaign.title,
    body: campaign.body,
    data: Object.keys(payloadData).length > 0 ? payloadData : undefined,
  };
}

function summarizePushError(error: unknown) {
  if (error instanceof ApiError) {
    return `${error.code}:${error.message}`.slice(0, 280);
  }
  if (error instanceof Error) {
    return `${error.name}:${error.message}`.slice(0, 280);
  }
  return "PUSH_SEND_FAILED";
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];

  const safeConcurrency = Math.max(1, Math.min(concurrency, items.length));
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const runners = Array.from({ length: safeConcurrency }, async () => {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= items.length) {
        return;
      }
      results[index] = await worker(items[index]);
    }
  });

  await Promise.all(runners);
  return results;
}

function resolveConcurrency() {
  return readPositiveInt(process.env.PUSH_SEND_CONCURRENCY, 20);
}

function normalizeBatchSize(value: number) {
  if (!Number.isFinite(value)) return 250;
  return Math.min(500, Math.max(1, Math.floor(value)));
}

export async function sendDuePushCampaignBatch(
  input: SendDuePushCampaignBatchInput,
): Promise<PushSendBatchResult> {
  const now = input.now ?? new Date();
  const batchSize = normalizeBatchSize(input.batchSize);

  const campaign = await claimNextPushCampaign(now);
  if (!campaign) {
    return {
      ok: true,
      campaignId: null,
      processed: 0,
      succeeded: 0,
      failed: 0,
      done: true,
      skipped: true,
    };
  }

  try {
    const message = toPushMessage(campaign);
    const devices = await listPushDevicesForCampaign({
      campaign,
      limit: batchSize,
      now,
    });

    if (devices.length === 0) {
      await finalizePushCampaignBatch({
        campaignId: campaign.id,
        sentCount: 0,
        failCount: 0,
        attempts: [],
        invalidDeviceIds: [],
        cursor: null,
        done: true,
      });

      return {
        ok: true,
        campaignId: campaign.id,
        processed: 0,
        succeeded: 0,
        failed: 0,
        done: true,
        skipped: false,
      };
    }

    const outcomes = await runWithConcurrency(
      devices,
      resolveConcurrency(),
      async (device): Promise<DeviceSendOutcome> => {
        const result = await sendPushToDevice(device, message);
        return {
          deviceId: device.id,
          provider: device.provider,
          ok: result.ok,
          errorCode: result.errorCode,
          invalidToken: result.invalidToken === true,
        };
      },
    );

    const sentCount = outcomes.filter((item) => item.ok).length;
    const failCount = outcomes.length - sentCount;
    const invalidDeviceIds = outcomes
      .filter((item) => item.invalidToken)
      .map((item) => item.deviceId);

    const done = outcomes.length < batchSize;
    const nextCursor = done ? null : devices[devices.length - 1]?.id ?? null;

    await finalizePushCampaignBatch({
      campaignId: campaign.id,
      sentCount,
      failCount,
      attempts: outcomes.map((item) => ({
        deviceId: item.deviceId,
        provider: item.provider,
        ok: item.ok,
        errorCode: item.errorCode ?? null,
      })),
      invalidDeviceIds,
      cursor: nextCursor,
      done,
    });

    return {
      ok: true,
      campaignId: campaign.id,
      processed: outcomes.length,
      succeeded: sentCount,
      failed: failCount,
      done,
      skipped: false,
    };
  } catch (error) {
    await markPushCampaignFailed(campaign.id, summarizePushError(error));
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Push send cron failed.");
  }
}
