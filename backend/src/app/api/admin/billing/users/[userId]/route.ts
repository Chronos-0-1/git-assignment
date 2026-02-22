import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { validateAsyncParams } from "@/lib/validate";
import {
  buildBillingDebugHints,
  getEntitlementsStateForUser,
  resolveRevenueCatAppUserIdForUser,
} from "@/services/billingSelfHealing";

export const runtime = "nodejs";

const routeParamsSchema = z
  .object({
    userId: z.string().trim().min(1),
  })
  .strict();

interface RouteContext {
  params: Promise<{ userId: string }>;
}

export const GET = withApiHandler<RouteContext>(async (request, context) => {
  await requireRole(request, ["admin", "editor"]);
  const { userId } = await validateAsyncParams(context.params, routeParamsSchema);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      deletedAt: true,
      mergedIntoUserId: true,
    },
  });

  if (!user) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }

  const [state, appUserId] = await Promise.all([
    getEntitlementsStateForUser(user.id),
    resolveRevenueCatAppUserIdForUser(user.id),
  ]);

  const [syncJob, recentWebhooks, billingCustomer, recentBillingEvents] = await Promise.all([
    prisma.subscriptionSyncJob.findUnique({
      where: {
        provider_appUserId: {
          provider: "revenuecat",
          appUserId,
        },
      },
      select: {
        id: true,
        status: true,
        attempts: true,
        nextRunAt: true,
        lastError: true,
        updatedAt: true,
      },
    }),
    prisma.webhookEvent.findMany({
      where: {
        provider: "revenuecat",
        OR: [{ appUserId }, { userId: user.id }],
      },
      orderBy: {
        receivedAt: "desc",
      },
      take: 5,
      select: {
        id: true,
        eventId: true,
        eventType: true,
        status: true,
        summary: true,
        receivedAt: true,
        processedAt: true,
        error: true,
      },
    }),
    prisma.billingCustomer.findUnique({
      where: {
        userId: user.id,
      },
      select: {
        id: true,
        rcAppUserId: true,
        updatedAt: true,
      },
    }),
    prisma.billingEvent.findMany({
      where: {
        OR: [{ userId: user.id }, { rcAppUserId: appUserId }],
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 50,
      select: {
        id: true,
        provider: true,
        eventType: true,
        providerEventId: true,
        rcAppUserId: true,
        source: true,
        wasActive: true,
        isActive: true,
        expiresAt: true,
        productId: true,
        entitlementId: true,
        note: true,
        createdAt: true,
      },
    }),
  ]);

  const hasRecentRevenueCatWebhook = recentWebhooks.some(
    (event) => Date.now() - event.receivedAt.getTime() <= 24 * 60 * 60 * 1000,
  );

  const debugHints = buildBillingDebugHints({
    state,
    syncJob,
    hasRecentRevenueCatWebhook,
  });

  return dataResponse({
    user: {
      id: user.id,
      status: user.status,
      deletedAt: user.deletedAt ? user.deletedAt.toISOString() : null,
      mergedIntoUserId: user.mergedIntoUserId ?? null,
    },
    appUserId,
    entitlements: state,
    lastSync: {
      at: state.lastSyncedAt,
      source: state.source,
      stale: state.stale,
    },
    syncJob: syncJob
      ? {
          id: syncJob.id,
          status: syncJob.status,
          attempts: syncJob.attempts,
          nextRunAt: syncJob.nextRunAt.toISOString(),
          lastError: syncJob.lastError ?? null,
          updatedAt: syncJob.updatedAt.toISOString(),
        }
      : null,
    billingCustomer: billingCustomer
      ? {
          id: billingCustomer.id,
          rcAppUserId: billingCustomer.rcAppUserId,
          updatedAt: billingCustomer.updatedAt.toISOString(),
        }
      : null,
    recentWebhooks: recentWebhooks.map((event) => ({
      id: event.id,
      eventId: event.eventId,
      eventType: event.eventType,
      status: event.status,
      summary: event.summary ?? null,
      receivedAt: event.receivedAt.toISOString(),
      processedAt: event.processedAt ? event.processedAt.toISOString() : null,
      hasError: Boolean(event.error),
    })),
    recentBillingEvents: recentBillingEvents.map((event) => ({
      id: event.id,
      provider: event.provider,
      eventType: event.eventType ?? null,
      providerEventId: event.providerEventId ?? null,
      rcAppUserId: event.rcAppUserId ?? null,
      source: event.source,
      wasActive: event.wasActive ?? null,
      isActive: event.isActive ?? null,
      expiresAt: event.expiresAt ? event.expiresAt.toISOString() : null,
      productId: event.productId ?? null,
      entitlementId: event.entitlementId ?? null,
      note: event.note ?? null,
      createdAt: event.createdAt.toISOString(),
    })),
    debugHints,
  });
});
