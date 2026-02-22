import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { ApiPageInfo } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/auth";

const EXPERIMENT_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]{0,79}$/;
const CLIENT_ID_PATTERN = /^[a-zA-Z0-9._:-]{8,120}$/;

export const experimentEnvSchema = z.enum(["staging", "production"]);
export const experimentStatusSchema = z.enum(["draft", "running", "paused", "ended"]);
export const experimentKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(EXPERIMENT_KEY_PATTERN);

export const experimentVariantSchema = z
  .object({
    id: z.string().trim().min(1).max(20),
    weight: z.coerce.number().int().min(0).max(100),
    config: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

export const experimentVariantsSchema = z
  .array(experimentVariantSchema)
  .min(1)
  .max(8)
  .superRefine((variants, ctx) => {
    const totalWeight = variants.reduce((sum, variant) => sum + variant.weight, 0);
    if (totalWeight !== 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "variants weight sum must be exactly 100.",
      });
    }

    const ids = new Set<string>();
    for (const variant of variants) {
      const id = variant.id.trim();
      if (ids.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `duplicate variant id: ${id}`,
        });
      }
      ids.add(id);
    }
  });

export type ExperimentEnv = z.infer<typeof experimentEnvSchema>;
export type ExperimentStatus = z.infer<typeof experimentStatusSchema>;
export type ExperimentVariant = z.infer<typeof experimentVariantSchema>;

export interface ExperimentAssignmentSubject {
  subjectType: "user" | "client";
  subjectId: string;
}

const experimentListSelect = {
  id: true,
  env: true,
  key: true,
  status: true,
  description: true,
  variants: true,
  startedAt: true,
  endedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ExperimentSelect;

const runningExperimentSelect = {
  id: true,
  key: true,
  variants: true,
} satisfies Prisma.ExperimentSelect;

function resolveExperimentSalt() {
  const explicit = process.env.EXPERIMENT_SALT?.trim();
  if (explicit) return explicit;

  const fallback = process.env.RATE_LIMIT_SALT?.trim();
  if (fallback) return fallback;

  return "dev-experiment-salt";
}

function normalizeClientId(raw: string | null | undefined) {
  if (!raw) return null;
  const normalized = raw.trim();
  if (!CLIENT_ID_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}

function normalizeExperimentKey(value: string) {
  return value.trim().toLowerCase();
}

function parseExperimentVariants(value: unknown): ExperimentVariant[] {
  const parsed = experimentVariantsSchema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid experiment variants payload.");
  }
  return parsed.data;
}

function parseStoredVariants(value: unknown): ExperimentVariant[] | null {
  const parsed = experimentVariantsSchema.safeParse(value);
  if (!parsed.success) {
    return null;
  }
  return parsed.data;
}

function toPageInfo(page: number, pageSize: number, totalItems: number): ApiPageInfo {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: safePage < totalPages,
    hasPreviousPage: safePage > 1,
  };
}

function toBucketValue(input: {
  env: string;
  experimentKey: string;
  subjectType: string;
  subjectId: string;
}) {
  const hash = createHash("sha256")
    .update(`${input.env}:${input.experimentKey}:${input.subjectType}:${input.subjectId}:${resolveExperimentSalt()}`)
    .digest("hex");
  const numeric = Number.parseInt(hash.slice(0, 8), 16);
  return numeric % 10000;
}

function chooseVariantId(input: {
  env: string;
  experimentKey: string;
  subjectType: string;
  subjectId: string;
  variants: ExperimentVariant[];
}) {
  const bucket = toBucketValue(input);
  let cumulative = 0;

  for (const variant of input.variants) {
    cumulative += variant.weight * 100;
    if (bucket < cumulative) {
      return variant.id;
    }
  }

  return input.variants[input.variants.length - 1]?.id ?? "control";
}

