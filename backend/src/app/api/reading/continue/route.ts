import { z } from "zod";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import { getKillSwitches } from "@/lib/appConfig";
import { validateQuery } from "@/lib/validate";
import {
  getPersonalizationPreference,
  listContinueReadingBySubject,
} from "@/repositories/personalization";
import { resolvePersonalizationSubject } from "@/security/subject";

export const runtime = "nodejs";

const continueQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(20).default(10),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  const query = validateQuery(request, continueQuerySchema);
  const switches = await getKillSwitches();

  if (switches.personalization) {
    return itemsResponse([]);
  }

  const subject = await resolvePersonalizationSubject(request);
  if (!subject) {
    return itemsResponse([]);
  }

  const preference = await getPersonalizationPreference(subject);
  if (preference.optOut) {
    return itemsResponse([]);
  }

  const items = await listContinueReadingBySubject(subject, query.limit);
  return itemsResponse(items);
});
