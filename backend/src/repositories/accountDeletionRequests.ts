import { Prisma, type AccountDeletionRequestStatus } from "@prisma/client";
import {
  accountDeletionRequestSchema,
  type AccountDeletionRequestDTO,
} from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

interface AccountDeletionRequestMeta {
  ip?: string;
  userAgent?: string;
}

interface CreateAccountDeletionRequestInput {
  email: string;
  reason?: string;
  via: "WEB" | "IN_APP";
  userId?: string;
  status?: AccountDeletionRequestStatus;
  meta?: AccountDeletionRequestMeta;
}

interface UpdateAccountDeletionRequestInput {
  id: string;
  status: "REQUESTED" | "PROCESSING" | "DONE" | "REJECTED";
  notes?: string;
}

interface ListAccountDeletionRequestsQuery {
  status?: "REQUESTED" | "PROCESSING" | "DONE" | "REJECTED";
  emailNorm?: string;
  limit?: number;
}

const accountDeletionRequestSelect = {
  id: true,
  email: true,
  emailNorm: true,
  userId: true,
  via: true,
  reason: true,
  status: true,
  ip: true,
  userAgent: true,
  requestedAt: true,
  confirmedAt: true,
  executedAt: true,
  createdAt: true,
  updatedAt: true,
  processedAt: true,
  notes: true,
  lastError: true,
} satisfies Prisma.AccountDeletionRequestSelect;

type AccountDeletionRequestRecord = Prisma.AccountDeletionRequestGetPayload<{
  select: typeof accountDeletionRequestSelect;
}>;

export function normalizeAccountDeletionEmail(email: string) {
  return email.trim().toLowerCase();
}

function mapAccountDeletionRequest(
  request: AccountDeletionRequestRecord,
): AccountDeletionRequestDTO {
  return accountDeletionRequestSchema.parse({
    id: request.id,
    email: request.email,
    via: request.via,
    reason: request.reason,
    status: request.status,
    requestedAt: request.requestedAt.toISOString(),
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
    processedAt: request.processedAt ? request.processedAt.toISOString() : null,
    notes: request.notes,
  });
}

function normalizeOptionalReason(reason: string | undefined) {
  const normalized = reason?.trim();
  return normalized ? normalized : null;
}

function normalizeOptionalNotes(notes: string | undefined) {
  const normalized = notes?.trim();
  return normalized ? normalized : null;
}

function sanitizeOptionalError(message: string | null | undefined) {
  if (!message) return null;
  const trimmed = message.trim();
  return trimmed ? trimmed.slice(0, 300) : null;
}

export async function createAccountDeletionRequest(
  input: CreateAccountDeletionRequestInput,
) {
  const emailNorm = normalizeAccountDeletionEmail(input.email);
  const reason = normalizeOptionalReason(input.reason);
  const requestedAt = new Date();
  const nextStatus = input.status ?? "REQUESTED";

  const existing = await prisma.accountDeletionRequest.findUnique({
    where: {
      emailNorm_via: {
        emailNorm,
        via: input.via,
      },
    },
    select: accountDeletionRequestSelect,
  });

  if (existing) {
    const updated = await prisma.accountDeletionRequest.update({
      where: {
        emailNorm_via: {
          emailNorm,
          via: input.via,
        },
      },
      data: {
        email: emailNorm,
        emailNorm,
        userId: input.userId ?? existing.userId,
        reason: reason ?? existing.reason,
        status: nextStatus,
        requestedAt,
        confirmedAt: nextStatus === "PROCESSING" ? requestedAt : existing.confirmedAt,
        processedAt: nextStatus === "DONE" ? existing.processedAt ?? requestedAt : null,
        executedAt: nextStatus === "DONE" ? existing.executedAt ?? requestedAt : null,
        lastError: null,
        notes: null,
        ip: input.meta?.ip?.slice(0, 120) ?? existing.ip,
        userAgent: input.meta?.userAgent?.slice(0, 500) ?? existing.userAgent,
      },
      select: accountDeletionRequestSelect,
    });
    return {
      request: mapAccountDeletionRequest(updated),
      deduped: true,
    };
  }

  const created = await prisma.accountDeletionRequest.create({
    data: {
      email: emailNorm,
      emailNorm,
      userId: input.userId,
      via: input.via,
      reason,
      status: nextStatus,
      requestedAt,
      confirmedAt: nextStatus === "PROCESSING" ? requestedAt : null,
      ip: input.meta?.ip?.slice(0, 120),
      userAgent: input.meta?.userAgent?.slice(0, 500),
    },
    select: accountDeletionRequestSelect,
  });

  return {
    request: mapAccountDeletionRequest(created),
    deduped: false,
  };
}

