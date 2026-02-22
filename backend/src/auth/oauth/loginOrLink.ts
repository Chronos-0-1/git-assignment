import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { createSession, hashPassword } from "@/auth/user";
import type { VerifiedOAuthIdentity } from "@/auth/oauth/types";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import {
  createOAuthAccount,
  findOAuthAccountByProviderUserId,
} from "@/repositories/oauthAccounts";
import { createUserWithPassword, findUserByEmail, getUserById } from "@/repositories/users";

interface OAuthNameInput {
  givenName?: string;
  familyName?: string;
}

interface OAuthLoginInput {
  identity: VerifiedOAuthIdentity;
  emailFromClient?: string | null;
  fullName?: OAuthNameInput;
  request: Request;
}

interface OAuthLinkInput {
  userId: string;
  identity: VerifiedOAuthIdentity;
  emailFromClient?: string | null;
}

function normalizeEmail(email: string | null | undefined) {
  const normalized = email?.trim().toLowerCase() ?? "";
  return normalized.length > 0 ? normalized : null;
}

function isOAuthUniqueConstraintError(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }

  if (error.code !== "P2002") {
    return false;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.includes("provider") && target.includes("providerUserId");
  }

  if (typeof target === "string") {
    return target.includes("provider") && target.includes("providerUserId");
  }

  return false;
}

async function createOAuthUser(email: string) {
  const generatedPassword = randomBytes(32).toString("base64url");
  const passwordHash = await hashPassword(generatedPassword);
  return createUserWithPassword(email, passwordHash);
}

async function findExistingLinkedUser(identity: VerifiedOAuthIdentity) {
  const account = await findOAuthAccountByProviderUserId(
    identity.provider,
    identity.providerUserId,
  );

  if (!account) {
    return null;
  }

  if (account.user.deletedAt || account.user.status !== "active") {
    throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Account is not available.");
  }

  return account.user;
}

async function ensureOAuthAccountLinked(input: {
  identity: VerifiedOAuthIdentity;
  userId: string;
  email?: string | null;
}) {
  try {
    await createOAuthAccount({
      provider: input.identity.provider,
      providerUserId: input.identity.providerUserId,
      userId: input.userId,
      email: input.email ?? null,
    });
    return;
  } catch (error) {
    if (!isOAuthUniqueConstraintError(error)) {
      throw error;
    }

    const existing = await findOAuthAccountByProviderUserId(
      input.identity.provider,
      input.identity.providerUserId,
    );

    if (!existing) {
      throw error;
    }

    if (existing.userId !== input.userId) {
      throw new ApiError(
        API_ERROR_CODE.CONFLICT,
        "OAuth account is already linked to another user.",
      );
    }
  }
}

export async function loginOrCreateUserWithOAuth(input: OAuthLoginInput) {
  const linkedUser = await findExistingLinkedUser(input.identity);
  if (linkedUser) {
    const session = await createSession(linkedUser.id, input.request);
    return {
      user: linkedUser,
      ...session,
      linkedByEmail: false,
      created: false,
    };
  }

  const emailFromToken = normalizeEmail(input.identity.email);
  const emailFromClient = normalizeEmail(input.emailFromClient);
  const normalizedEmail = emailFromToken ?? emailFromClient;

  if (!normalizedEmail) {
    throw new ApiError(
      API_ERROR_CODE.NEED_EMAIL,
      "Email is required for first-time OAuth sign-in.",
    );
  }

  let user = await findUserByEmail(normalizedEmail);
  let linkedByEmail = false;
  let created = false;

  if (user) {
    if (user.deletedAt || user.status !== "active") {
      throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Account is not available.");
    }

    if (input.identity.provider === "google" && !input.identity.emailVerified) {
      throw new ApiError(
        API_ERROR_CODE.FORBIDDEN,
        "Google account email must be verified for account linking.",
      );
    }

    linkedByEmail = true;
  } else {
    user = await createOAuthUser(normalizedEmail);
    created = true;
  }

  await ensureOAuthAccountLinked({
    identity: input.identity,
    userId: user.id,
    email: normalizedEmail,
  });

  const session = await createSession(user.id, input.request);
  return {
    user,
    ...session,
    linkedByEmail,
    created,
  };
}

export async function linkOAuthAccountToUser(input: OAuthLinkInput) {
  const user = await getUserById(input.userId);
  if (!user || user.deletedAt || user.status !== "active") {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Authentication required.");
  }

  await ensureOAuthAccountLinked({
    identity: input.identity,
    userId: input.userId,
    email: normalizeEmail(input.identity.email) ?? normalizeEmail(input.emailFromClient),
  });
}
