import { Prisma, type PrismaClient } from "@prisma/client";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { generatePreviewToken, hashPreviewToken } from "@/security/previewToken";

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface PreviewTokenActorContext {
  actorRole?: string | null;
  actorUserId?: string | null;
}

const DEFAULT_TTL_HOURS = 72;

function resolveDefaultTtlMinutes() {
  const raw = process.env.PREVIEW_TOKEN_TTL_HOURS?.trim();
  if (!raw) return DEFAULT_TTL_HOURS * 60;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_TTL_HOURS * 60;
  }
  return parsed * 60;
}

function resolveAppBaseUrl() {
  const configured =
    process.env.PUBLIC_WEB_ORIGIN?.trim() ||
    process.env.APP_BASE_URL?.trim() ||
    process.env.FRONTEND_BASE_URL?.trim() ||
    process.env.WEB_BASE_URL?.trim();
  return configured || "http://localhost:3200";
}

export function buildArticlePreviewUrl(slug: string, token: string) {
  const base = resolveAppBaseUrl().replace(/\/+$/, "");
  return `${base}/preview/articles/${encodeURIComponent(slug)}?token=${encodeURIComponent(token)}`;
}

export async function createPreviewToken(
  db: DbClient,
  input: {
    articleId: string;
    ttlMinutes?: number;
    actor?: PreviewTokenActorContext;
  },
) {
  const ttlMinutes = Math.max(
    1,
    Math.floor(input.ttlMinutes ?? resolveDefaultTtlMinutes()),
  );
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  const token = generatePreviewToken();
  const tokenHash = hashPreviewToken(token);

  await db.articlePreviewToken.updateMany({
    where: {
      articleId: input.articleId,
      revokedAt: null,
      usedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  const created = await db.articlePreviewToken.create({
    data: {
      tokenHash,
      articleId: input.articleId,
      expiresAt,
      actorRole: input.actor?.actorRole ?? null,
      actorUserId: input.actor?.actorUserId ?? null,
    },
    select: {
      tokenHash: true,
      expiresAt: true,
      articleId: true,
    },
  });

  return {
    token,
    tokenHash: created.tokenHash,
    expiresAt: created.expiresAt,
    articleId: created.articleId,
  };
}

export async function verifyPreviewToken(
  db: DbClient,
  input: {
    articleId: string;
    token: string;
  },
) {
  const token = input.token.trim();
  if (!token) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Preview token is required.");
  }

  const tokenHash = hashPreviewToken(token);

  const found = await db.articlePreviewToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      articleId: true,
      expiresAt: true,
      usedAt: true,
      revokedAt: true,
    },
  });

  if (!found || found.articleId !== input.articleId) {
    throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Invalid preview token.");
  }

  if (found.revokedAt) {
    throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Invalid preview token.");
  }

  if (found.expiresAt.getTime() < Date.now()) {
    throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Preview token expired.");
  }

  return found;
}
