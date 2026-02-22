import { EntitlementStatus, Prisma } from "@prisma/client";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

const authUserSelect = {
  id: true,
  email: true,
  status: true,
  mergedIntoUserId: true,
  emailVerified: true,
  emailVerifiedAt: true,
  passwordHash: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} satisfies Prisma.UserSelect;

export type AuthUserRecord = Prisma.UserGetPayload<{
  select: typeof authUserSelect;
}>;

function isEmailUniqueConstraintError(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }

  if (error.code !== "P2002") {
    return false;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.includes("email");
  }

  if (typeof target === "string") {
    return target.includes("email");
  }

  return false;
}

export async function createUserWithPassword(email: string, passwordHash: string) {
  try {
    return await prisma.user.create({
      data: {
        email,
        status: "active",
        passwordHash,
      },
      select: authUserSelect,
    });
  } catch (error) {
    if (isEmailUniqueConstraintError(error)) {
      throw new ApiError(API_ERROR_CODE.CONFLICT, "Email already exists.");
    }
    throw error;
  }
}

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: authUserSelect,
  });
}

export async function upsertActiveUserByEmail(email: string) {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: authUserSelect,
  });

  if (existing) {
    if (!existing.deletedAt && existing.status === "active") {
      return existing;
    }

    if (!existing.deletedAt && existing.status === "merged" && existing.mergedIntoUserId) {
      const mergedTarget = await prisma.user.findUnique({
        where: { id: existing.mergedIntoUserId },
        select: authUserSelect,
      });
      if (mergedTarget && !mergedTarget.deletedAt && mergedTarget.status === "active") {
        return mergedTarget;
      }
    }

    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Account is unavailable.");
  }

  return prisma.user.create({
    data: {
      email,
      status: "active",
    },
    select: authUserSelect,
  });
}

export async function getUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: authUserSelect,
  });
}

export async function softDeleteUser(userId: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        deletedAt: true,
      },
    });

    if (!existing) {
      throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
    }

    const deletedAt = existing.deletedAt ?? new Date();

    await tx.user.update({
      where: { id: userId },
      data: {
        status: "deleted",
        deletedAt,
      },
      select: { id: true },
    });

    await tx.userSession.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    await tx.userEntitlement.updateMany({
      where: {
        userId,
        status: {
          not: EntitlementStatus.REVOKED,
        },
      },
      data: {
        status: EntitlementStatus.REVOKED,
      },
    });

    return { id: userId, deletedAt };
  });
}
