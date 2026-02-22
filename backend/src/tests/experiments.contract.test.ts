import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { GET as getPublicExperiments } from "@/app/api/public/experiments/route";
import {
  GET as getAdminExperiments,
  POST as postAdminExperiments,
} from "@/app/api/admin/experiments/route";
import { PUT as putAdminExperiment } from "@/app/api/admin/experiments/[id]/route";

describe("experiments v1 contract", () => {
  it("returns deterministic assignment and keeps exposure idempotent for same clientId", async () => {
    const clientId = "test-client-12345678";

    const requestA = new Request("http://localhost:3001/api/public/experiments", {
      method: "GET",
      headers: {
        "x-client-id": clientId,
      },
    });
    const responseA = await getPublicExperiments(requestA, {} as never);
    const bodyA = (await responseA.json()) as {
      data?: {
        experiments?: Record<string, { variant?: string }>;
      };
    };

    const requestB = new Request("http://localhost:3001/api/public/experiments", {
      method: "GET",
      headers: {
        "x-client-id": clientId,
      },
    });
    const responseB = await getPublicExperiments(requestB, {} as never);
    const bodyB = (await responseB.json()) as {
      data?: {
        experiments?: Record<string, { variant?: string }>;
      };
    };

    expect(responseA.status).toBe(200);
    expect(responseB.status).toBe(200);

    const variantA = bodyA.data?.experiments?.paywall_v1?.variant;
    const variantB = bodyB.data?.experiments?.paywall_v1?.variant;

    expect(typeof variantA).toBe("string");
    expect(variantB).toBe(variantA);

    const assignments = await prisma.experimentAssignment.findMany({
      where: {
        env: "staging",
        experimentKey: "paywall_v1",
        subjectType: "client",
        subjectId: clientId,
      },
      select: {
        variantId: true,
      },
    });

    expect(assignments).toHaveLength(1);
    expect(assignments[0]?.variantId).toBe(variantA);
  });

  it("returns 401 for admin experiments endpoint without auth", async () => {
    const request = new Request("http://localhost:3001/api/admin/experiments?page=1&pageSize=20", {
      method: "GET",
    });

    const response = await getAdminExperiments(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string };
    };

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("returns 400 for invalid variants payload", async () => {
    const request = new Request("http://localhost:3001/api/admin/experiments", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.ADMIN_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        env: "staging",
        key: `paywall_invalid_${Date.now().toString(36)}`,
        status: "draft",
        variants: [
          {
            id: "A",
            weight: 70,
            config: {},
          },
          {
            id: "B",
            weight: 20,
            config: {},
          },
        ],
      }),
    });

    const response = await postAdminExperiments(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string };
    };

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });

  it("creates and updates an experiment with admin token", async () => {
    const experimentKey = `paywall_contract_${Date.now().toString(36)}`;

    const createRequest = new Request("http://localhost:3001/api/admin/experiments", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.ADMIN_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        env: "staging",
        key: experimentKey,
        status: "draft",
        description: "contract test",
        variants: [
          {
            id: "A",
            weight: 50,
            config: { headline: "A" },
          },
          {
            id: "B",
            weight: 50,
            config: { headline: "B" },
          },
        ],
      }),
    });

    const createResponse = await postAdminExperiments(createRequest, {} as never);
    const createBody = (await createResponse.json()) as {
      data?: {
        id?: string;
        key?: string;
        status?: string;
      };
    };

    expect(createResponse.status).toBe(200);
    expect(createBody.data?.key).toBe(experimentKey);
    expect(createBody.data?.status).toBe("draft");

    const experimentId = createBody.data?.id;
    expect(typeof experimentId).toBe("string");

    const updateRequest = new Request(
      `http://localhost:3001/api/admin/experiments/${encodeURIComponent(experimentId ?? "")}`,
      {
        method: "PUT",
        headers: {
          authorization: `Bearer ${process.env.ADMIN_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          status: "running",
          description: "updated",
          variants: [
            {
              id: "A",
              weight: 40,
              config: { headline: "A2" },
            },
            {
              id: "B",
              weight: 60,
              config: { headline: "B2" },
            },
          ],
        }),
      },
    );

    const updateResponse = await putAdminExperiment(updateRequest, {
      params: Promise.resolve({ id: experimentId ?? "" }),
    });
    const updateBody = (await updateResponse.json()) as {
      data?: {
        status?: string;
        description?: string | null;
      };
    };

    expect(updateResponse.status).toBe(200);
    expect(updateBody.data?.status).toBe("running");
    expect(updateBody.data?.description).toBe("updated");
  });
});
