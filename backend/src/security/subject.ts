import { createHash } from "node:crypto";
import { getSessionFromRequest } from "@/auth/user/session";

const CLIENT_ID_PATTERN = /^[a-zA-Z0-9._:-]{8,120}$/;

export type PersonalizationSubject =
  | { subjectType: "user"; subjectId: string }
  | { subjectType: "client"; subjectId: string };

function resolvePersonalizationSalt() {
  const personalizationSalt = process.env.PERSONALIZATION_SALT?.trim();
  if (personalizationSalt) return personalizationSalt;

  const rateLimitSalt = process.env.RATE_LIMIT_SALT?.trim();
  if (rateLimitSalt) return rateLimitSalt;

  const piiPepper = process.env.PII_HASH_PEPPER?.trim();
  if (piiPepper) return piiPepper;

  const tokenPepper = process.env.AUTH_TOKEN_PEPPER?.trim();
  if (tokenPepper) return tokenPepper;

  return "dev-personalization-salt";
}

function normalizeClientId(raw: string | null | undefined) {
  if (!raw) return null;
  const normalized = raw.trim();
  if (!CLIENT_ID_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}

export function hashClientId(clientId: string) {
  return createHash("sha256")
    .update(`${resolvePersonalizationSalt()}:${clientId}`)
    .digest("hex");
}

export function readClientId(request: Request) {
  return normalizeClientId(request.headers.get("x-client-id"));
}

export async function resolvePersonalizationSubject(
  request: Request,
): Promise<PersonalizationSubject | null> {
  const session = await getSessionFromRequest(request);
  if (session?.user?.id) {
    return {
      subjectType: "user",
      subjectId: session.user.id,
    };
  }

  const clientId = readClientId(request);
  if (!clientId) {
    return null;
  }

  return {
    subjectType: "client",
    subjectId: hashClientId(clientId),
  };
}
