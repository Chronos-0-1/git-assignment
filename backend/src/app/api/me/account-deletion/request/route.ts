import { AccountDeletionRequestVia } from "@prisma/client";
import { requireUser } from "@/auth/user";
import {
  meAccountDeletionStateSchema,
  requestMyAccountDeletionBodySchema,
} from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { validateBody } from "@/lib/validate";
import { normalizeAccountDeletionEmail } from "@/repositories/accountDeletionRequests";

export const runtime = "nodejs";

function parseBooleanFlag(value: string | undefined, fallback = false) {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return fallback;
  return (
    normalized === "1" ||
    normalized === "true" ||
    normalized === "yes" ||
    normalized === "on"
  );
}

function isAccountDeletionKilled() {
  return parseBooleanFlag(process.env.KILL_ACCOUNT_DELETION, false);
}

function readGraceHours() {
  const raw = process.env.ACCOUNT_DELETE_GRACE_HOURS?.trim();
  if (!raw) return 0;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.max(0, Math.min(24 * 30, Math.floor(parsed)));
}

function readRequestLimitPerDay() {
  const raw = process.env.RATE_LIMIT_ACCOUNT_DELETE_REQUEST_PER_DAY?.trim();
  if (!raw) return 5;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 5;
  return Math.max(1, Math.min(100, Math.floor(parsed)));
}

export const POST = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const body = await validateBody(request, requestMyAccountDeletionBodySchema);

  if (body.confirmText.trim().toUpperCase() !== "DELETE") {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, 'confirmText must be "DELETE".');
  }

  if (isAccountDeletionKilled()) {
    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      "Account deletion is temporarily unavailable.",
    );
  }

  const rate = await consumeRateLimit({
    scope: "me.account_deletion.request",
    keyRaw: user.id,
    limit: readRequestLimitPerDay(),
    windowSeconds: 24 * 60 * 60,
  });
  if (!rate.allowed) {
    throw new ApiError(
      API_ERROR_CODE.TOO_MANY_REQUESTS,
      "Too many account deletion requests. Please retry later.",
      429,
    );
  }

  const now = new Date();
  const scheduledAt = new Date(now.getTime() + readGraceHours() * 60 * 60 * 1000);
  const email = normalizeAccountDeletionEmail(user.email ?? `${user.id}@example.invalid`);
  const reason = body.reason?.trim() ? body.reason.trim() : null;

  const requestRow = await prisma.accountDeletionRequest.upsert({
    where: {
      emailNorm_via: {
        emailNorm: email,
        via: AccountDeletionRequestVia.IN_APP,
      },
    },
    create: {
      email,
      emailNorm: email,
      userId: user.id,
      via: AccountDeletionRequestVia.IN_APP,
      reason,
      status: "REQUESTED",
      requestedAt: now,
      scheduledAt,
    },
    update: {
      email,
      emailNorm: email,
      userId: user.id,
      reason,
      status: "REQUESTED",
      requestedAt: now,
      scheduledAt,
      canceledAt: null,
      processedAt: null,
      executedAt: null,
      confirmedAt: null,
      lastError: null,
    },
    select: {
      id: true,
      status: true,
      requestedAt: true,
      scheduledAt: true,
      processedAt: true,
      reason: true,
    },
  });

  await prisma.accountDeletionAudit.create({
    data: {
      requestId: requestRow.id,
      userId: user.id,
      actor: "user",
      action: "requested_me_api",
      detail: {
        hasReason: Boolean(reason),
      },
    },
    select: { id: true },
  });

  const state = meAccountDeletionStateSchema.parse({
    status: requestRow.status,
    requestedAt: requestRow.requestedAt.toISOString(),
    scheduledAt: requestRow.scheduledAt ? requestRow.scheduledAt.toISOString() : null,
    processedAt: requestRow.processedAt ? requestRow.processedAt.toISOString() : null,
    reason: requestRow.reason,
  });

  return dataResponse(state);
});
