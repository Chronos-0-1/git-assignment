import { EntitlementStatus, Prisma } from "@prisma/client";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

interface SearchAdminUsersInput {
  q: string;
  page: number;
  pageSize: number;
}

interface MergeUsersInput {
  sourceUserId: string;
  targetUserId: string;
  dryRun?: boolean;
}

function normalizeKeyword(q: string) {
  return q.trim();
}

function normalizePagination(value: number, fallback: number, min: number, max: number) {
  if (!Number.isFinite(value)) return fallback;
  const rounded = Math.floor(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

function maskProviderUserId(providerUserId: string) {
  if (providerUserId.length <= 8) {
    return providerUserId;
  }
  return `${providerUserId.slice(0, 4)}...${providerUserId.slice(-4)}`;
}

function statusRank(status: EntitlementStatus) {
  if (status === EntitlementStatus.ACTIVE) return 3;
  if (status === EntitlementStatus.EXPIRED) return 2;
  return 1;
}

function expiresScore(status: EntitlementStatus, value: Date | null) {
  if (!value && status === EntitlementStatus.ACTIVE) {
    return Number.POSITIVE_INFINITY;
  }
  if (!value) return Number.NEGATIVE_INFINITY;
  return value.getTime();
}

function pickBetterEntitlement(
  left: {
    status: EntitlementStatus;
    expiresAt: Date | null;
    sourcePlatform: Prisma.UserEntitlementUncheckedCreateInput["sourcePlatform"];
    sourceRef: string | null;
    startedAt: Date;
  },
  right: {
    status: EntitlementStatus;
    expiresAt: Date | null;
    sourcePlatform: Prisma.UserEntitlementUncheckedCreateInput["sourcePlatform"];
    sourceRef: string | null;
    startedAt: Date;
  },
) {
  const leftRank = statusRank(left.status);
  const rightRank = statusRank(right.status);
  if (leftRank > rightRank) return left;
  if (rightRank > leftRank) return right;

  const leftExpires = expiresScore(left.status, left.expiresAt);
  const rightExpires = expiresScore(right.status, right.expiresAt);
  if (leftExpires > rightExpires) return left;
  if (rightExpires > leftExpires) return right;

  return left.startedAt.getTime() <= right.startedAt.getTime() ? left : right;
}

async function validateMergeUsers(sourceUserId: string, targetUserId: string) {
  if (sourceUserId === targetUserId) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "sourceUserId and targetUserId must differ.");
  }

  const [source, target] = await Promise.all([
    prisma.user.findUnique({
      where: { id: sourceUserId },
      select: {
        id: true,
        status: true,
        deletedAt: true,
        mergedIntoUserId: true,
      },
    }),
    prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        status: true,
        deletedAt: true,
      },
    }),
  ]);

  if (!source) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Source user not found.");
  }
  if (!target) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Target user not found.");
  }

  if (source.deletedAt || source.status === "deleted") {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Source user is deleted.");
  }
  if (target.deletedAt || target.status !== "active") {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Target user must be active.");
  }

  if (source.status === "merged" && source.mergedIntoUserId === target.id) {
    return {
      source,
      target,
      alreadyMerged: true,
    } as const;
  }

  if (source.status === "merged" && source.mergedIntoUserId && source.mergedIntoUserId !== target.id) {
    throw new ApiError(
      API_ERROR_CODE.CONFLICT,
      "Source user is already merged into another user.",
    );
  }

  if (source.status !== "active") {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Source user must be active.");
  }

  return {
    source,
    target,
    alreadyMerged: false,
  } as const;
}

