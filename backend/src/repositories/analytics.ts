import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const ANALYTICS_OVERVIEW_DAYS = 7;
const SUMMARY_DEFAULT_DAYS = 14;

export interface CreateAnalyticsEventInput {
  name: string;
  subjectType?: "user" | "client" | "unknown";
  subjectIdHash?: string | null;
  userId?: string | null;
  anonymousId?: string;
  sessionId?: string;
  platform?: "web" | "ios" | "android";
  appVersion?: string;
  route?: string;
  referrer?: string;
  articleSlug?: string;
  props?: Record<string, unknown> | null;
  properties?: Record<string, unknown> | null;
  context?: Record<string, unknown> | null;
  requestId?: string | null;
  userAgent?: string | null;
  occurredAt?: Date;
}

export interface UserAnalyticsPreference {
  analyticsOptOut: boolean;
}

export interface AnalyticsOverviewDayItem {
  date: string;
  eventCount: number;
  dau: number;
}

export interface AnalyticsOverviewArticleItem {
  slug: string;
  views: number;
}

export interface AdminAnalyticsOverview {
  periodDays: number;
  daily: AnalyticsOverviewDayItem[];
  topArticles: AnalyticsOverviewArticleItem[];
}

export interface AdminAnalyticsEventListItem {
  id: string;
  occurredAt: string;
  subjectType: "user" | "client" | "unknown";
  subjectIdHash: string | null;
  name: string;
  properties: Record<string, unknown> | null;
  context: Record<string, unknown> | null;
  route: string | null;
  requestId: string | null;
}

export interface AdminAnalyticsSummaryByNameItem {
  name: string;
  count: number;
}

export interface AdminAnalyticsSummaryByDayItem {
  day: string;
  count: number;
}

export interface AdminAnalyticsSummary {
  total: number;
  byName: AdminAnalyticsSummaryByNameItem[];
  byDay: AdminAnalyticsSummaryByDayItem[];
}

