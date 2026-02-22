import { z } from "zod";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getKillSwitches } from "@/lib/appConfig";
import {
  getPersonalizationPreference,
  setPersonalizationPreference,
} from "@/repositories/personalization";
import { resolvePersonalizationSubject } from "@/security/subject";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const updatePersonalizationPreferenceBodySchema = z
  .object({
    optOut: z.boolean(),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  const subject = await resolvePersonalizationSubject(request);
  if (!subject) {
    return dataResponse({ optOut: false });
  }

  const preference = await getPersonalizationPreference(subject);
  return dataResponse({
    optOut: preference.optOut,
  });
});

export const POST = withApiHandler(async (request) => {
  const switches = await getKillSwitches();
  if (switches.personalization) {
    return dataResponse({ ok: true });
  }

  const body = await validateBody(request, updatePersonalizationPreferenceBodySchema);
  const subject = await resolvePersonalizationSubject(request);
  if (!subject) {
    return dataResponse({ ok: true });
  }

  await setPersonalizationPreference(subject, body.optOut);
  return dataResponse({ ok: true });
});