export async function listAccountDeletionRequests(query: ListAccountDeletionRequestsQuery = {}) {
  const safeLimit = Math.min(Math.max(1, Math.floor(query.limit ?? 100)), 200);
  const where: Prisma.AccountDeletionRequestWhereInput = {};

  if (query.status) {
    where.status = query.status;
  }

  if (query.emailNorm) {
    where.emailNorm = normalizeAccountDeletionEmail(query.emailNorm);
  }

  const rows = await prisma.accountDeletionRequest.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    take: safeLimit,
    select: accountDeletionRequestSelect,
  });

  return rows.map(mapAccountDeletionRequest);
}

export async function markAccountDeletionRequestProcessed(id: string) {
  return updateAccountDeletionRequest({
    id,
    status: "DONE",
  });
}

export async function getAccountDeletionRequestById(id: string) {
  return prisma.accountDeletionRequest.findUnique({
    where: { id },
    select: accountDeletionRequestSelect,
  });
}

export async function getLatestAccountDeletionRequestByEmailNorm(
  emailNorm: string,
  via?: "WEB" | "IN_APP",
) {
  return prisma.accountDeletionRequest.findFirst({
    where: {
      emailNorm: normalizeAccountDeletionEmail(emailNorm),
      ...(via ? { via } : {}),
    },
    orderBy: [{ requestedAt: "desc" }],
    select: accountDeletionRequestSelect,
  });
}

export async function markAccountDeletionRequestConfirmed(id: string) {
  return prisma.accountDeletionRequest.update({
    where: { id },
    data: {
      status: "PROCESSING",
      confirmedAt: new Date(),
      lastError: null,
    },
    select: accountDeletionRequestSelect,
  });
}

export async function markAccountDeletionRequestDone(id: string) {
  const now = new Date();
  return prisma.accountDeletionRequest.update({
    where: { id },
    data: {
      status: "DONE",
      processedAt: now,
      executedAt: now,
      lastError: null,
    },
    select: accountDeletionRequestSelect,
  });
}

export async function markAccountDeletionRequestFailed(id: string, message?: string) {
  return prisma.accountDeletionRequest.update({
    where: { id },
    data: {
      status: "REJECTED",
      lastError: sanitizeOptionalError(message),
      processedAt: null,
      executedAt: null,
    },
    select: accountDeletionRequestSelect,
  });
}

export async function updateAccountDeletionRequest(
  input: UpdateAccountDeletionRequestInput,
) {
  const existing = await prisma.accountDeletionRequest.findUnique({
    where: { id: input.id },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Account deletion request not found.");
  }

  const isDone = input.status === "DONE";
  const now = new Date();

  const updated = await prisma.accountDeletionRequest.update({
    where: { id: input.id },
    data: {
      status: input.status,
      confirmedAt: input.status === "PROCESSING" ? now : undefined,
      processedAt: isDone ? now : null,
      executedAt: isDone ? now : null,
      notes: normalizeOptionalNotes(input.notes),
      ...(input.status !== "REJECTED" ? { lastError: null } : {}),
    },
    select: accountDeletionRequestSelect,
  });

  return mapAccountDeletionRequest(updated);
}
