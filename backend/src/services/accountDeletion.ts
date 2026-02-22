import { type Prisma, type PrismaClient } from "@prisma/client";
import {
  anonymizedEmailForUser,
  executeUserDeletionPlan,
  normalizeDeletionEmail,
} from "@/accountDeletion/deletePlan";
import { prisma } from "@/lib/prisma";
import {
  markAccountDeletionRequestDone,
  markAccountDeletionRequestFailed,
  markAccountDeletionRequestConfirmed,
  normalizeAccountDeletionEmail,
} from "@/repositories/accountDeletionRequests";

type DeletionActor = "system" | "admin" | "user";

type DbClient = PrismaClient | Prisma.TransactionClient;

interface ExecuteAccountDeletionOptions {
  requestId?: string;
  actor?: DeletionActor;
}

interface ExecuteAccountDeletionResult {
  executed: boolean;
  userId?: string;
}

async function writeDeletionAudit(
  db: DbClient,
  input: {
    requestId?: string;
    userId?: string;
    actor: DeletionActor;
    action: string;
    detail?: Prisma.InputJsonValue;
  },
) {
  await db.accountDeletionAudit.create({
    data: {
      requestId: input.requestId,
      userId: input.userId,
      actor: input.actor,
      action: input.action,
      detail: input.detail,
    },
    select: { id: true },
  });
}

export async function findUserIdByEmailNorm(emailNorm: string) {
  const normalized = normalizeAccountDeletionEmail(emailNorm);
  const user = await prisma.user.findFirst({
    where: {
      email: normalized,
      status: {
        not: "deleted",
      },
    },
    select: { id: true },
  });

  return user?.id ?? null;
}

export async function executeAccountDeletionByUserId(
  userId: string,
  opts: ExecuteAccountDeletionOptions = {},
): Promise<ExecuteAccountDeletionResult> {
  const actor = opts.actor ?? "system";
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        status: true,
        deletedAt: true,
      },
    });

    if (!user) {
      if (opts.requestId) {
        await markAccountDeletionRequestFailed(
          opts.requestId,
          "Deletion execution failed: user not found.",
        );
      }
      return { executed: false };
    }

    const previousEmailNorm = user.email ? normalizeAccountDeletionEmail(user.email) : null;
    const anonymizedEmail = anonymizedEmailForUser(userId);

    // Email-based delete tokens must be removed before user/email data is anonymized/deleted.
    if (previousEmailNorm) {
      await tx.magicLinkToken.deleteMany({
        where: {
          email: previousEmailNorm,
        },
      });

      const deletionRequests = await tx.accountDeletionRequest.findMany({
        where: {
          OR: [{ userId }, { emailNorm: previousEmailNorm }],
        },
        select: { id: true },
      });

      const requestIds = deletionRequests.map((request) => request.id);
      if (requestIds.length > 0) {
        await tx.deletionConfirmToken.deleteMany({
          where: {
            requestId: {
              in: requestIds,
            },
          },
        });
      }
    }

    const planResult = await executeUserDeletionPlan(tx, userId);

    if (opts.requestId) {
      await tx.accountDeletionRequest.update({
        where: { id: opts.requestId },
        data: {
          status: "DONE",
          userId: null,
          email: anonymizedEmail,
          emailNorm: normalizeDeletionEmail(anonymizedEmail),
          processedAt: now,
          executedAt: now,
          scheduledAt: null,
          canceledAt: null,
          confirmedAt: now,
          lastError: null,
        },
        select: { id: true },
      });
    }

    await writeDeletionAudit(tx, {
      requestId: opts.requestId,
      actor,
      action: "executed",
      detail: {
        deletedUserId: userId,
        anonymizedEmail: planResult.anonymizedEmail,
      },
    });

    return {
      executed: planResult.deleted,
      userId,
    };
  });
}

export async function executeDeletionForRequest(
  requestId: string,
  opts: { actor?: DeletionActor } = {},
) {
  const actor = opts.actor ?? "system";

  const request = await prisma.accountDeletionRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      emailNorm: true,
      userId: true,
      status: true,
    },
  });

  if (!request) {
    return { ok: false as const, executed: false as const };
  }

  if (request.status === "DONE" || request.status === "REJECTED") {
    return { ok: true as const, executed: false as const };
  }

  await markAccountDeletionRequestConfirmed(requestId);
  await prisma.accountDeletionAudit.create({
    data: {
      requestId,
      userId: request.userId ?? undefined,
      actor,
      action: "confirmed",
    },
    select: { id: true },
  });

  const userId = request.userId ?? (await findUserIdByEmailNorm(request.emailNorm));

  if (!userId) {
    await markAccountDeletionRequestDone(requestId);
    await prisma.accountDeletionAudit.create({
      data: {
        requestId,
        actor,
        action: "confirmed_no_user",
        detail: {
          status: "done_without_user",
        },
      },
      select: { id: true },
    });

    return { ok: true as const, executed: false as const };
  }

  const executed = await executeAccountDeletionByUserId(userId, {
    requestId,
    actor,
  });

  return {
    ok: true as const,
    executed: executed.executed,
    userId,
  };
}