export async function searchAdminUsers(input: SearchAdminUsersInput) {
  const keyword = normalizeKeyword(input.q);
  const page = normalizePagination(input.page, 1, 1, 10_000);
  const pageSize = normalizePagination(input.pageSize, 20, 1, 50);

  const where = keyword
    ? {
        OR: [
          { id: keyword },
          { email: { contains: keyword } },
          { oauthAccounts: { some: { providerUserId: { contains: keyword } } } },
        ],
      }
    : {};

  const [totalItems, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        email: true,
        status: true,
        mergedIntoUserId: true,
        createdAt: true,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const boundedPage = Math.min(page, totalPages);

  return {
    items: rows.map((row) => ({
      id: row.id,
      email: row.email,
      status: row.status,
      mergedIntoUserId: row.mergedIntoUserId,
      createdAt: row.createdAt.toISOString(),
    })),
    pageInfo: {
      page: boundedPage,
      pageSize,
      totalItems,
      totalPages,
      hasNextPage: boundedPage < totalPages,
      hasPreviousPage: boundedPage > 1,
    },
  };
}

export async function getAdminUserDetail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      status: true,
      mergedIntoUserId: true,
      createdAt: true,
      updatedAt: true,
      deletedAt: true,
    },
  });

  if (!user) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }

  const [oauthAccounts, entitlements, sessions, auditLogs] = await Promise.all([
    prisma.oAuthAccount.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }],
      select: {
        id: true,
        provider: true,
        providerUserId: true,
        email: true,
        createdAt: true,
      },
    }),
    prisma.userEntitlement.findMany({
      where: { userId },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        status: true,
        startedAt: true,
        expiresAt: true,
        sourcePlatform: true,
        sourceRef: true,
        updatedAt: true,
        entitlement: {
          select: {
            key: true,
          },
        },
      },
    }),
    prisma.userSession.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }],
      take: 50,
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
        revokedAt: true,
        userAgent: true,
      },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [{ actorUserId: userId }, { targetId: userId }],
      },
      orderBy: [{ createdAt: "desc" }],
      take: 20,
      select: {
        action: true,
        message: true,
        targetType: true,
        requestId: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    user: {
      id: user.id,
      email: user.email,
      status: user.status,
      mergedIntoUserId: user.mergedIntoUserId,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      deletedAt: user.deletedAt ? user.deletedAt.toISOString() : null,
    },
    oauthAccounts: oauthAccounts.map((account) => ({
      id: account.id,
      provider: account.provider,
      providerUserIdMasked: maskProviderUserId(account.providerUserId),
      email: account.email,
      createdAt: account.createdAt.toISOString(),
    })),
    entitlements: entitlements.map((entitlement) => ({
      id: entitlement.id,
      entitlementId: entitlement.entitlement.key,
      status: entitlement.status,
      startedAt: entitlement.startedAt.toISOString(),
      expiresAt: entitlement.expiresAt ? entitlement.expiresAt.toISOString() : null,
      sourcePlatform: entitlement.sourcePlatform,
      sourceRef: entitlement.sourceRef,
      updatedAt: entitlement.updatedAt.toISOString(),
    })),
    sessions: sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      lastSeenAt: session.lastUsedAt ? session.lastUsedAt.toISOString() : null,
      revokedAt: session.revokedAt ? session.revokedAt.toISOString() : null,
      userAgent: session.userAgent,
    })),
    recentAudit: auditLogs.map((log) => ({
      action: log.action,
      message: log.message,
      targetType: log.targetType,
      requestId: log.requestId,
      createdAt: log.createdAt.toISOString(),
    })),
  };
}

