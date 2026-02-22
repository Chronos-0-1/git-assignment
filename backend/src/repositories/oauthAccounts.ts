import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const oauthAccountWithUserSelect = {
  id: true,
  provider: true,
  providerUserId: true,
  userId: true,
  email: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      email: true,
      status: true,
      deletedAt: true,
      createdAt: true,
    },
  },
} satisfies Prisma.OAuthAccountSelect;

export type OAuthAccountWithUserRecord = Prisma.OAuthAccountGetPayload<{
  select: typeof oauthAccountWithUserSelect;
}>;

export async function findOAuthAccountByProviderUserId(
  provider: string,
  providerUserId: string,
) {
  return prisma.oAuthAccount.findUnique({
    where: {
      provider_providerUserId: {
        provider,
        providerUserId,
      },
    },
    select: oauthAccountWithUserSelect,
  });
}

export async function createOAuthAccount(input: {
  provider: string;
  providerUserId: string;
  userId: string;
  email?: string | null;
}) {
  return prisma.oAuthAccount.create({
    data: {
      provider: input.provider,
      providerUserId: input.providerUserId,
      userId: input.userId,
      email: input.email ?? null,
    },
    select: oauthAccountWithUserSelect,
  });
}

export async function updateOAuthAccountEmail(
  provider: string,
  providerUserId: string,
  email: string | null,
) {
  return prisma.oAuthAccount.update({
    where: {
      provider_providerUserId: {
        provider,
        providerUserId,
      },
    },
    data: {
      email,
    },
    select: oauthAccountWithUserSelect,
  });
}
