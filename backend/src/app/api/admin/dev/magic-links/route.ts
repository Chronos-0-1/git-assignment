import { z } from "zod";
import { requireRole } from "@/auth";
import { assertNotProduction } from "@/auth/devOnly";
import { hashToken, randomToken } from "@/auth/token";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { createMagicLinkToken } from "@/repositories/magicLinkTokens";

export const runtime = "nodejs";

const magicLinkDevQuerySchema = z.object({
  email: z.string().email().max(320),
});

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function resolveMagicLinkTtlMinutes() {
  const raw = process.env.AUTH_MAGICLINK_TTL_MINUTES?.trim();
  if (!raw) return 15;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 15;
  }
  return Math.floor(parsed);
}

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  assertNotProduction();

  const query = validateQuery(request, magicLinkDevQuerySchema);
  const email = normalizeEmail(query.email);
  const token = randomToken("ml_");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + resolveMagicLinkTtlMinutes() * 60 * 1000);
  await createMagicLinkToken(email, tokenHash, expiresAt);

  return dataResponse({
    token,
    expiresAt: expiresAt.toISOString(),
  });
});
