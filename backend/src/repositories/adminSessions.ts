import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const adminSessionSelect = {
  id: true,
  tokenHash: true,
  role: true,
  createdAt: true,
  expiresAt: true,
  revokedAt: true,
  lastSeenAt: true,
  updatedAt: true,
} satisfies Prisma.AdminSessionSelect;

export type AdminSessionRecord = Prisma.AdminSessionGetPayload<{
  select: typeof adminSessionSelect;
}>;

export async function createAdminSessionRecord(input: {
  tokenHash: string;
  role: string;
  expiresAt: Date;
}) {
  return prisma.adminSession.create({
    data: {
      tokenHash: input.tokenHash,
      role: input.role,
      expiresAt: input.expiresAt,
      lastSeenAt: new Date(),
    },
    select: adminSessionSelect,
  });
}

export async function findAdminSessionByTokenHash(tokenHash: string) {
  return prisma.adminSession.findUnique({
    where: {
      tokenHash,
    },
    select: adminSessionSelect,
  });
}

export async function findValidAdminSessionByTokenHash(tokenHash: string) {
  const session = await findAdminSessionByTokenHash(tokenHash);
  if (!session) {
    return null;
  }

  if (session.revokedAt) {
    return null;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    return null;
  }

  return session;
}

export async function touchAdminSessionLastSeenAtIfNeeded(
  sessionId: string,
  lastSeenAt: Date | null,
  staleAfterMs = 5 * 60 * 1000,
) {
  if (lastSeenAt && Date.now() - lastSeenAt.getTime() < staleAfterMs) {
    return { count: 0 };
  }

  return prisma.adminSession.updateMany({
    where: {
      id: sessionId,
      revokedAt: null,
      expiresAt: {
        gt: new Date(),
      },
    },
    data: {
      lastSeenAt: new Date(),
    },
  });
}

export async function revokeAdminSessionByTokenHash(tokenHash: string) {
  return prisma.adminSession.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}
