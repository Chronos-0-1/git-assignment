import { Prisma } from "@prisma/client";
import {
  supportTicketDiagnosticsSchema,
  supportTicketDetailSchema,
  supportTicketListItemSchema,
  type SupportTicketCategoryDTO,
  type SupportTicketDetailDTO,
  type SupportTicketListItemDTO,
  type SupportTicketStatusDTO,
} from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

const supportTicketListSelect = {
  id: true,
  createdAt: true,
  updatedAt: true,
  status: true,
  category: true,
  message: true,
  contactEmail: true,
  includeDiagnostics: true,
  lastErrorCode: true,
  lastRequestId: true,
  subjectType: true,
} satisfies Prisma.SupportTicketSelect;

const supportTicketDetailSelect = {
  id: true,
  createdAt: true,
  updatedAt: true,
  status: true,
  category: true,
  message: true,
  contactEmail: true,
  includeDiagnostics: true,
  diagnostics: true,
  lastErrorCode: true,
  lastRequestId: true,
  subjectType: true,
  userId: true,
  adminNote: true,
} satisfies Prisma.SupportTicketSelect;

type SupportTicketListRow = Prisma.SupportTicketGetPayload<{
  select: typeof supportTicketListSelect;
}>;

type SupportTicketDetailRow = Prisma.SupportTicketGetPayload<{
  select: typeof supportTicketDetailSelect;
}>;

interface CreateSupportTicketInput {
  category: SupportTicketCategoryDTO;
  message: string;
  contactEmail: string | null;
  subjectType: "user" | "client" | "unknown";
  subjectIdHash: string | null;
  userId: string | null;
  includeDiagnostics: boolean;
  diagnostics: Prisma.InputJsonValue | null;
  lastErrorCode: string | null;
  lastRequestId: string | null;
}

interface ListSupportTicketsInput {
  status?: SupportTicketStatusDTO;
  page: number;
  pageSize: number;
}

interface ListSupportTicketsResult {
  items: SupportTicketListItemDTO[];
  pageInfo: ApiPageInfo;
}

interface UpdateSupportTicketInput {
  id: string;
  status?: SupportTicketStatusDTO;
  adminNote?: string;
}

function normalizePage(value: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.floor(value));
}

function normalizePageSize(value: number, fallback: number, max = 100) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(1, Math.floor(value)));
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

function toMessagePreview(message: string) {
  const normalized = message.trim().replace(/\s+/g, " ");
  if (normalized.length <= 180) return normalized;
  return `${normalized.slice(0, 177)}...`;
}

function mapSupportTicketListItem(row: SupportTicketListRow): SupportTicketListItemDTO {
  return supportTicketListItemSchema.parse({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    status: row.status,
    category: row.category,
    messagePreview: toMessagePreview(row.message),
    contactEmail: row.contactEmail ?? null,
    includeDiagnostics: row.includeDiagnostics,
    lastErrorCode: row.lastErrorCode ?? null,
    lastRequestId: row.lastRequestId ?? null,
    subjectType: row.subjectType,
  });
}

function mapSupportTicketDetail(row: SupportTicketDetailRow): SupportTicketDetailDTO {
  const diagnosticsCandidate =
    row.diagnostics &&
    typeof row.diagnostics === "object" &&
    !Array.isArray(row.diagnostics)
      ? (row.diagnostics as Record<string, unknown>)
      : null;
  const diagnosticsParsed = diagnosticsCandidate
    ? supportTicketDiagnosticsSchema.safeParse(diagnosticsCandidate)
    : null;
  const diagnostics = diagnosticsParsed?.success ? diagnosticsParsed.data : null;

  return supportTicketDetailSchema.parse({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    status: row.status,
    category: row.category,
    message: row.message,
    contactEmail: row.contactEmail ?? null,
    includeDiagnostics: row.includeDiagnostics,
    diagnostics,
    lastErrorCode: row.lastErrorCode ?? null,
    lastRequestId: row.lastRequestId ?? null,
    subjectType: row.subjectType,
    userId: row.userId ?? null,
    adminNote: row.adminNote ?? null,
  });
}

export async function createSupportTicket(input: CreateSupportTicketInput) {
  const created = await prisma.supportTicket.create({
    data: {
      status: "open",
      category: input.category,
      message: input.message,
      contactEmail: input.contactEmail,
      subjectType: input.subjectType,
      subjectIdHash: input.subjectIdHash,
      userId: input.userId,
      includeDiagnostics: input.includeDiagnostics,
      diagnostics: input.diagnostics ?? Prisma.JsonNull,
      lastErrorCode: input.lastErrorCode,
      lastRequestId: input.lastRequestId,
    },
    select: {
      id: true,
    },
  });

  return {
    ticketId: created.id,
  };
}

export async function listSupportTickets(
  input: ListSupportTicketsInput,
): Promise<ListSupportTicketsResult> {
  const page = normalizePage(input.page, 1);
  const pageSize = normalizePageSize(input.pageSize, 20, 100);
  const where: Prisma.SupportTicketWhereInput = input.status
    ? {
        status: input.status,
      }
    : {};

  const [totalItems, rows] = await Promise.all([
    prisma.supportTicket.count({ where }),
    prisma.supportTicket.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: supportTicketListSelect,
    }),
  ]);

  return {
    items: rows.map(mapSupportTicketListItem),
    pageInfo: toPageInfo(page, pageSize, totalItems),
  };
}

export async function getSupportTicketDetailById(id: string): Promise<SupportTicketDetailDTO> {
  const row = await prisma.supportTicket.findUnique({
    where: { id },
    select: supportTicketDetailSelect,
  });

  if (!row) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Support ticket not found.");
  }

  return mapSupportTicketDetail(row);
}

function normalizeAdminNote(value: string | undefined) {
  if (value === undefined) {
    return undefined;
  }

  const normalized = value.trim();
  return normalized ? normalized : null;
}

export async function updateSupportTicket(input: UpdateSupportTicketInput) {
  const exists = await prisma.supportTicket.findUnique({
    where: { id: input.id },
    select: { id: true },
  });
  if (!exists) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Support ticket not found.");
  }

  const updated = await prisma.supportTicket.update({
    where: { id: input.id },
    data: {
      status: input.status,
      adminNote: normalizeAdminNote(input.adminNote),
    },
    select: supportTicketDetailSelect,
  });

  return mapSupportTicketDetail(updated);
}
