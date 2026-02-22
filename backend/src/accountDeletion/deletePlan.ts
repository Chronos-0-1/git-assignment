import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { toRevenueCatAppUserId } from "@/lib/revenuecat/appUserId";

type TxClient = Prisma.TransactionClient;

export interface AccountDeletionPlanResult {
  deleted: boolean;
  anonymizedEmail: string;
}

export function anonymizedEmailForUser(userId: string) {
  return `deleted+${userId}@example.invalid`;
}

export function normalizeDeletionEmail(email: string) {
  return email.trim().toLowerCase();
}

function resolveAnalyticsSalt() {
  const explicit = process.env.ANALYTICS_SALT?.trim();
  if (explicit) return explicit;

  const personalizationSalt = process.env.PERSONALIZATION_SALT?.trim();
  if (personalizationSalt) return personalizationSalt;

  const rateLimitSalt = process.env.RATE_LIMIT_SALT?.trim();
  if (rateLimitSalt) return rateLimitSalt;

  const piiPepper = process.env.PII_HASH_PEPPER?.trim();
  if (piiPepper) return piiPepper;

  const tokenPepper = process.env.AUTH_TOKEN_PEPPER?.trim();
  if (tokenPepper) return tokenPepper;

  return "dev-analytics-salt";
}

function hashAnalyticsUserId(userId: string) {
  return createHash("sha256")
    .update(`${resolveAnalyticsSalt()}:${userId}`)
    .digest("hex");
}

async function resolveRevenueCatAppUserIds(tx: TxClient, userId: string) {
  const canonical = toRevenueCatAppUserId(userId);
  const aliases = await tx.appUserAlias.findMany({
    where: {
      OR: [{ alias: userId }, { appUserId: canonical }, { appUserId: userId }],
    },
    select: {
      alias: true,
      appUserId: true,
    },
  });

  const values = new Set<string>([userId, canonical]);
  for (const row of aliases) {
    if (row.alias) values.add(row.alias);
    if (row.appUserId) values.add(row.appUserId);
  }

  return Array.from(values);
}

export async function executeUserDeletionPlan(
  tx: TxClient,
  userId: string,
): Promise<AccountDeletionPlanResult> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!user) {
    return {
      deleted: false,
      anonymizedEmail: anonymizedEmailForUser(userId),
    };
  }

  const appUserIds = await resolveRevenueCatAppUserIds(tx, userId);
  const analyticsHash = hashAnalyticsUserId(userId);

  await tx.supportTicket.deleteMany({
    where: { userId },
  });

  await tx.billingEvent.deleteMany({
    where: { userId },
  });

  await tx.pushDevice.deleteMany({
    where: { userId },
  });

  await tx.readingState.deleteMany({
    where: {
      subjectType: "user",
      subjectId: userId,
    },
  });

  await tx.personalizationPreference.deleteMany({
    where: {
      subjectType: "user",
      subjectId: userId,
    },
  });

  await tx.analyticsEvent.deleteMany({
    where: {
      OR: [
        { userId },
        {
          subjectType: "user",
          subjectIdHash: analyticsHash,
        },
      ],
    },
  });

  await tx.subscriptionSyncJob.deleteMany({
    where: {
      OR: [{ userId }, { appUserId: { in: appUserIds } }],
    },
  });

  await tx.subscriptionEntitlement.deleteMany({
    where: {
      appUserId: {
        in: appUserIds,
      },
    },
  });

  await tx.appUserAlias.deleteMany({
    where: {
      OR: [{ alias: userId }, { appUserId: { in: appUserIds } }],
    },
  });

  await tx.entitlementReconcileRun.deleteMany({
    where: {
      targetUserId: userId,
    },
  });

  await tx.user.delete({
    where: { id: userId },
    select: { id: true },
  });

  return {
    deleted: true,
    anonymizedEmail: anonymizedEmailForUser(userId),
  };
}