export interface ListAdminAnalyticsEventsInput {
  name?: string;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

function normalizeString(value: string | undefined | null, maxLength: number) {
  if (!value) return undefined;
  const normalized = value.trim();
  if (!normalized) return undefined;
  return normalized.slice(0, maxLength);
}

function normalizeOptionalId(value: string | undefined | null, maxLength: number) {
  const normalized = normalizeString(value, maxLength);
  return normalized || null;
}

function normalizeSubjectType(
  value: CreateAnalyticsEventInput["subjectType"],
): "user" | "client" | "unknown" {
  if (value === "user" || value === "client") return value;
  return "unknown";
}

function normalizePage(page: number) {
  if (!Number.isFinite(page)) return 1;
  return Math.max(1, Math.floor(page));
}

function normalizePageSize(pageSize: number) {
  if (!Number.isFinite(pageSize)) return 20;
  return Math.max(1, Math.min(100, Math.floor(pageSize)));
}

function toDayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function buildPastDayKeys(days: number, now = new Date()) {
  const startUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const keys: string[] = [];

  for (let index = days - 1; index >= 0; index -= 1) {
    const dayMs = startUtc - index * 24 * 60 * 60 * 1000;
    keys.push(new Date(dayMs).toISOString().slice(0, 10));
  }

  return keys;
}

function buildOverviewStartAt(days: number, now = new Date()) {
  const startUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(startUtc - (days - 1) * 24 * 60 * 60 * 1000);
}

function buildSummaryDateRange(input: { from?: Date; to?: Date }) {
  const now = new Date();
  const from =
    input.from ??
    new Date(now.getTime() - SUMMARY_DEFAULT_DAYS * 24 * 60 * 60 * 1000);
  const to = input.to ?? now;

  return { from, to };
}

function buildOccurredAtWhere(input: { from?: Date; to?: Date }): Prisma.DateTimeFilter | undefined {
  const where: Prisma.DateTimeFilter = {};
  if (input.from) {
    where.gte = input.from;
  }
  if (input.to) {
    where.lte = input.to;
  }
  if (!where.gte && !where.lte) {
    return undefined;
  }
  return where;
}

function toJsonObject(
  value: Record<string, unknown> | null | undefined,
): Prisma.InputJsonObject | undefined {
  if (!value || Object.keys(value).length === 0) return undefined;
  return value as Prisma.InputJsonObject;
}

function extractPlatformFromContext(context: Record<string, unknown> | null | undefined) {
  const raw = context?.platform;
  if (raw === "web" || raw === "ios" || raw === "android") {
    return raw;
  }
  return undefined;
}

function extractAppVersionFromContext(context: Record<string, unknown> | null | undefined) {
  const raw = context?.appVersion;
  if (typeof raw !== "string") return undefined;
  const normalized = raw.trim();
  if (!normalized) return undefined;
  return normalized.slice(0, 40);
}

export async function createAnalyticsEvent(input: CreateAnalyticsEventInput) {
  const properties = input.properties ?? input.props ?? undefined;
  const subjectType = normalizeSubjectType(input.subjectType);

  await prisma.analyticsEvent.create({
    data: {
      occurredAt: input.occurredAt ?? new Date(),
      subjectType,
      subjectIdHash: normalizeOptionalId(input.subjectIdHash, 128),
      name: normalizeString(input.name, 80) ?? "unknown_event",
      properties: toJsonObject(properties),
      context: toJsonObject(input.context),
      userAgent: normalizeOptionalId(input.userAgent, 200),
      userId: normalizeOptionalId(input.userId, 120),
      anonymousId: normalizeOptionalId(input.anonymousId, 120),
      sessionId: normalizeOptionalId(input.sessionId, 120),
      platform: normalizeOptionalId(
        input.platform ?? extractPlatformFromContext(input.context),
        16,
      ),
      appVersion: normalizeOptionalId(
        input.appVersion ?? extractAppVersionFromContext(input.context),
        40,
      ),
      route: normalizeOptionalId(input.route, 200),
      referrer: normalizeOptionalId(input.referrer, 200),
      articleSlug: normalizeOptionalId(input.articleSlug, 120),
      props: toJsonObject(properties),
      requestId: normalizeOptionalId(input.requestId, 64),
    },
  });
}

export async function getUserAnalyticsPreference(userId: string): Promise<UserAnalyticsPreference> {
  const preference = await prisma.userPreference.findUnique({
    where: { userId },
    select: { analyticsOptOut: true },
  });

  return {
    analyticsOptOut: preference?.analyticsOptOut ?? false,
  };
}

export async function upsertUserAnalyticsPreference(input: {
  userId: string;
  analyticsOptOut: boolean;
}): Promise<UserAnalyticsPreference> {
  const updated = await prisma.userPreference.upsert({
    where: { userId: input.userId },
    create: {
      userId: input.userId,
      analyticsOptOut: input.analyticsOptOut,
    },
    update: {
      analyticsOptOut: input.analyticsOptOut,
    },
    select: {
      analyticsOptOut: true,
    },
  });

  return {
    analyticsOptOut: updated.analyticsOptOut,
  };
}

export async function getAdminAnalyticsOverview(): Promise<AdminAnalyticsOverview> {
  const since = buildOverviewStartAt(ANALYTICS_OVERVIEW_DAYS);
  const dayKeys = buildPastDayKeys(ANALYTICS_OVERVIEW_DAYS);
  const dayMap = new Map<string, { eventCount: number; dauSet: Set<string> }>();

  dayKeys.forEach((key) => {
    dayMap.set(key, {
      eventCount: 0,
      dauSet: new Set<string>(),
    });
  });

  const [rows, topArticleRows] = await Promise.all([
    prisma.analyticsEvent.findMany({
      where: {
        occurredAt: {
          gte: since,
        },
      },
      select: {
        occurredAt: true,
        subjectType: true,
        subjectIdHash: true,
        userId: true,
        anonymousId: true,
      },
    }),
    prisma.analyticsEvent.groupBy({
      by: ["articleSlug"],
      where: {
        occurredAt: {
          gte: since,
        },
        name: {
          in: ["article_view", "article_open"],
        },
        articleSlug: {
          not: null,
        },
      },
      _count: {
        _all: true,
      },
      orderBy: {
        _count: {
          articleSlug: "desc",
        },
      },
      take: 10,
    }),
  ]);

  rows.forEach((row) => {
    const key = toDayKey(row.occurredAt);
    const entry = dayMap.get(key);
    if (!entry) return;
    entry.eventCount += 1;

    if (row.subjectIdHash) {
      entry.dauSet.add(`${row.subjectType}:${row.subjectIdHash}`);
      return;
    }
    if (row.userId) {
      entry.dauSet.add(`u:${row.userId}`);
      return;
    }
    if (row.anonymousId) {
      entry.dauSet.add(`a:${row.anonymousId}`);
    }
  });

  const daily: AnalyticsOverviewDayItem[] = dayKeys.map((key) => {
    const entry = dayMap.get(key);
    return {
      date: key,
      eventCount: entry?.eventCount ?? 0,
      dau: entry?.dauSet.size ?? 0,
    };
  });

  const topArticles: AnalyticsOverviewArticleItem[] = topArticleRows
    .map((row) => ({
      slug: row.articleSlug ?? "",
      views: row._count._all,
    }))
    .filter((row) => row.slug.length > 0);

  return {
    periodDays: ANALYTICS_OVERVIEW_DAYS,
    daily,
    topArticles,
  };
}

export async function listAdminAnalyticsEvents(input: ListAdminAnalyticsEventsInput) {
  const page = normalizePage(input.page);
  const pageSize = normalizePageSize(input.pageSize);
  const skip = (page - 1) * pageSize;

  const occurredAtWhere = buildOccurredAtWhere({
    from: input.from,
    to: input.to,
  });

  const where: Prisma.AnalyticsEventWhereInput = {
    ...(input.name
      ? {
          name: input.name,
        }
      : {}),
    ...(occurredAtWhere
      ? {
          occurredAt: occurredAtWhere,
        }
      : {}),
  };

  const [totalItems, rows] = await Promise.all([
    prisma.analyticsEvent.count({ where }),
    prisma.analyticsEvent.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      skip,
      take: pageSize,
      select: {
        id: true,
        occurredAt: true,
        subjectType: true,
        subjectIdHash: true,
        name: true,
        properties: true,
        context: true,
        route: true,
        requestId: true,
      },
    }),
  ]);

  const items: AdminAnalyticsEventListItem[] = rows.map((row) => ({
    id: row.id,
    occurredAt: row.occurredAt.toISOString(),
    subjectType:
      row.subjectType === "user" || row.subjectType === "client"
        ? row.subjectType
        : "unknown",
    subjectIdHash: row.subjectIdHash,
    name: row.name,
    properties: (row.properties as Record<string, unknown> | null) ?? null,
    context: (row.context as Record<string, unknown> | null) ?? null,
    route: row.route ?? null,
    requestId: row.requestId ?? null,
  }));

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  return {
    items,
    pageInfo: {
      page,
      pageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

export async function getAdminAnalyticsSummary(input: {
  from?: Date;
  to?: Date;
}): Promise<AdminAnalyticsSummary> {
  const range = buildSummaryDateRange(input);
  const occurredAtWhere = buildOccurredAtWhere(range);

  const where: Prisma.AnalyticsEventWhereInput = occurredAtWhere
    ? { occurredAt: occurredAtWhere }
    : {};

  const [total, byNameRows, dayRows] = await Promise.all([
    prisma.analyticsEvent.count({ where }),
    prisma.analyticsEvent.groupBy({
      by: ["name"],
      where,
      _count: {
        _all: true,
      },
      orderBy: {
        _count: {
          name: "desc",
        },
      },
      take: 20,
    }),
    prisma.analyticsEvent.findMany({
      where,
      select: {
        occurredAt: true,
      },
      orderBy: {
        occurredAt: "asc",
      },
    }),
  ]);

  const byName: AdminAnalyticsSummaryByNameItem[] = byNameRows.map((row) => ({
    name: row.name,
    count: row._count._all,
  }));

  const dayCountMap = new Map<string, number>();
  dayRows.forEach((row) => {
    const dayKey = toDayKey(row.occurredAt);
    dayCountMap.set(dayKey, (dayCountMap.get(dayKey) ?? 0) + 1);
  });

  const byDay: AdminAnalyticsSummaryByDayItem[] = Array.from(dayCountMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, count]) => ({ day, count }));

  return {
    total,
    byName,
    byDay,
  };
}

export async function cleanupAnalyticsEventsOlderThan(cutoff: Date) {
  const result = await prisma.analyticsEvent.deleteMany({
    where: {
      occurredAt: {
        lt: cutoff,
      },
    },
  });
  return result.count;
}

