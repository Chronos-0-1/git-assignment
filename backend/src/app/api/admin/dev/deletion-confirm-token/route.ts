import { z } from "zod";
import { requireRole } from "@/auth";
import { assertNotProduction } from "@/auth/devOnly";
import { hashToken, randomToken } from "@/auth/token";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { createAccountDeletionRequest } from "@/repositories/accountDeletionRequests";
import { createDeletionConfirmToken } from "@/repositories/deletionConfirmTokens";

export const runtime = "nodejs";

const querySchema = z
  .object({
    email: z.string().email().max(320),
    via: z.enum(["WEB", "IN_APP"]).optional(),
  })
  .strict();

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function resolveConfirmTtlMinutes() {
  const raw = process.env.ACCOUNT_DELETION_CONFIRM_TTL_MINUTES?.trim();
  if (!raw) return 60;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 60;
  return Math.floor(parsed);
}

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  assertNotProduction();

  const query = validateQuery(request, querySchema);
  const email = normalizeEmail(query.email);
  const via = query.via ?? "WEB";
  const requestRow = await createAccountDeletionRequest({
    email,
    via,
    status: "REQUESTED",
  });

  const token = randomToken("del_");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + resolveConfirmTtlMinutes() * 60 * 1000);
  await createDeletionConfirmToken(requestRow.request.id, tokenHash, expiresAt);

  return dataResponse({
    token,
    requestId: requestRow.request.id,
    expiresAt: expiresAt.toISOString(),
  });
});
