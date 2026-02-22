import { prisma } from "@/lib/prisma";

export async function countMagicLinkRequestsByEmailSince(email: string, since: Date) {
  return prisma.authMagicLinkRequestLog.count({
    where: {
      email,
      createdAt: {
        gte: since,
      },
    },
  });
}

export async function countMagicLinkRequestsByIpHashSince(ipHash: string, since: Date) {
  return prisma.authMagicLinkRequestLog.count({
    where: {
      ipHash,
      createdAt: {
        gte: since,
      },
    },
  });
}

export async function createMagicLinkRequestLog(email: string, ipHash?: string) {
  return prisma.authMagicLinkRequestLog.create({
    data: {
      email,
      ipHash,
    },
    select: {
      id: true,
      createdAt: true,
    },
  });
}
