import { AccountDeletionRequestStatus, AccountDeletionRequestVia } from "@prisma/client";
import { requireUser } from "@/auth/user";
import {
  meAccountDeletionStateSchema,
  type MeAccountDeletionStateDTO,
} from "@/contracts";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function mapStatus(
  status: AccountDeletionRequestStatus,
): MeAccountDeletionStateDTO["status"] {
  if (status === AccountDeletionRequestStatus.DONE) {
    return "DELETED";
  }
  if (status === AccountDeletionRequestStatus.REJECTED) {
    return "CANCELED";
  }
  return status;
}

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);

  const latest = await prisma.accountDeletionRequest.findFirst({
    where: {
      userId: user.id,
      via: AccountDeletionRequestVia.IN_APP,
    },
    orderBy: [{ requestedAt: "desc" }],
    select: {
      status: true,
      requestedAt: true,
      scheduledAt: true,
      processedAt: true,
      reason: true,
    },
  });

  const state = meAccountDeletionStateSchema.parse(
    latest
      ? {
          status: mapStatus(latest.status),
          requestedAt: latest.requestedAt.toISOString(),
          scheduledAt: latest.scheduledAt ? latest.scheduledAt.toISOString() : null,
          processedAt: latest.processedAt ? latest.processedAt.toISOString() : null,
          reason: latest.reason,
        }
      : {
          status: "NONE",
          requestedAt: null,
          scheduledAt: null,
          processedAt: null,
          reason: null,
        },
  );

  return dataResponse(state);
});
