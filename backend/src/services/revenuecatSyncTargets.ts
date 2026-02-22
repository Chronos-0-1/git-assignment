import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import {
  parseUserIdFromRevenueCatAppUserId,
} from "@/repositories/subscriptionSyncJobs";
import { toRevenueCatAppUserId } from "@/services/revenuecatSubscriptionSync";

export interface RevenueCatSyncTargetInput {
  userId?: string | null;
  email?: string | null;
  appUserId?: string | null;
}

export interface RevenueCatSyncTarget {
  userId: string | null;
  appUserId: string;
}

function normalizeString(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function normalizeEmail(value: string | null | undefined) {
  const normalized = normalizeString(value);
  return normalized ? normalized.toLowerCase() : null;
}

async function resolveUserIdFromEmail(email: string) {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
    select: {
      id: true,
      status: true,
      deletedAt: true,
      mergedIntoUserId: true,
    },
  });

  if (!user || user.deletedAt) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }

  if (user.status === "merged" && user.mergedIntoUserId) {
    return ensureUserIsActive(user.mergedIntoUserId);
  }

  if (user.status !== "active") {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }

  return user.id;
}

async function ensureUserIsActive(userId: string) {
  let currentUserId = userId;
  const visited = new Set<string>();

  for (let depth = 0; depth < 8; depth += 1) {
    if (visited.has(currentUserId)) {
      break;
    }
    visited.add(currentUserId);

    const user = await prisma.user.findUnique({
      where: {
        id: currentUserId,
      },
      select: {
        id: true,
        status: true,
        deletedAt: true,
        mergedIntoUserId: true,
      },
    });

    if (!user || user.deletedAt) {
      throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
    }

    if (user.status === "active") {
      return user.id;
    }

    if (user.status === "merged" && user.mergedIntoUserId) {
      currentUserId = user.mergedIntoUserId;
      continue;
    }

    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }

  throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
}

export async function resolveRevenueCatSyncTarget(
  input: RevenueCatSyncTargetInput,
): Promise<RevenueCatSyncTarget> {
  const normalizedUserId = normalizeString(input.userId);
  const normalizedEmail = normalizeEmail(input.email);
  const normalizedAppUserId = normalizeString(input.appUserId);

  let userId = normalizedUserId;

  if (!userId && normalizedEmail) {
    userId = await resolveUserIdFromEmail(normalizedEmail);
  }

  if (userId) {
    userId = await ensureUserIsActive(userId);
  }

  let appUserId = normalizedAppUserId;

  if (!appUserId && userId) {
    appUserId = toRevenueCatAppUserId(userId);
  }

  if (!appUserId) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "One of userId, email, or appUserId is required.",
    );
  }

  if (!userId) {
    userId = parseUserIdFromRevenueCatAppUserId(appUserId);
  }

  return {
    userId,
    appUserId,
  };
}
