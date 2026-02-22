import { Prisma } from "@prisma/client";
import { hmacSha256 } from "@/lib/hmac";
import { prisma } from "@/lib/prisma";

export interface SessionRequestMeta {
  userAgent?: string;
  ip?: string;
}

const sessionWithUserSelect = {
  id: true,
  userId: true,
  tokenHash: true,
  accessTokenHash: true,
  accessExpiresAt: true,
  refreshTokenHash: true,
  refreshExpiresAt: true,
  createdAt: true,
  expiresAt: true,
  revokedAt: true,
  lastUsedAt: true,
  userAgent: true,
  ip: true,
  ipHash: true,
  user: {
    select: {
      id: true,
      email: true,
      emailVerified: true,
      createdAt: true,
      status: true,
      deletedAt: true,
    },
  },
} satisfies Prisma.UserSessionSelect;

const userSessionSummarySelect = {
  id: true,
  createdAt: true,
  lastUsedAt: true,
  userAgent: true,
} satisfies Prisma.UserSessionSelect;

export type SessionWithUserRecord = Prisma.UserSessionGetPayload<{
  select: typeof sessionWithUserSelect;
}>;

export type UserSessionSummaryRecord = Prisma.UserSessionGetPayload<{
  select: typeof userSessionSummarySelect;
}>;

function normalizeUserAgent(userAgent: string | undefined) {
  const trimmed = userAgent?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 200);
}

function hashIp(ip: string | undefined) {
  const trimmed = ip?.trim();
  if (!trimmed) return null;
  return hmacSha256(trimmed);
}

export function resolveAccessExpiresAt(session: {
  accessExpiresAt: Date | null;
  expiresAt: Date;
}) {
  return session.accessExpiresAt ?? session.expiresAt;
}

export async function createSession(
  userId: string,
  tokens: {
    accessTokenHash: string;
    refreshTokenHash: string;
  },
  expiresAt: {
    accessExpiresAt: Date;
    refreshExpiresAt: Date;
  },
  meta: SessionRequestMeta,
) {
  return prisma.userSession.create({
    data: {
      userId,
      tokenHash: tokens.accessTokenHash,
      accessTokenHash: tokens.accessTokenHash,
      refreshTokenHash: tokens.refreshTokenHash,
      expiresAt: expiresAt.accessExpiresAt,
      accessExpiresAt: expiresAt.accessExpiresAt,
      refreshExpiresAt: expiresAt.refreshExpiresAt,
      lastUsedAt: new Date(),
      userAgent: normalizeUserAgent(meta.userAgent),
      ip: null,
      ipHash: hashIp(meta.ip),
    },
    select: sessionWithUserSelect,
  });
}

export async function findSessionByAccessTokenHash(tokenHash: string) {
  return prisma.userSession.findFirst({
    where: {
      OR: [
        { accessTokenHash: tokenHash },
        { tokenHash },
      ],
    },
    select: sessionWithUserSelect,
  });
}

export async function findValidSessionByTokenHash(tokenHash: string) {
  const session = await findSessionByAccessTokenHash(tokenHash);
  if (!session || session.revokedAt) {
    return null;
  }

  const accessExpiresAt = resolveAccessExpiresAt(session);
  if (accessExpiresAt.getTime() <= Date.now()) {
    return null;
  }

  return session;
}

export async function findValidSessionByRefreshTokenHash(refreshTokenHash: string) {
  const session = await prisma.userSession.findUnique({
    where: {
      refreshTokenHash,
    },
    select: sessionWithUserSelect,
  });

  if (!session || session.revokedAt || !session.refreshExpiresAt) {
    return null;
  }

  if (session.refreshExpiresAt.getTime() <= Date.now()) {
    return null;
  }

  return session;
}

export async function rotateSessionTokens(
  sessionId: string,
  tokens: {
    accessTokenHash: string;
    refreshTokenHash: string;
  },
  expiresAt: {
    accessExpiresAt: Date;
    refreshExpiresAt: Date;
  },
) {
  return prisma.userSession.updateMany({
    where: {
      id: sessionId,
      revokedAt: null,
    },
    data: {
      tokenHash: tokens.accessTokenHash,
      accessTokenHash: tokens.accessTokenHash,
      refreshTokenHash: tokens.refreshTokenHash,
      expiresAt: expiresAt.accessExpiresAt,
      accessExpiresAt: expiresAt.accessExpiresAt,
      refreshExpiresAt: expiresAt.refreshExpiresAt,
      lastUsedAt: new Date(),
    },
  });
}

export async function touchSessionLastUsedAt(sessionId: string) {
  return prisma.userSession.updateMany({
    where: {
      id: sessionId,
      revokedAt: null,
    },
    data: {
      lastUsedAt: new Date(),
    },
  });
}

export async function touchSessionLastUsedAtIfNeeded(
  sessionId: string,
  lastUsedAt: Date | null,
  staleAfterMs = 10 * 60 * 1000,
) {
  if (lastUsedAt && Date.now() - lastUsedAt.getTime() < staleAfterMs) {
    return { count: 0 };
  }

  return touchSessionLastUsedAt(sessionId);
}

export async function listUserSessions(userId: string) {
  return prisma.userSession.findMany({
    where: {
      userId,
      revokedAt: null,
      OR: [
        {
          refreshExpiresAt: {
            gt: new Date(),
          },
        },
        {
          expiresAt: {
            gt: new Date(),
          },
        },
      ],
    },
    orderBy: {
      createdAt: "desc",
    },
    select: userSessionSummarySelect,
  });
}

export async function revokeSession(sessionId: string) {
  return prisma.userSession.updateMany({
    where: {
      id: sessionId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function revokeUserSessionById(sessionId: string, userId: string) {
  return prisma.userSession.updateMany({
    where: {
      id: sessionId,
      userId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function revokeAllUserSessions(userId: string, options?: { exceptSessionId?: string }) {
  return prisma.userSession.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(options?.exceptSessionId
        ? {
            id: {
              not: options.exceptSessionId,
            },
          }
        : {}),
    },
    data: {
      revokedAt: new Date(),
    },
  });
}
