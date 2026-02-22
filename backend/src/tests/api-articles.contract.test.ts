import { describe, expect, it } from "vitest";
import { GET as getArticles } from "@/app/api/articles/route";

describe("GET /api/articles contract", () => {
  it("returns { items, pageInfo } shape", async () => {
    const request = new Request(
      "http://localhost:3001/api/articles?page=1&pageSize=2&sort=newest",
      { method: "GET" },
    );

    const response = await getArticles(request, {} as never);
    const body = (await response.json()) as {
      items: Array<Record<string, unknown>>;
      pageInfo: Record<string, unknown>;
    };

    expect(response.status).toBe(200);
    expect(Array.isArray(body.items)).toBe(true);
    expect(body.items.length).toBeGreaterThan(0);

    const firstItem = body.items[0];
    expect(typeof firstItem.slug).toBe("string");
    expect(typeof firstItem.title).toBe("string");
    expect(typeof firstItem.summary).toBe("string");
    expect(typeof firstItem.publishedAt).toBe("string");
    expect(typeof firstItem.author).toBe("object");

    expect(typeof body.pageInfo.page).toBe("number");
    expect(typeof body.pageInfo.pageSize).toBe("number");
    expect(typeof body.pageInfo.totalItems).toBe("number");
    expect(typeof body.pageInfo.totalPages).toBe("number");
    expect(typeof body.pageInfo.hasNextPage).toBe("boolean");
    expect(typeof body.pageInfo.hasPreviousPage).toBe("boolean");
  });
});
