import { prisma } from "@/lib/prisma";

export async function createMagicLinkToken(email: string, tokenHash: string, expiresAt: Date) {
  return prisma.magicLinkToken.create({
    data: {
      email,
      tokenHash,
      expiresAt,
    },
    select: {
      id: true,
      email: true,
      expiresAt: true,
    },
  });
}

export async function consumeMagicLinkToken(tokenHash: string) {
  return prisma.$transaction(async (tx) => {
    const token = await tx.magicLinkToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        email: true,
        usedAt: true,
        expiresAt: true,
      },
    });

    if (!token || token.usedAt || token.expiresAt <= new Date()) {
      return null;
    }

    const updated = await tx.magicLinkToken.updateMany({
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
      email: token.email,
      expiresAt: token.expiresAt,
    };
  });
}