export async function mergeUsers(input: MergeUsersInput) {
  const sourceUserId = input.sourceUserId.trim();
  const targetUserId = input.targetUserId.trim();
  const check = await validateMergeUsers(sourceUserId, targetUserId);

  const [sourceOauthAccounts, sourceEntitlements, sourceSessions] = await Promise.all([
    prisma.oAuthAccount.findMany({
      where: { userId: sourceUserId },
      select: { provider: true, providerUserId: true },
    }),
    prisma.userEntitlement.findMany({
      where: { userId: sourceUserId },
      select: {
        id: true,
        entitlementId: true,
        status: true,
        startedAt: true,
        expiresAt: true,
        sourcePlatform: true,
        sourceRef: true,
      },
    }),
    prisma.userSession.count({
      where: { userId: sourceUserId, revokedAt: null },
    }),
  ]);

  const oauthConflictCount = sourceOauthAccounts.length
    ? await prisma.oAuthAccount.count({
        where: {
          userId: targetUserId,
          OR: sourceOauthAccounts.map((account) => ({
            provider: account.provider,
            providerUserId: account.providerUserId,
          })),
        },
      })
    : 0;

  const summary = {
    sourceUserId,
    targetUserId,
    alreadyMerged: check.alreadyMerged,
    oauthAccountsToMove: sourceOauthAccounts.length,
    oauthConflictCount,
    entitlementsToMerge: sourceEntitlements.length,
    sessionsToRevoke: sourceSessions,
  };

  if (input.dryRun || check.alreadyMerged) {
    return {
      dryRun: true,
      merged: false,
      summary,
    };
  }

  if (oauthConflictCount > 0) {
    throw new ApiError(
      API_ERROR_CODE.CONFLICT,
      "OAuth account conflict detected between source and target.",
    );
  }

  const mergedAt = new Date();

  await prisma.$transaction(async (tx) => {
    if (sourceOauthAccounts.length > 0) {
      await tx.oAuthAccount.updateMany({
        where: { userId: sourceUserId },
        data: {
          userId: targetUserId,
        },
      });
    }

    const [sourceRows, targetRows] = await Promise.all([
      tx.userEntitlement.findMany({
        where: { userId: sourceUserId },
        select: {
          id: true,
          entitlementId: true,
          status: true,
          startedAt: true,
          expiresAt: true,
          sourcePlatform: true,
          sourceRef: true,
        },
      }),
      tx.userEntitlement.findMany({
        where: { userId: targetUserId },
        select: {
          id: true,
          entitlementId: true,
          status: true,
          startedAt: true,
          expiresAt: true,
          sourcePlatform: true,
          sourceRef: true,
        },
      }),
    ]);

    const targetByEntitlementId = new Map(targetRows.map((row) => [row.entitlementId, row]));

    for (const sourceRow of sourceRows) {
      const targetRow = targetByEntitlementId.get(sourceRow.entitlementId);
      if (!targetRow) {
        await tx.userEntitlement.update({
          where: {
            id: sourceRow.id,
          },
          data: {
            userId: targetUserId,
          },
          select: { id: true },
        });
        continue;
      }

      const picked = pickBetterEntitlement(
        {
          status: targetRow.status,
          expiresAt: targetRow.expiresAt,
          sourcePlatform: targetRow.sourcePlatform,
          sourceRef: targetRow.sourceRef,
          startedAt: targetRow.startedAt,
        },
        {
          status: sourceRow.status,
          expiresAt: sourceRow.expiresAt,
          sourcePlatform: sourceRow.sourcePlatform,
          sourceRef: sourceRow.sourceRef,
          startedAt: sourceRow.startedAt,
        },
      );

      await tx.userEntitlement.update({
        where: { id: targetRow.id },
        data: {
          status: picked.status,
          expiresAt: picked.expiresAt,
          sourcePlatform: picked.sourcePlatform ?? null,
          sourceRef: picked.sourceRef ?? null,
          startedAt:
            targetRow.startedAt.getTime() <= sourceRow.startedAt.getTime()
              ? targetRow.startedAt
              : sourceRow.startedAt,
        },
        select: { id: true },
      });

      await tx.userEntitlement.delete({
        where: { id: sourceRow.id },
      });
    }

    await tx.userSession.updateMany({
      where: {
        userId: sourceUserId,
        revokedAt: null,
      },
      data: {
        revokedAt: mergedAt,
      },
    });

    await tx.user.update({
      where: { id: sourceUserId },
      data: {
        status: "merged",
        mergedIntoUserId: targetUserId,
      },
      select: { id: true },
    });
  });

  return {
    dryRun: false,
    merged: true,
    summary,
  };
}
