import { randomBytes } from "node:crypto";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { renderEmailVerificationEmail } from "@/lib/email/templates/emailVerification";
import { hmacSha256 } from "@/lib/hmac";
import { sendMail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";

interface EmailVerificationRequestContext {
  requestId?: string;
  clientIp?: string | null;
  userAgent?: string | null;
}

interface RequestEmailVerificationInput {
  userId: string;
  email: string;
  requestContext?: EmailVerificationRequestContext;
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

function readPositiveInt(raw: string | undefined, fallback: number) {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function resolveVerifyTtlMinutes() {
  return readPositiveInt(process.env.EMAIL_VERIFY_TTL_MINUTES, 30);
}

function resolvePublicAppBaseUrl() {
  const raw =
    process.env.PUBLIC_APP_BASE_URL?.trim() ||
    process.env.AUTH_PUBLIC_ORIGIN?.trim() ||
    process.env.APP_BASE_URL?.trim() ||
    "http://localhost:3200";
  return raw.replace(/\/+$/, "");
}

function generateEmailVerificationToken() {
  return `evt_${randomBytes(32).toString("base64url")}`;
}

function hashEmailVerificationToken(token: string) {
  return hmacSha256(token);
}

export function buildEmailVerificationUrl(token: string) {
  const url = new URL("/verify-email", `${resolvePublicAppBaseUrl()}/`);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function requestEmailVerification(
  input: RequestEmailVerificationInput,
) {
  const email = normalizeEmail(input.email);
  const now = Date.now();
  const ttlMinutes = resolveVerifyTtlMinutes();
  const rawToken = generateEmailVerificationToken();
  const tokenHash = hashEmailVerificationToken(rawToken);
  const expiresAt = new Date(now + ttlMinutes * 60_000);

  const tokenRow = await prisma.emailVerificationToken.create({
    data: {
      userId: input.userId,
      tokenHash,
      expiresAt,
      requestId: input.requestContext?.requestId?.trim() || null,
      ipHash: hashClientIp(input.requestContext?.clientIp),
      userAgent: normalizeUserAgent(input.requestContext?.userAgent),
    },
    select: { id: true },
  });

  const verifyUrl = buildEmailVerificationUrl(rawToken);
  const template = renderEmailVerificationEmail({
    verifyUrl,
    ttlMinutes,
  });

  const mailResult = await sendMail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });

  if (!mailResult.sent) {
    await prisma.emailVerificationToken.deleteMany({
      where: {
        id: tokenRow.id,
        usedAt: null,
      },
    });
    return {
      accepted: true,
      queued: false,
    } as const;
  }

  return {
    accepted: true,
    queued: true,
  } as const;
}

export async function consumeEmailVerificationToken(token: string) {
  const normalizedToken = token.trim();
  if (!normalizedToken) return null;

  const tokenHash = hashEmailVerificationToken(normalizedToken);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        usedAt: true,
        expiresAt: true,
      },
    });

    if (!existing) return null;
    if (existing.usedAt || existing.expiresAt.getTime() <= now.getTime()) {
      return null;
    }

    const consumed = await tx.emailVerificationToken.updateMany({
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

export async function verifyEmailByToken(token: string) {
  const consumed = await consumeEmailVerificationToken(token);
  if (!consumed) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid or expired verification token.");
  }

  const user = await prisma.user.findUnique({
    where: { id: consumed.userId },
    select: {
      id: true,
      email: true,
      status: true,
      deletedAt: true,
      mergedIntoUserId: true,
      emailVerified: true,
    },
  });

  if (!user || user.deletedAt || user.status === "deleted") {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid or expired verification token.");
  }

  if (user.status === "merged" && user.mergedIntoUserId) {
    throw new ApiError(
      API_ERROR_CODE.CONFLICT,
      "This account has been merged. Verify email on the merged account.",
    );
  }

  if (user.emailVerified) {
    return {
      userId: user.id,
      email: user.email,
      changed: false,
    } as const;
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifiedAt: now,
      },
      select: { id: true },
    });

    await tx.emailVerificationToken.updateMany({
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
    changed: true,
  } as const;
}
