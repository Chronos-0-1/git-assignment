import { Prisma, type PrismaClient } from "@prisma/client";
import { type z } from "zod";
import {
  createIapProductBodySchema,
  iapProductSchema,
  updateIapProductBodySchema,
  type IapProductDTO,
} from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

type DbClient = PrismaClient | Prisma.TransactionClient;

const iapProductSelect = {
  id: true,
  key: true,
  platform: true,
  storeProductId: true,
  productType: true,
  title: true,
  description: true,
  active: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.IapProductSelect;

type IapProductRecord = Prisma.IapProductGetPayload<{
  select: typeof iapProductSelect;
}>;

function mapIapProduct(record: IapProductRecord): IapProductDTO {
  return iapProductSchema.parse({
    id: record.id,
    key: record.key,
    platform: record.platform,
    storeProductId: record.storeProductId,
    productType: record.productType,
    title: record.title,
    description: record.description,
    active: record.active,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  });
}

function normalizeRequiredString(value: string, fieldName: string) {
  const normalized = value.trim();
  if (!normalized) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, `${fieldName} cannot be empty.`);
  }
  return normalized;
}

function normalizeOptionalString(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function isUniqueConstraintError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

async function assertIapProductExists(db: DbClient, id: string) {
  const found = await db.iapProduct.findUnique({
    where: { id },
    select: iapProductSelect,
  });

  if (!found) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `IAP product not found: ${id}`);
  }

  return found;
}

async function assertIapProductKeyAvailable(db: DbClient, key: string, excludeId?: string) {
  const existing = await db.iapProduct.findFirst({
    where: {
      key,
      ...(excludeId
        ? {
            NOT: { id: excludeId },
          }
        : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new ApiError(API_ERROR_CODE.CONFLICT, `IAP product key already exists: ${key}`);
  }
}

async function assertStoreProductAvailable(
  db: DbClient,
  platform: IapProductRecord["platform"],
  storeProductId: string,
  excludeId?: string,
) {
  const existing = await db.iapProduct.findFirst({
    where: {
      platform,
      storeProductId,
      ...(excludeId
        ? {
            NOT: { id: excludeId },
          }
        : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new ApiError(
      API_ERROR_CODE.CONFLICT,
      `Store product already exists for platform ${platform}: ${storeProductId}`,
    );
  }
}

export async function listIapProducts() {
  const rows = await prisma.iapProduct.findMany({
    orderBy: [{ createdAt: "desc" }, { key: "asc" }],
    select: iapProductSelect,
  });

  return rows.map(mapIapProduct);
}

export async function createIapProduct(
  input: z.infer<typeof createIapProductBodySchema>,
) {
  const key = normalizeRequiredString(input.key, "key");
  const storeProductId = normalizeRequiredString(input.storeProductId, "storeProductId");
  const title = normalizeRequiredString(input.title, "title");
  const description = normalizeOptionalString(input.description);

  try {
    const row = await prisma.$transaction(async (tx) => {
      await assertIapProductKeyAvailable(tx, key);
      await assertStoreProductAvailable(tx, input.platform, storeProductId);

      return tx.iapProduct.create({
        data: {
          key,
          platform: input.platform,
          storeProductId,
          productType: input.productType ?? "SUBSCRIPTION",
          title,
          description: description ?? null,
          active: input.active ?? true,
        },
        select: iapProductSelect,
      });
    });

    return mapIapProduct(row);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(API_ERROR_CODE.CONFLICT, "IAP product unique constraint violated.");
    }
    throw error;
  }
}

export async function updateIapProduct(
  id: string,
  input: z.infer<typeof updateIapProductBodySchema>,
) {
  try {
    const row = await prisma.$transaction(async (tx) => {
      const existing = await assertIapProductExists(tx, id);
      const data: Prisma.IapProductUpdateInput = {};

      const nextPlatform = input.platform ?? existing.platform;
      const nextStoreProductId =
        input.storeProductId !== undefined
          ? normalizeRequiredString(input.storeProductId, "storeProductId")
          : existing.storeProductId;

      if (input.key !== undefined) {
        const nextKey = normalizeRequiredString(input.key, "key");
        await assertIapProductKeyAvailable(tx, nextKey, id);
        data.key = nextKey;
      }

      if (
        input.platform !== undefined ||
        input.storeProductId !== undefined
      ) {
        await assertStoreProductAvailable(tx, nextPlatform, nextStoreProductId, id);
      }

      if (input.platform !== undefined) {
        data.platform = input.platform;
      }
      if (input.storeProductId !== undefined) {
        data.storeProductId = nextStoreProductId;
      }
      if (input.productType !== undefined) {
        data.productType = input.productType;
      }
      if (input.title !== undefined) {
        data.title = normalizeRequiredString(input.title, "title");
      }
      if (input.description !== undefined) {
        data.description = input.description === null ? null : normalizeOptionalString(input.description) ?? null;
      }
      if (input.active !== undefined) {
        data.active = input.active;
      }

      const updated = await tx.iapProduct.update({
        where: { id },
        data,
        select: iapProductSelect,
      });

      return updated;
    });

    return mapIapProduct(row);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(API_ERROR_CODE.CONFLICT, "IAP product unique constraint violated.");
    }
    throw error;
  }
}

export async function deleteIapProduct(id: string) {
  await assertIapProductExists(prisma, id);

  await prisma.iapProduct.delete({
    where: { id },
    select: { id: true },
  });

  return { id, deleted: true };
}
