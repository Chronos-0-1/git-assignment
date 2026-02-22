import { z } from "zod";
import { requireUser } from "@/auth/user";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateBody } from "@/lib/validate";
import {
  getUserAnalyticsPreference,
  upsertUserAnalyticsPreference,
} from "@/repositories/analytics";

export const runtime = "nodejs";

const updatePreferencesBodySchema = z
  .object({
    analyticsOptOut: z.boolean(),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const preference = await getUserAnalyticsPreference(user.id);
  return dataResponse(preference);
});

export const PUT = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const body = await validateBody(request, updatePreferencesBodySchema);
  await upsertUserAnalyticsPreference({
    userId: user.id,
    analyticsOptOut: body.analyticsOptOut,
  });
  return dataResponse({ ok: true });
});
