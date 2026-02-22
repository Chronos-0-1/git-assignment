import {
  hashToken,
  isRefreshToken,
  isSessionToken,
  randomToken,
  readBearerToken,
} from "@/auth/token";
import { requireUser as requireUserFromAuth } from "@/auth/requireUser";
import {
  createSession as createSessionRecord,
  findSessionByAccessTokenHash,
  findValidSessionByRefreshTokenHash,
  revokeAllUserSessions as revokeAllUserSessionsByUserId,
  revokeSession as revokeSessionById,
  rotateSessionTokens,
  touchSessionLastUsedAtIfNeeded,
  type SessionRequestMeta,
  type SessionWithUserRecord,
  listUserSessions as listUserSessionsByUserId,
  revokeUserSessionById,
  resolveAccessExpiresAt,
} from "@/repositories/sessions";

interface AuthenticatedSessionContext {
  user: SessionWithUserRecord["user"];
  session: SessionWithUserRecord;
}

function getClientIp(request: Request) {
  const xForwardedFor = request.headers.get("x-forwarded-for")?.trim();
  if (xForwardedFor) {
    return xForwardedFor.split(",")[0]?.trim() ?? undefined;
  }

  const xRealIp = request.headers.get("x-real-ip")?.trim();
  if (xRealIp) {
    return xRealIp;
  }

  return undefined;
}

function getRequestMeta(request: Request): SessionRequestMeta {
  return {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ip: getClientIp(request),
  };
}

function readPositiveInt(value: string | undefined) {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.floor(parsed);
}

function resolveAccessTtlMs() {
  const minutes = readPositiveInt(process.env.AUTH_ACCESS_TTL_MINUTES);
  if (minutes) {
    return minutes * 60 * 1000;
  }

  return 15 * 60 * 1000;
}

function resolveRefreshTtlMs() {
  const refreshDays = readPositiveInt(process.env.AUTH_REFRESH_TTL_DAYS);
  if (refreshDays) {
    return refreshDays * 24 * 60 * 60 * 1000;
  }

  const sessionSeconds = readPositiveInt(process.env.AUTH_SESSION_TTL_SECONDS);
  if (sessionSeconds) {
    return sessionSeconds * 1000;
  }

  const legacySessionSeconds = readPositiveInt(process.env.USER_SESSION_TTL_SECONDS);
  if (legacySessionSeconds) {
    return legacySessionSeconds * 1000;
  }

  const sessionDays = readPositiveInt(process.env.AUTH_SESSION_TTL_DAYS);
  if (sessionDays) {
    return sessionDays * 24 * 60 * 60 * 1000;
  }

  const legacySessionDays = readPositiveInt(process.env.USER_SESSION_TTL_DAYS);
  if (legacySessionDays) {
    return legacySessionDays * 24 * 60 * 60 * 1000;
  }

  return 30 * 24 * 60 * 60 * 1000;
}

function buildSessionExpiryWindow() {
  const now = Date.now();
  const accessExpiresAt = new Date(now + resolveAccessTtlMs());
  const refreshExpiresAt = new Date(now + resolveRefreshTtlMs());
  const expiresIn = Math.max(1, Math.floor((accessExpiresAt.getTime() - now) / 1000));
  return {
    accessExpiresAt,
    refreshExpiresAt,
    expiresIn,
  };
}

function buildSessionTokens() {
  const token = randomToken("sess_");
  const refreshToken = randomToken("rfs_");
  return {
    token,
    refreshToken,
    accessTokenHash: hashToken(token),
    refreshTokenHash: hashToken(refreshToken),
  };
}

export async function createSession(userId: string, request: Request) {
  const meta = getRequestMeta(request);
  const tokens = buildSessionTokens();
  const expiresAt = buildSessionExpiryWindow();
  const session = await createSessionRecord(
    userId,
    {
      accessTokenHash: tokens.accessTokenHash,
      refreshTokenHash: tokens.refreshTokenHash,
    },
    {
      accessExpiresAt: expiresAt.accessExpiresAt,
      refreshExpiresAt: expiresAt.refreshExpiresAt,
    },
    meta,
  );

  return {
    token: tokens.token,
    refreshToken: tokens.refreshToken,
    expiresIn: expiresAt.expiresIn,
    accessExpiresAt: expiresAt.accessExpiresAt,
    session,
  };
}

export async function refreshSession(refreshToken: string) {
  const normalized = refreshToken.trim();
  if (!normalized || !isRefreshToken(normalized)) {
    return null;
  }

  const session = await findValidSessionByRefreshTokenHash(hashToken(normalized));
  if (!session) {
    return null;
  }

  if (session.user.deletedAt || session.user.status !== "active") {
    await revokeSessionById(session.id);
    return null;
  }

  const tokens = buildSessionTokens();
  const expiresAt = buildSessionExpiryWindow();
  const rotated = await rotateSessionTokens(
    session.id,
    {
      accessTokenHash: tokens.accessTokenHash,
      refreshTokenHash: tokens.refreshTokenHash,
    },
    {
      accessExpiresAt: expiresAt.accessExpiresAt,
      refreshExpiresAt: expiresAt.refreshExpiresAt,
    },
  );

  if (rotated.count === 0) {
    return null;
  }

  return {
    token: tokens.token,
    refreshToken: tokens.refreshToken,
    expiresIn: expiresAt.expiresIn,
    accessExpiresAt: expiresAt.accessExpiresAt,
    sessionId: session.id,
    user: session.user,
  };
}

export async function getSessionFromRequest(
  request: Request,
): Promise<AuthenticatedSessionContext | null> {
  const bearer = readBearerToken(request);
  if ("failureReason" in bearer || !isSessionToken(bearer.token)) {
    return null;
  }

  const tokenHash = hashToken(bearer.token);
  const session = await findSessionByAccessTokenHash(tokenHash);
  if (!session) {
    return null;
  }

  if (session.user.deletedAt || session.user.status !== "active") {
    await revokeSessionById(session.id);
    return null;
  }

  const accessExpiresAt = resolveAccessExpiresAt(session);
  if (session.revokedAt || accessExpiresAt.getTime() <= Date.now()) {
    return null;
  }

  void touchSessionLastUsedAtIfNeeded(session.id, session.lastUsedAt).catch(() => {});

  return {
    user: session.user,
    session,
  };
}

export async function requireUser(request: Request) {
  return requireUserFromAuth(request);
}

export async function revokeSession(sessionId: string) {
  await revokeSessionById(sessionId);
}

export async function revokeUserSessionForUser(sessionId: string, userId: string) {
  await revokeUserSessionById(sessionId, userId);
}

export async function revokeAllUserSessions(userId: string, options?: { exceptSessionId?: string }) {
  await revokeAllUserSessionsByUserId(userId, options);
}

export async function listUserSessions(userId: string) {
  return listUserSessionsByUserId(userId);
}
