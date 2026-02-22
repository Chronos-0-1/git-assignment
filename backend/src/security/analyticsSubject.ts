import { createHash } from "node:crypto";
import { getSessionFromRequest } from "@/auth/user/session";
import { readClientId } from "@/security/subject";

export interface AnalyticsSubject {
  subjectType: "user" | "client" | "unknown";
  subjectIdHash: string | null;
  userId: string | null;
}

function resolveAnalyticsSalt() {
  const explicit = process.env.ANALYTICS_SALT?.trim();
  if (explicit) return explicit;

  const personalizationSalt = process.env.PERSONALIZATION_SALT?.trim();
  if (personalizationSalt) return personalizationSalt;

  const rateLimitSalt = process.env.RATE_LIMIT_SALT?.trim();
  if (rateLimitSalt) return rateLimitSalt;

  const piiPepper = process.env.PII_HASH_PEPPER?.trim();
  if (piiPepper) return piiPepper;

  const tokenPepper = process.env.AUTH_TOKEN_PEPPER?.trim();
  if (tokenPepper) return tokenPepper;

  return "dev-analytics-salt";
}

function hashSubjectId(subjectId: string) {
  return createHash("sha256")
    .update(`${resolveAnalyticsSalt()}:${subjectId}`)
    .digest("hex");
}

export async function resolveAnalyticsSubject(request: Request): Promise<AnalyticsSubject> {
  const session = await getSessionFromRequest(request);
  if (session?.user?.id) {
    return {
      subjectType: "user",
      subjectIdHash: hashSubjectId(session.user.id),
      userId: session.user.id,
    };
  }

  const clientId = readClientId(request);
  if (clientId) {
    return {
      subjectType: "client",
      subjectIdHash: hashSubjectId(clientId),
      userId: null,
    };
  }

  return {
    subjectType: "unknown",
    subjectIdHash: null,
    userId: null,
  };
}