function buildFallbackClientId(request: Request) {
  const ip = getClientIp(request) ?? "0.0.0.0";
  const userAgent = request.headers.get("user-agent")?.trim().slice(0, 200) ?? "unknown";
  const hashed = createHash("sha256")
    .update(`${resolveExperimentSalt()}:${ip}:${userAgent}`)
    .digest("hex")
    .slice(0, 32);
  return `anon_${hashed}`;
}

export async function resolveExperimentSubject(
  request: Request,
): Promise<ExperimentAssignmentSubject> {
  const auth = await getAuthContext(request);
  if (auth.isAuthenticated && auth.authType === "session" && auth.user?.id) {
    return {
      subjectType: "user",
      subjectId: auth.user.id,
    };
  }

  const clientId = normalizeClientId(request.headers.get("x-client-id"));
  if (clientId) {
    return {
      subjectType: "client",
      subjectId: clientId,
    };
  }

  return {
    subjectType: "client",
    subjectId: buildFallbackClientId(request),
  };
}

export function resolveRuntimeExperimentEnv(): ExperimentEnv {
  const raw =
    process.env.APP_ENV?.trim().toLowerCase() ??
    process.env.OTEL_ENVIRONMENT?.trim().toLowerCase() ??
    process.env.NODE_ENV?.trim().toLowerCase() ??
    "development";

  if (raw === "production") {
    return "production";
  }

  return "staging";
}

async function upsertAssignment(input: {
  env: ExperimentEnv;
  experimentKey: string;
  subjectType: "user" | "client";
  subjectId: string;
  variantId: string;
}) {
  return prisma.experimentAssignment.upsert({
    where: {
      env_experimentKey_subjectType_subjectId: {
        env: input.env,
        experimentKey: input.experimentKey,
        subjectType: input.subjectType,
        subjectId: input.subjectId,
      },
    },
    create: {
      env: input.env,
      experimentKey: input.experimentKey,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      variantId: input.variantId,
    },
    update: {
      variantId: input.variantId,
      assignedAt: new Date(),
    },
    select: {
      variantId: true,
    },
  });
}

export interface PublicExperimentDecision {
  experiments: Record<string, { variant: string; config: Record<string, unknown> }>;
}

export async function getPublicExperimentDecisions(input: {
  env: ExperimentEnv;
  subject: ExperimentAssignmentSubject;
}): Promise<PublicExperimentDecision> {
  const runningExperiments = await prisma.experiment.findMany({
    where: {
      env: input.env,
      status: "running",
    },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    select: runningExperimentSelect,
  });

  if (runningExperiments.length === 0) {
    return { experiments: {} };
  }

  const experimentKeys = runningExperiments.map((experiment) => experiment.key);
  const existingAssignments = await prisma.experimentAssignment.findMany({
    where: {
      env: input.env,
      subjectType: input.subject.subjectType,
      subjectId: input.subject.subjectId,
      experimentKey: {
        in: experimentKeys,
      },
    },
    select: {
      experimentKey: true,
      variantId: true,
    },
  });

  const assignmentByKey = new Map(
    existingAssignments.map((assignment) => [assignment.experimentKey, assignment.variantId]),
  );

  const experiments: Record<string, { variant: string; config: Record<string, unknown> }> = {};

  for (const experiment of runningExperiments) {
    const variants = parseStoredVariants(experiment.variants);
    if (!variants || variants.length === 0) {
      continue;
    }

    let variantId = assignmentByKey.get(experiment.key) ?? null;
    let selectedVariant = variantId
      ? variants.find((variant) => variant.id === variantId) ?? null
      : null;

    if (!selectedVariant) {
      variantId = chooseVariantId({
        env: input.env,
        experimentKey: experiment.key,
        subjectType: input.subject.subjectType,
        subjectId: input.subject.subjectId,
        variants,
      });

      const assignment = await upsertAssignment({
        env: input.env,
        experimentKey: experiment.key,
        subjectType: input.subject.subjectType,
        subjectId: input.subject.subjectId,
        variantId,
      });

      variantId = assignment.variantId;
      selectedVariant = variants.find((variant) => variant.id === variantId) ?? variants[0] ?? null;
    }

    if (!selectedVariant) {
      continue;
    }

    experiments[experiment.key] = {
      variant: selectedVariant.id,
      config: selectedVariant.config,
    };
  }

  return {
    experiments,
  };
}

