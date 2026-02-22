import { prisma } from "@/lib/prisma";

export async function createDeletionConfirmToken(
  requestId: string,
  tokenHash: string,
  expiresAt: Date,
) {
  return prisma.deletionConfirmToken.create({
    data: {
      requestId,
      tokenHash,
      expiresAt,
    },
    select: {
      id: true,
      requestId: true,
      expiresAt: true,
    },
  });
}

export async function consumeDeletionConfirmToken(tokenHash: string) {
  return prisma.$transaction(async (tx) => {
    const token = await tx.deletionConfirmToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        requestId: true,
        usedAt: true,
        expiresAt: true,
      },
    });

    if (!token || token.usedAt || token.expiresAt <= new Date()) {
      return null;
    }

    const updated = await tx.deletionConfirmToken.updateMany({
      where: {
        id: token.id,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        usedAt: new Date(),
      },
    });

    if (updated.count !== 1) {
      return null;
    }

    return {
      id: token.id,
      requestId: token.requestId,
      expiresAt: token.expiresAt,
    };
  });
}

export async function deleteConfirmTokensByRequestId(requestId: string) {
  return prisma.deletionConfirmToken.deleteMany({
    where: { requestId },
  });
}

export async function deleteConfirmTokensByRequestIds(requestIds: string[]) {
  if (requestIds.length === 0) {
    return { count: 0 };
  }

  return prisma.deletionConfirmToken.deleteMany({
    where: { requestId: { in: requestIds } },
  });
}
