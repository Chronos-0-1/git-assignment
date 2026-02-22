import { AccountDeletionRequestStatus, AccountDeletionRequestVia } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { createSession } from "@/auth/user";
import { GET as getMyAccountDeletionRoute } from "@/app/api/me/account-deletion/route";
import { POST as requestMyAccountDeletionRoute } from "@/app/api/me/account-deletion/request/route";
import { POST as cronAccountDeletionsRoute } from "@/app/api/internal/cron/account-deletions/route";
import { GET as listAdminAccountDeletionsRoute } from "@/app/api/admin/account-deletions/route";
import { prisma } from "@/lib/prisma";

function randomEmail(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function createAuthenticatedUser() {
  const email = randomEmail("account-deletion");
  const user = await prisma.user.create({
    data: {
      email,
      status: "active",
    },
    select: {
      id: true,
      email: true,
    },
  });

  const session = await createSession(
    user.id,
    new Request("http://localhost:3001/api/auth/login", {
      method: "POST",
      headers: {
        "user-agent": "vitest-account-deletion",
      },
    }),
  );

  return {
    user,
    token: session.token,
  };
}

describe("account deletion + data deletion v1", () => {
  it("returns 401 when /api/me/account-deletion is called without auth", async () => {
    const response = await getMyAccountDeletionRoute(
      new Request("http://localhost:3001/api/me/account-deletion"),
      {} as never,
    );
    const body = (await response.json()) as { error?: { code?: string } };

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("returns 400 when confirmText is invalid", async () => {
    const { token } = await createAuthenticatedUser();
    const response = await requestMyAccountDeletionRoute(
      new Request("http://localhost:3001/api/me/account-deletion/request", {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          confirmText: "NOPE",
        }),
      }),
      {} as never,
    );
    const body = (await response.json()) as { error?: { code?: string } };

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });

  it("queues deletion request and cron processes due rows", async () => {
    const previousGrace = process.env.ACCOUNT_DELETE_GRACE_HOURS;
    const previousCronSecret = process.env.CRON_SECRET;
    process.env.ACCOUNT_DELETE_GRACE_HOURS = "0";
    process.env.CRON_SECRET = "test-account-delete-cron-secret";

    const { user, token } = await createAuthenticatedUser();

    await prisma.billingCustomer.create({
      data: {
        userId: user.id,
        rcAppUserId: `u_${user.id}`,
      },
      select: { id: true },
    });

    await prisma.supportTicket.create({
      data: {
        category: "bug",
        status: "open",
        message: "삭제 테스트용 문의 티켓",
        subjectType: "user",
        userId: user.id,
        includeDiagnostics: false,
      },
      select: { id: true },
    });

    try {
      const requestResponse = await requestMyAccountDeletionRoute(
        new Request("http://localhost:3001/api/me/account-deletion/request", {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            confirmText: "DELETE",
            reason: "compliance test",
          }),
        }),
        {} as never,
      );
      const requestBody = (await requestResponse.json()) as {
        data?: { status?: string; scheduledAt?: string | null };
      };

      expect(requestResponse.status).toBe(200);
      expect(requestBody.data?.status).toBe("REQUESTED");

      const unauthorizedCron = await cronAccountDeletionsRoute(
        new Request("http://localhost:3001/api/internal/cron/account-deletions", {
          method: "POST",
        }),
        {} as never,
      );
      expect(unauthorizedCron.status).toBe(401);

      const cronResponse = await cronAccountDeletionsRoute(
        new Request("http://localhost:3001/api/internal/cron/account-deletions", {
          method: "POST",
          headers: {
            "x-cron-secret": "test-account-delete-cron-secret",
          },
        }),
        {} as never,
      );
      const cronBody = (await cronResponse.json()) as {
        data?: { ok?: boolean; processed?: number; deleted?: number };
      };

      expect(cronResponse.status).toBe(200);
      expect(cronBody.data?.ok).toBe(true);
      expect((cronBody.data?.processed ?? 0) >= 1).toBe(true);

      const deletedUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { id: true },
      });
      const billingCustomer = await prisma.billingCustomer.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      const remainingTickets = await prisma.supportTicket.count({
        where: { userId: user.id },
      });
      const requestRow = await prisma.accountDeletionRequest.findFirst({
        where: {
          via: AccountDeletionRequestVia.IN_APP,
          reason: "compliance test",
        },
        orderBy: [{ requestedAt: "desc" }],
        select: {
          status: true,
          processedAt: true,
        },
      });

      expect(deletedUser).toBeNull();
      expect(billingCustomer).toBeNull();
      expect(remainingTickets).toBe(0);
      expect(requestRow?.status).toBe(AccountDeletionRequestStatus.DONE);
      expect(requestRow?.processedAt).not.toBeNull();
    } finally {
      if (previousGrace === undefined) {
        delete process.env.ACCOUNT_DELETE_GRACE_HOURS;
      } else {
        process.env.ACCOUNT_DELETE_GRACE_HOURS = previousGrace;
      }
      if (previousCronSecret === undefined) {
        delete process.env.CRON_SECRET;
      } else {
        process.env.CRON_SECRET = previousCronSecret;
      }
    }
  });

  it("enforces admin role semantics on /api/admin/account-deletions", async () => {
    const unauthorized = await listAdminAccountDeletionsRoute(
      new Request("http://localhost:3001/api/admin/account-deletions?page=1&pageSize=20"),
      {} as never,
    );
    const unauthorizedBody = (await unauthorized.json()) as {
      error?: { code?: string };
    };

    expect(unauthorized.status).toBe(401);
    expect(unauthorizedBody.error?.code).toBe("UNAUTHORIZED");

    const reader = await createAuthenticatedUser();
    const forbidden = await listAdminAccountDeletionsRoute(
      new Request("http://localhost:3001/api/admin/account-deletions?page=1&pageSize=20", {
        headers: {
          authorization: `Bearer ${reader.token}`,
        },
      }),
      {} as never,
    );
    const forbiddenBody = (await forbidden.json()) as {
      error?: { code?: string };
    };

    expect(forbidden.status).toBe(403);
    expect(forbiddenBody.error?.code).toBe("FORBIDDEN");

    const editor = await listAdminAccountDeletionsRoute(
      new Request("http://localhost:3001/api/admin/account-deletions?page=1&pageSize=20", {
        headers: {
          authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
        },
      }),
      {} as never,
    );
    expect(editor.status).toBe(200);
  });
});
