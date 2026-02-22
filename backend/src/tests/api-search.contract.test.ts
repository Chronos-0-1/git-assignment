import { describe, expect, it } from "vitest";
import { GET as getArticles } from "@/app/api/articles/route";
import { GET as getSearch } from "@/app/api/search/route";

function toSearchTerm(title: string) {
  const first = title.trim().split(/\s+/)[0] ?? "";
  const candidate = first.slice(0, 2).trim();
  return candidate.length >= 2 ? candidate : "ar";
}

describe("GET /api/search contract", () => {
  it("returns { items, pageInfo } shape for valid q", async () => {
    const listRequest = new Request(
      "http://localhost:3001/api/articles?page=1&pageSize=1&sort=newest",
      { method: "GET" },
    );
    const listResponse = await getArticles(listRequest, {} as never);
    const listBody = (await listResponse.json()) as {
      items: Array<{ title: string }>;
    };

    const q = toSearchTerm(listBody.items[0]?.title ?? "");
    const request = new Request(
      `http://localhost:3001/api/search?q=${encodeURIComponent(q)}&page=1&pageSize=10`,
      { method: "GET" },
    );

    const response = await getSearch(request, {} as never);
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

  it("returns BAD_REQUEST for short q", async () => {
    const request = new Request("http://localhost:3001/api/search?q=a&page=1&pageSize=10", {
      method: "GET",
    });

    const response = await getSearch(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string; message?: string };
    };

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });
});
