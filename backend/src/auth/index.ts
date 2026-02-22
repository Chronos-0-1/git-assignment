import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import {
  hashToken,
  isAdminSessionToken,
  isSessionToken,
  readBearerToken,
  tokensEqualSafe,
} from "@/auth/token";
import {
  findSessionByAccessTokenHash,
  revokeSession,
  touchSessionLastUsedAtIfNeeded,
  resolveAccessExpiresAt,
} from "@/repositories/sessions";
import {
  findValidAdminSessionByTokenHash as findAdminSessionByHash,
  touchAdminSessionLastSeenAtIfNeeded,
} from "@/repositories/adminSessions";

export type Role = "admin" | "editor" | "reader";

export interface AuthContext {
  role: Role;
  isAuthenticated: boolean;
  authType: "admin_api_key" | "editor_api_key" | "admin_session" | "session" | null;
  user?: {
    id: string;
    email: string | null;
    emailVerified: boolean;
    createdAt: Date;
  };
  session?: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
  failureReason?: "missing_header" | "invalid_scheme" | "invalid_token" | "expired_token";
}

function readConfiguredToken(value: string | undefined) {
  const token = value?.trim();
  return token ? token : undefined;
}

export async function getAuthContext(request: Request): Promise<AuthContext> {
  const bearer = readBearerToken(request);
  if ("failureReason" in bearer) {
    return {
      role: "reader",
      isAuthenticated: false,
      authType: null,
      failureReason: bearer.failureReason,
    };
  }

  const adminApiKey = readConfiguredToken(process.env.ADMIN_API_KEY);
  const editorApiKey = readConfiguredToken(process.env.EDITOR_API_KEY);

  if (tokensEqualSafe(adminApiKey, bearer.token)) {
    return { role: "admin", isAuthenticated: true, authType: "admin_api_key" };
  }

  if (tokensEqualSafe(editorApiKey, bearer.token)) {
    return { role: "editor", isAuthenticated: true, authType: "editor_api_key" };
  }

  if (isAdminSessionToken(bearer.token)) {
    const tokenHash = hashToken(bearer.token);
    const adminSession = await findAdminSessionByHash(tokenHash);
    if (!adminSession) {
      return {
        role: "reader",
        isAuthenticated: false,
        authType: null,
        failureReason: "invalid_token",
      };
    }

    if (adminSession.revokedAt || adminSession.expiresAt.getTime() <= Date.now()) {
      return {
        role: "reader",
        isAuthenticated: false,
        authType: null,
        failureReason: "expired_token",
      };
    }

    const role: Role = adminSession.role === "editor" ? "editor" : "admin";
    void touchAdminSessionLastSeenAtIfNeeded(
      adminSession.id,
      adminSession.lastSeenAt,
    ).catch(() => {});

    return {
      role,
      isAuthenticated: true,
      authType: "admin_session",
    };
  }

  if (!isSessionToken(bearer.token)) {
    return {
      role: "reader",
      isAuthenticated: false,
      authType: null,
      failureReason: "invalid_token",
    };
  }

  const tokenHash = hashToken(bearer.token);
  const session = await findSessionByAccessTokenHash(tokenHash);
  if (!session) {
    return {
      role: "reader",
      isAuthenticated: false,
      authType: null,
      failureReason: "invalid_token",
    };
  }

  if (session.user.deletedAt || session.user.status !== "active") {
    await revokeSession(session.id);
    return {
      role: "reader",
      isAuthenticated: false,
      authType: null,
      failureReason: "invalid_token",
    };
  }

  const accessExpiresAt = resolveAccessExpiresAt(session);
  if (session.revokedAt || accessExpiresAt.getTime() <= Date.now()) {
    return {
      role: "reader",
      isAuthenticated: false,
      authType: null,
      failureReason: "expired_token",
    };
  }

  void touchSessionLastUsedAtIfNeeded(session.id, session.lastUsedAt).catch(() => {});

  return {
    role: "reader",
    isAuthenticated: true,
    authType: "session",
    user: {
      id: session.user.id,
      email: session.user.email,
      emailVerified: session.user.emailVerified,
      createdAt: session.user.createdAt,
    },
    session: {
      id: session.id,
      userId: session.userId,
      expiresAt: accessExpiresAt,
    },
  };
}

export async function requireRole(request: Request, allowedRoles: Role[]) {
  const auth = await getAuthContext(request);

  if (!auth.isAuthenticated) {
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Authentication required. Provide a valid Bearer token.",
    );
  }

  if (!allowedRoles.includes(auth.role)) {
    throw new ApiError(
      API_ERROR_CODE.FORBIDDEN,
      `Forbidden. Allowed roles: ${allowedRoles.join(", ")}`,
    );
  }

  return auth;
}
