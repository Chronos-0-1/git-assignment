import { AccountDeletionRequestStatus } from "@prisma/client";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { requireCronSecretOrThrow } from "@/security/cronAuth";
import { executeDeletionForRequest } from "@/services/accountDeletion";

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

function readBatchSize() {
  const raw = process.env.ACCOUNT_DELETE_BATCH_SIZE?.trim();
  if (!raw) return 20;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 20;
  return Math.max(1, Math.min(200, Math.floor(parsed)));
}

function isAccountDeletionKilled() {
  return parseBooleanFlag(process.env.KILL_ACCOUNT_DELETION, false);
}

function summarizeError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message.slice(0, 240);
  }
  return "Account deletion processing failed.";
}

export const POST = withApiHandler(async (request) => {
  requireCronSecretOrThrow(request);

  if (isAccountDeletionKilled()) {
    return dataResponse({
      ok: true,
      skipped: true,
      reason: "KILL_ACCOUNT_DELETION",
      processed: 0,
      deleted: 0,
      failed: 0,
    });
  }

  const now = new Date();
  const due = await prisma.accountDeletionRequest.findMany({
    where: {
      status: {
        in: [AccountDeletionRequestStatus.REQUESTED, AccountDeletionRequestStatus.PROCESSING],
      },
      OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
    },
    orderBy: [{ requestedAt: "asc" }],
    take: readBatchSize(),
    select: {
      id: true,
    },
  });

  let processed = 0;
  let deleted = 0;
  let failed = 0;

  for (const row of due) {
    processed += 1;
    try {
      const result = await executeDeletionForRequest(row.id, { actor: "system" });
      if (result.ok) {
        deleted += 1;
      } else {
        failed += 1;
      }
    } catch (error) {
      failed += 1;
      await prisma.accountDeletionRequest.update({
        where: { id: row.id },
        data: {
          status: "REJECTED",
          lastError: summarizeError(error),
        },
        select: { id: true },
      });
    }
  }

  return dataResponse({
    ok: true,
    processed,
    deleted,
    failed,
  });
});
