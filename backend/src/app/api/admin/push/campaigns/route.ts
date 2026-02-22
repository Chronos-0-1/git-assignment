import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, listResponse } from "@/lib/api-response";
import { withRoute } from "@/lib/routeWrapper";
import { validateBody, validateQuery } from "@/lib/validate";
import {
  createPushCampaign,
  listPushCampaigns,
} from "@/repositories/pushCampaigns";

export const runtime = "nodejs";

const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

const campaignDataSchema = z
  .object({
    type: z.enum(["article", "magazine"]),
    slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/i),
  })
  .strict();

const createCampaignBodySchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    body: z.string().trim().min(1).max(240),
    data: campaignDataSchema.optional(),
    audience: z.enum(["all", "signedIn", "premium"]).optional(),
    platform: z.enum(["all", "ios", "android"]).optional(),
    scheduledAt: z.string().trim().min(1).optional(),
  })
  .strict();

const listCampaignsQuerySchema = z
  .object({
    status: z.enum(["scheduled", "sending", "sent", "failed"]).optional(),
    page: z.coerce.number().int().min(1).max(10_000).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

function parseScheduledAt(value: string | undefined) {
  if (!value) {
    return undefined;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. scheduledAt must be ISO date time.");
  }

  return date;
}

function normalizeCampaignData(
  data: z.infer<typeof campaignDataSchema> | undefined,
): { type: "article" | "magazine"; slug: string } | undefined {
  if (!data) return undefined;

  const slug = data.slug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(slug)) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Invalid body. data.slug must match ^[a-z0-9-]{1,80}$.",
    );
  }

  return {
    type: data.type,
    slug,
  };
}

export const POST = withRoute(async (request) => {
  await requireRole(request, ["admin"]);

  const body = await validateBody(request, createCampaignBodySchema);
  const scheduledAt = parseScheduledAt(body.scheduledAt);
  const data = normalizeCampaignData(body.data);

  const campaign = await createPushCampaign({
    title: body.title,
    body: body.body,
    data: data ?? null,
    audience: body.audience ?? "all",
    platform: body.platform ?? "all",
    scheduledAt,
  });

  return dataResponse({
    id: campaign.id,
    status: campaign.status,
    scheduledAt: campaign.scheduledAt.toISOString(),
  });
});

export const GET = withRoute(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const query = validateQuery(request, listCampaignsQuerySchema);
  const result = await listPushCampaigns({
    status: query.status,
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
  });

  return listResponse(result.items, result.pageInfo);
});
