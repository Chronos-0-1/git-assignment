import { describe, expect, it } from "vitest";
import { GET as getArticles } from "@/app/api/articles/route";

describe("GET /api/articles search/filter query contract", () => {
  it("supports q/tags/authors/magazine/sort with list contract", async () => {
    const request = new Request(
      "http://localhost:3001/api/articles?q=ar&tags=cinema,photography&authors=unknown&magazine=arte-cinema-issue-01&sort=latest&page=1&pageSize=10",
      { method: "GET" },
    );

    const response = await getArticles(request, {} as never);
    const body = (await response.json()) as {
      items: Array<Record<string, unknown>>;
      pageInfo: Record<string, unknown>;
    };

    expect(response.status).toBe(200);
    expect(Array.isArray(body.items)).toBe(true);
    expect(typeof body.pageInfo.page).toBe("number");
    expect(typeof body.pageInfo.pageSize).toBe("number");
    expect(typeof body.pageInfo.totalItems).toBe("number");
    expect(typeof body.pageInfo.totalPages).toBe("number");
    expect(typeof body.pageInfo.hasNextPage).toBe("boolean");
    expect(typeof body.pageInfo.hasPreviousPage).toBe("boolean");
  });

  it("supports sort=oldest alias", async () => {
    const request = new Request(
      "http://localhost:3001/api/articles?q=ar&sort=oldest&page=1&pageSize=5",
      { method: "GET" },
    );

    const response = await getArticles(request, {} as never);
    const body = (await response.json()) as {
      items: Array<Record<string, unknown>>;
      pageInfo: Record<string, unknown>;
    };

    expect(response.status).toBe(200);
    expect(Array.isArray(body.items)).toBe(true);
    expect(typeof body.pageInfo.totalItems).toBe("number");
  });

  it("returns BAD_REQUEST when q exceeds max length", async () => {
    const q = "a".repeat(81);
    const request = new Request(
      `http://localhost:3001/api/articles?q=${q}&page=1&pageSize=10`,
      { method: "GET" },
    );

    const response = await getArticles(request, {} as never);
    const body = (await response.json()) as {
      error?: {
        code?: string;
      };
    };

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });
});
