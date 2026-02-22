import { z } from "zod";
import { getKillSwitches } from "@/lib/appConfig";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import {
  getPersonalizationPreference,
  getPersonalizedRecommendations,
} from "@/repositories/personalization";
import { consumeFixedWindowRateLimit } from "@/security/rateLimit";
import { resolvePersonalizationSubject } from "@/security/subject";
import { validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

const DEFAULT_RECOMMENDATION_LIMIT = 10;
const DEFAULT_RATE_LIMIT = 120;
const DEFAULT_RATE_WINDOW_SECONDS = 60;

const recommendationsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(20).default(DEFAULT_RECOMMENDATION_LIMIT),
  })
  .strict();

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function buildRateLimitIdentifier(request: Request, subjectId: string | null) {
  if (subjectId) {
    return `subject:${subjectId.slice(0, 24)}`;
  }
  return `ip:${getClientIp(request) ?? "unknown"}`;
}

export const GET = withApiHandler(async (request) => {
  const query = validateQuery(request, recommendationsQuerySchema);
  const switches = await getKillSwitches();
  if (switches.personalization) {
    return itemsResponse([]);
  }

  const subject = await resolvePersonalizationSubject(request);
  const rateLimit = await consumeFixedWindowRateLimit({
    namespace: "recommendations",
    identifier: buildRateLimitIdentifier(request, subject?.subjectId ?? null),
    limit: readPositiveInt(process.env.RATE_LIMIT_RECOMMENDATIONS_PER_MINUTE, DEFAULT_RATE_LIMIT),
    windowSeconds: readPositiveInt(
      process.env.RATE_LIMIT_RECOMMENDATIONS_WINDOW_SEC,
      DEFAULT_RATE_WINDOW_SECONDS,
    ),
  });

  if (!rateLimit.allowed || !subject) {
    return itemsResponse([]);
  }

  const preference = await getPersonalizationPreference(subject);
  if (preference.optOut) {
    return itemsResponse([]);
  }

  const { items } = await getPersonalizedRecommendations(subject, query.limit);
  return itemsResponse(items);
});
