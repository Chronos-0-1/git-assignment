import { Prisma } from "@prisma/client";
import { hmacSha256 } from "@/lib/hmac";
import { prisma } from "@/lib/prisma";

const pushDeviceSelect = {
  id: true,
  provider: true,
  platform: true,
  token: true,
  tokenHash: true,
  userId: true,
  appVersion: true,
  locale: true,
  lastSeenAt: true,
  revokedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PushDeviceSelect;

export type PushDeviceRecord = Prisma.PushDeviceGetPayload<{
  select: typeof pushDeviceSelect;
}>;

export type PushProvider = "fcm" | "apns";
export type PushPlatform = "android" | "ios";

export interface UpsertPushDeviceInput {
  provider: PushProvider;
  platform: PushPlatform;
  token: string;
  userId?: string | null;
  appVersion?: string | null;
  locale?: string | null;
}

export interface RevokePushDeviceInput {
  provider: PushProvider;
  token: string;
}

function normalizeOptional(value: string | null | undefined, max = 120) {
  if (!value) return null;
  const normalized = value.trim();
  if (!normalized) return null;
  return normalized.slice(0, max);
}

function normalizeProvider(provider: string) {
  return provider.trim().toLowerCase() as PushProvider;
}

function normalizePlatform(platform: string) {
  return platform.trim().toLowerCase() as PushPlatform;
}

export async function upsertPushDevice(input: UpsertPushDeviceInput): Promise<PushDeviceRecord> {
  const provider = normalizeProvider(input.provider);
  const platform = normalizePlatform(input.platform);
  const token = input.token.trim();
  const tokenHash = hmacSha256(token);
  const now = new Date();

  const existing = await prisma.pushDevice.findUnique({
    where: {
      provider_token: {
        provider,
        token,
      },
    },
    select: {
      userId: true,
    },
  });

  const linkedUserId = normalizeOptional(input.userId, 64) ?? existing?.userId ?? null;

  return prisma.pushDevice.upsert({
    where: {
      provider_token: {
        provider,
        token,
      },
    },
    create: {
      provider,
      platform,
      token,
      tokenHash,
      userId: linkedUserId,
      appVersion: normalizeOptional(input.appVersion, 40),
      locale: normalizeOptional(input.locale, 24),
      lastSeenAt: now,
      revokedAt: null,
    },
    update: {
      platform,
      tokenHash,
      userId: linkedUserId,
      appVersion: normalizeOptional(input.appVersion, 40),
      locale: normalizeOptional(input.locale, 24),
      lastSeenAt: now,
      revokedAt: null,
    },
    select: pushDeviceSelect,
  });
}

export async function revokePushDevice(input: RevokePushDeviceInput): Promise<{ ok: true }> {
  const provider = normalizeProvider(input.provider);
  const token = input.token.trim();

  await prisma.pushDevice.updateMany({
    where: {
      provider,
      token,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  return { ok: true };
}
