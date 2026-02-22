import { EntitlementStatus } from "@prisma/client";
import { requireUser } from "@/auth/user";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getEntitlementForUser } from "@/services/entitlements";

export const runtime = "nodejs";

type SubscriptionSource = "revenuecat" | "manual" | "none";

function resolveTrackedEntitlementCandidates() {
  const configured = process.env.REVENUECAT_ENTITLEMENT_ID?.trim();
  if (configured) {
    return [configured];
  }
  return ["pro", "premium"];
}

function isActiveStatus(status: EntitlementStatus, expiresAt: Date | null) {
  if (status !== EntitlementStatus.ACTIVE) {
    return false;
  }
  if (!expiresAt) {
    return true;
  }
  return expiresAt.getTime() > Date.now();
}

function resolveSourceFromRef(sourceRef: string | null): SubscriptionSource {
  if (!sourceRef) {
    return "none";
  }
  if (sourceRef.startsWith("manual:")) {
    return "manual";
  }
  return "revenuecat";
}

function resolveSourceFromSubscriptionSource(source: string | null): SubscriptionSource {
  if (!source) {
    return "none";
  }
  if (source === "admin_override" || source === "manual") {
    return "manual";
  }
  return "revenuecat";
}

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);

  const candidates = resolveTrackedEntitlementCandidates();
  const direct = await prisma.userEntitlement.findFirst({
    where: {
      userId: user.id,
      entitlement: {
        key: {
          in: candidates,
        },
      },
    },
    orderBy: [{ updatedAt: "desc" }],
    select: {
      status: true,
      expiresAt: true,
      sourceRef: true,
    },
  });

  if (direct) {
    return dataResponse({
      isPro: isActiveStatus(direct.status, direct.expiresAt),
      expiresAt: direct.expiresAt ? direct.expiresAt.toISOString() : null,
      source: resolveSourceFromRef(direct.sourceRef),
    });
  }

  const fallback = await getEntitlementForUser(user.id);

  return dataResponse({
    isPro: fallback.active,
    expiresAt: fallback.expiresAt ? fallback.expiresAt.toISOString() : null,
    source: resolveSourceFromSubscriptionSource(fallback.source),
  });
});
