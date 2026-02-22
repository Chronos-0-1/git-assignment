import { Prisma, type CronRunStatus } from "@prisma/client";
import type { CronRunItemDTO, ListCronRunsQueryDTO } from "@/contracts";
import { cronRunItemSchema } from "@/contracts";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

interface ListCronRunsResult {
  items: CronRunItemDTO[];
  pageInfo: ApiPageInfo;
}

function toDate(value: string | undefined) {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed;
}

function buildWhere(query: ListCronRunsQueryDTO): Prisma.CronJobRunWhereInput {
  const where: Prisma.CronJobRunWhereInput = {};

  if (query.jobName) {
    where.jobName = query.jobName;
  }

  if (query.status) {
    where.status = query.status as CronRunStatus;
  }

  const from = toDate(query.from);
  const to = toDate(query.to);
  if (from || to) {
    where.startedAt = {};
    if (from) where.startedAt.gte = from;
    if (to) where.startedAt.lte = to;
  }

  return where;
}

export async function listCronRuns(query: ListCronRunsQueryDTO): Promise<ListCronRunsResult> {
  const where = buildWhere(query);
  const totalItems = await prisma.cronJobRun.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.cronJobRun.findMany({
    where,
    orderBy: [{ startedAt: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: {
      id: true,
      jobName: true,
      windowKey: true,
      status: true,
      startedAt: true,
      finishedAt: true,
      requestId: true,
      stats: true,
      error: true,
    },
  });

  const items = rows.map((row) =>
    cronRunItemSchema.parse({
      id: row.id,
      jobName: row.jobName,
      windowKey: row.windowKey,
      status: row.status,
      startedAt: row.startedAt.toISOString(),
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
      requestId: row.requestId,
      stats: row.stats ?? null,
      error: row.error,
    }),
  );

  return {
    items,
    pageInfo: {
      page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}