export interface AdminExperimentListItem {
  id: string;
  env: ExperimentEnv;
  key: string;
  status: ExperimentStatus;
  description: string | null;
  variants: ExperimentVariant[];
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListAdminExperimentsInput {
  env?: ExperimentEnv;
  status?: ExperimentStatus;
  page: number;
  pageSize: number;
}

export interface ListAdminExperimentsResult {
  items: AdminExperimentListItem[];
  pageInfo: ApiPageInfo;
}

function mapAdminExperimentRow(
  row: Prisma.ExperimentGetPayload<{ select: typeof experimentListSelect }>,
): AdminExperimentListItem {
  const variants = parseStoredVariants(row.variants) ?? [];
  return {
    id: row.id,
    env: experimentEnvSchema.parse(row.env),
    key: row.key,
    status: experimentStatusSchema.parse(row.status),
    description: row.description,
    variants,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listAdminExperiments(
  input: ListAdminExperimentsInput,
): Promise<ListAdminExperimentsResult> {
  const page = Math.max(1, Math.floor(input.page));
  const pageSize = Math.max(1, Math.min(100, Math.floor(input.pageSize)));

  const where: Prisma.ExperimentWhereInput = {
    ...(input.env ? { env: input.env } : {}),
    ...(input.status ? { status: input.status } : {}),
  };

  const [totalItems, rows] = await Promise.all([
    prisma.experiment.count({ where }),
    prisma.experiment.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      select: experimentListSelect,
    }),
  ]);

  return {
    items: rows.map(mapAdminExperimentRow),
    pageInfo: toPageInfo(page, pageSize, totalItems),
  };
}

export interface CreateAdminExperimentInput {
  env: ExperimentEnv;
  key: string;
  status: ExperimentStatus;
  description?: string | null;
  variants: ExperimentVariant[];
}

export async function createAdminExperiment(input: CreateAdminExperimentInput) {
  const normalizedKey = normalizeExperimentKey(input.key);
  const variants = parseExperimentVariants(input.variants);
  const now = new Date();

  const created = await prisma.experiment.create({
    data: {
      env: input.env,
      key: normalizedKey,
      status: input.status,
      description: input.description?.trim() || null,
      variants: variants as Prisma.InputJsonValue,
      startedAt: input.status === "running" ? now : null,
      endedAt: input.status === "ended" ? now : null,
    },
    select: experimentListSelect,
  });

  return mapAdminExperimentRow(created);
}

export interface UpdateAdminExperimentInput {
  id: string;
  status?: ExperimentStatus;
  description?: string | null;
  variants?: ExperimentVariant[];
}

export async function updateAdminExperiment(input: UpdateAdminExperimentInput) {
  const existing = await prisma.experiment.findUnique({
    where: { id: input.id },
    select: {
      id: true,
      status: true,
      startedAt: true,
      endedAt: true,
    },
  });

  if (!existing) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Experiment not found.");
  }

  const nextStatus = input.status ?? experimentStatusSchema.parse(existing.status);
  const now = new Date();

  const data: Prisma.ExperimentUpdateInput = {
    ...(input.status ? { status: input.status } : {}),
    ...(input.description !== undefined
      ? { description: input.description?.trim() || null }
      : {}),
    ...(input.variants
      ? { variants: parseExperimentVariants(input.variants) as Prisma.InputJsonValue }
      : {}),
  };

  if (nextStatus === "running" && !existing.startedAt) {
    data.startedAt = now;
  }

  if (nextStatus === "ended") {
    data.endedAt = existing.endedAt ?? now;
  } else if (existing.endedAt) {
    data.endedAt = null;
  }

  const updated = await prisma.experiment.update({
    where: { id: existing.id },
    data,
    select: experimentListSelect,
  });

  return mapAdminExperimentRow(updated);
}
