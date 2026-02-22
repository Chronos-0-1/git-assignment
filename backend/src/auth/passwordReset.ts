import { randomBytes } from "node:crypto";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { renderPasswordResetEmail } from "@/lib/email/templates/passwordReset";
import { hmacSha256 } from "@/lib/hmac";
import { sendMail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/auth/user/password";

interface PasswordResetRequestContext {
  requestId?: string;
  clientIp?: string | null;
  userAgent?: string | null;
}

interface RequestPasswordResetInput {
  email: string;
  requestContext?: PasswordResetRequestContext;
}

interface RequestPasswordResetResult {
  accepted: true;
  queued: boolean;
}

interface ConsumePasswordResetTokenResult {
  userId: string;
  tokenId: string;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizeUserAgent(userAgent: string | null | undefined) {
  const normalized = userAgent?.trim();
  if (!normalized) return null;
  return normalized.slice(0, 200);
}

function hashClientIp(clientIp: string | null | undefined) {
  const normalized = clientIp?.trim();
  if (!normalized || normalized === "unknown") return null;
  return hmacSha256(normalized);
}

function resolvePasswordResetTtlMinutes() {
  const raw = process.env.PASSWORD_RESET_TTL_MINUTES?.trim();
  if (!raw) return 30;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 30;
  return Math.floor(parsed);
}

function resolvePublicAppBaseUrl() {
  const raw =
    process.env.PUBLIC_APP_BASE_URL?.trim() ||
    process.env.AUTH_PUBLIC_ORIGIN?.trim() ||
    process.env.APP_BASE_URL?.trim() ||
    "http://localhost:3200";

  return raw.replace(/\/+$/, "");
}

function generatePasswordResetToken() {
  return `prt_${randomBytes(32).toString("base64url")}`;
}

function hashPasswordResetToken(token: string) {
  return hmacSha256(token);
}

export function buildPasswordResetUrl(token: string) {
  const url = new URL("/reset-password", `${resolvePublicAppBaseUrl()}/`);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function requestPasswordReset(
  input: RequestPasswordResetInput,
): Promise<RequestPasswordResetResult> {
  const email = normalizeEmail(input.email);
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      status: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt || user.status !== "active") {
    return { accepted: true, queued: false };
  }

  const ttlMinutes = resolvePasswordResetTtlMinutes();
  const rawToken = generatePasswordResetToken();
  const tokenHash = hashPasswordResetToken(rawToken);
  const now = Date.now();
  const expiresAt = new Date(now + ttlMinutes * 60_000);

  const tokenRow = await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
      requestId: input.requestContext?.requestId?.trim() || null,
      ipHash: hashClientIp(input.requestContext?.clientIp),
      userAgent: normalizeUserAgent(input.requestContext?.userAgent),
    },
    select: {
      id: true,
    },
  });

  const resetUrl = buildPasswordResetUrl(rawToken);
  const template = renderPasswordResetEmail({
    resetUrl,
    ttlMinutes,
  });

  const mailResult = await sendMail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });

  if (!mailResult.sent) {
    await prisma.passwordResetToken.deleteMany({
      where: {
        id: tokenRow.id,
        usedAt: null,
      },
    });
    return { accepted: true, queued: false };
  }

  return { accepted: true, queued: true };
}

export async function consumePasswordResetToken(
  token: string,
): Promise<ConsumePasswordResetTokenResult | null> {
  const normalizedToken = token.trim();
  if (!normalizedToken) return null;

  const tokenHash = hashPasswordResetToken(normalizedToken);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        usedAt: true,
        expiresAt: true,
      },
    });

    if (!existing) {
      return null;
    }

    if (existing.usedAt || existing.expiresAt.getTime() <= now.getTime()) {
      return null;
    }

    const consumed = await tx.passwordResetToken.updateMany({
      where: {
        id: existing.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    if (consumed.count === 0) {
      return null;
    }

    return {
      userId: existing.userId,
      tokenId: existing.id,
    };
  });
}

export async function resetPasswordByToken(token: string, newPassword: string) {
  const consumed = await consumePasswordResetToken(token);
  if (!consumed) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid or expired reset token.");
  }

  const user = await prisma.user.findUnique({
    where: { id: consumed.userId },
    select: {
      id: true,
      email: true,
      status: true,
      deletedAt: true,
      mergedIntoUserId: true,
    },
  });

  if (!user || user.deletedAt || user.status === "deleted") {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid or expired reset token.");
  }

  if (user.status === "merged" && user.mergedIntoUserId) {
    throw new ApiError(
      API_ERROR_CODE.CONFLICT,
      "This account has been merged. Reset password on the merged account.",
    );
  }

  const passwordHash = await hashPassword(newPassword);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
      },
      select: { id: true },
    });

    await tx.userSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });

    await tx.passwordResetToken.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });
  });

  return {
    userId: user.id,
    email: user.email,
  };
}

export async function changePassword(
  input: {
    userId: string;
    currentPassword: string;
    newPassword: string;
    keepSessionId?: string | null;
  },
) {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: {
      id: true,
      email: true,
      status: true,
      deletedAt: true,
      passwordHash: true,
    },
  });

  if (!user || user.deletedAt || user.status !== "active" || !user.passwordHash) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid current password.");
  }

  const matched = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!matched) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid current password.");
  }

  const nextPasswordHash = await hashPassword(input.newPassword);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash: nextPasswordHash,
      },
      select: { id: true },
    });

    await tx.userSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(input.keepSessionId
          ? {
              id: {
                not: input.keepSessionId,
              },
            }
          : {}),
      },
      data: {
        revokedAt: now,
      },
    });
  });

  return {
    userId: user.id,
    email: user.email,
  };
}
