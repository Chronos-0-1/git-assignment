import { describe, expect, it } from "vitest";
import { createSession } from "@/auth/user";
import { POST as createSupportTicketRoute } from "@/app/api/support/tickets/route";
import { GET as listAdminSupportTicketsRoute } from "@/app/api/admin/support/tickets/route";
import {
  GET as getAdminSupportTicketRoute,
  PUT as updateAdminSupportTicketRoute,
} from "@/app/api/admin/support/tickets/[id]/route";
import { prisma } from "@/lib/prisma";

function randomEmail(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function createReaderSessionToken() {
  const user = await prisma.user.create({
    data: {
      email: randomEmail("support-reader"),
      status: "active",
    },
    select: {
      id: true,
    },
  });

  const session = await createSession(
    user.id,
    new Request("http://localhost:3001/api/auth/login", {
      method: "POST",
      headers: {
        "user-agent": "vitest-support-reader",
      },
    }),
  );

  return session.token;
}

describe("support tickets v1 contract", () => {
  it("creates support ticket and sanitizes diagnostics allowlist", async () => {
    const clientId = `support-test-client-${Date.now().toString(36)}`;
    const request = new Request("http://localhost:3001/api/support/tickets", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-client-id": clientId,
      },
      body: JSON.stringify({
        category: "bug",
        message: "테스트 문의입니다. 앱에서 콘텐츠 로딩이 느린 구간이 있습니다.",
        contactEmail: "support-user@example.com",
        includeDiagnostics: true,
        diagnostics: {
          platform: "ios",
          appVersion: "0.1.0",
          timezone: "Asia/Seoul",
          notAllowed: "DROP_THIS_FIELD",
        },
      }),
    });

    const response = await createSupportTicketRoute(request, {} as never);
    const body = (await response.json()) as {
      data?: { ok?: boolean; ticketId?: string };
    };

    expect(response.status).toBe(200);
    expect(body.data?.ok).toBe(true);
    expect(typeof body.data?.ticketId).toBe("string");

    const stored = await prisma.supportTicket.findUnique({
      where: { id: body.data?.ticketId },
      select: {
        diagnostics: true,
      },
    });

    expect(stored).not.toBeNull();
    const diagnostics = stored?.diagnostics as Record<string, unknown> | null | undefined;
    expect(diagnostics?.platform).toBe("ios");
    expect(diagnostics?.appVersion).toBe("0.1.0");
    expect(diagnostics?.timezone).toBe("Asia/Seoul");
    expect(diagnostics?.notAllowed).toBeUndefined();
  });

  it("returns 400 for invalid payload", async () => {
    const request = new Request("http://localhost:3001/api/support/tickets", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        category: "bug",
        message: "too short",
        includeDiagnostics: false,
      }),
    });

    const response = await createSupportTicketRoute(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string };
    };

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });

  it("returns 429 when support ticket create is rate-limited", async () => {
    const prevHourly = process.env.RATE_LIMIT_SUPPORT_TICKET_PER_HOUR;
    const prevDaily = process.env.RATE_LIMIT_SUPPORT_TICKET_PER_DAY;
    process.env.RATE_LIMIT_SUPPORT_TICKET_PER_HOUR = "1";
    process.env.RATE_LIMIT_SUPPORT_TICKET_PER_DAY = "100";

    const payload = {
      category: "feedback",
      message: "레이트리밋 테스트용 문의 메시지입니다. 충분한 길이를 유지합니다.",
      includeDiagnostics: false,
    };
    const clientId = `support-rate-client-${Date.now().toString(36)}`;

    try {
      const firstRequest = new Request("http://localhost:3001/api/support/tickets", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-client-id": clientId,
        },
        body: JSON.stringify(payload),
      });
      const secondRequest = new Request("http://localhost:3001/api/support/tickets", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-client-id": clientId,
        },
        body: JSON.stringify(payload),
      });

      const firstResponse = await createSupportTicketRoute(firstRequest, {} as never);
      const secondResponse = await createSupportTicketRoute(secondRequest, {} as never);
      const secondBody = (await secondResponse.json()) as {
        error?: { code?: string };
      };

      expect(firstResponse.status).toBe(200);
      expect(secondResponse.status).toBe(429);
      expect(secondBody.error?.code).toBe("TOO_MANY_REQUESTS");
    } finally {
      if (prevHourly === undefined) {
        delete process.env.RATE_LIMIT_SUPPORT_TICKET_PER_HOUR;
      } else {
        process.env.RATE_LIMIT_SUPPORT_TICKET_PER_HOUR = prevHourly;
      }
      if (prevDaily === undefined) {
        delete process.env.RATE_LIMIT_SUPPORT_TICKET_PER_DAY;
      } else {
        process.env.RATE_LIMIT_SUPPORT_TICKET_PER_DAY = prevDaily;
      }
    }
  });

  it("returns 401 for admin support list without auth", async () => {
    const request = new Request("http://localhost:3001/api/admin/support/tickets?page=1&pageSize=20", {
      method: "GET",
    });

    const response = await listAdminSupportTicketsRoute(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string };
    };

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("returns 403 for reader token on admin support routes", async () => {
    const readerToken = await createReaderSessionToken();
    const request = new Request("http://localhost:3001/api/admin/support/tickets?page=1&pageSize=20", {
      method: "GET",
      headers: {
        authorization: `Bearer ${readerToken}`,
      },
    });

    const response = await listAdminSupportTicketsRoute(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string };
    };

    expect(response.status).toBe(403);
    expect(body.error?.code).toBe("FORBIDDEN");
  });

  it("allows editor to list/detail/update support tickets", async () => {
    const clientId = `support-editor-case-${Date.now().toString(36)}`;
    const createRequest = new Request("http://localhost:3001/api/support/tickets", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-client-id": clientId,
      },
      body: JSON.stringify({
        category: "content",
        message: "콘텐츠 오탈자가 있습니다. 해당 문단의 맞춤법을 확인 부탁드립니다.",
        includeDiagnostics: false,
      }),
    });
    const createResponse = await createSupportTicketRoute(createRequest, {} as never);
    const createBody = (await createResponse.json()) as {
      data?: { ticketId?: string };
    };
    const ticketId = createBody.data?.ticketId ?? "";

    const listRequest = new Request("http://localhost:3001/api/admin/support/tickets?page=1&pageSize=20", {
      method: "GET",
      headers: {
        authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
      },
    });
    const listResponse = await listAdminSupportTicketsRoute(listRequest, {} as never);
    const listBody = (await listResponse.json()) as {
      items?: Array<{ id?: string }>;
    };

    expect(listResponse.status).toBe(200);
    expect(Array.isArray(listBody.items)).toBe(true);
    expect(listBody.items?.some((item) => item.id === ticketId)).toBe(true);

    const detailRequest = new Request(
      `http://localhost:3001/api/admin/support/tickets/${encodeURIComponent(ticketId)}`,
      {
        method: "GET",
        headers: {
          authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
        },
      },
    );
    const detailResponse = await getAdminSupportTicketRoute(detailRequest, {
      params: Promise.resolve({ id: ticketId }),
    });
    const detailBody = (await detailResponse.json()) as {
      data?: { id?: string; status?: string };
    };

    expect(detailResponse.status).toBe(200);
    expect(detailBody.data?.id).toBe(ticketId);
    expect(detailBody.data?.status).toBe("open");

    const updateRequest = new Request(
      `http://localhost:3001/api/admin/support/tickets/${encodeURIComponent(ticketId)}`,
      {
        method: "PUT",
        headers: {
          authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          status: "triaged",
          adminNote: "재현 경로 확인 후 콘텐츠 팀 전달 예정",
        }),
      },
    );
    const updateResponse = await updateAdminSupportTicketRoute(updateRequest, {
      params: Promise.resolve({ id: ticketId }),
    });
    const updateBody = (await updateResponse.json()) as {
      data?: { ok?: boolean };
    };

    expect(updateResponse.status).toBe(200);
    expect(updateBody.data?.ok).toBe(true);

    const afterUpdate = await prisma.supportTicket.findUnique({
      where: { id: ticketId },
      select: {
        status: true,
        adminNote: true,
      },
    });

    expect(afterUpdate?.status).toBe("triaged");
    expect(afterUpdate?.adminNote).toContain("콘텐츠 팀");
  });
});
