import { describe, expect, it } from "vitest";
import { GET as getArticles } from "@/app/api/articles/route";
import { GET as getMagazines } from "@/app/api/magazines/route";
import { GET as getMagazineBySlug } from "@/app/api/magazines/[slug]/route";

describe("public read API cache contract", () => {
  it("returns cache headers and supports 304 for /api/articles", async () => {
    const firstRequest = new Request(
      "http://localhost:3001/api/articles?page=1&pageSize=2&sort=newest",
      { method: "GET" },
    );
    const firstResponse = await getArticles(firstRequest, {} as never);

    expect(firstResponse.status).toBe(200);
    expect(firstResponse.headers.get("cache-control")).toContain("public");
    expect(firstResponse.headers.get("cache-control")).toContain("max-age=60");

    const etag = firstResponse.headers.get("etag");
    expect(etag).toBeTruthy();

    const secondRequest = new Request(
      "http://localhost:3001/api/articles?page=1&pageSize=2&sort=newest",
      {
        method: "GET",
        headers: {
          "if-none-match": etag ?? "",
        },
      },
    );
    const secondResponse = await getArticles(secondRequest, {} as never);

    expect(secondResponse.status).toBe(304);
    expect(secondResponse.headers.get("etag")).toBe(etag);
  });

  it("returns cache headers and supports 304 for /api/magazines/:slug", async () => {
    const listRequest = new Request("http://localhost:3001/api/magazines", {
      method: "GET",
    });
    const listResponse = await getMagazines(listRequest, {} as never);
    const listBody = (await listResponse.json()) as {
      items: Array<{ slug: string }>;
    };

    expect(listResponse.status).toBe(200);
    expect(Array.isArray(listBody.items)).toBe(true);
    expect(listBody.items.length).toBeGreaterThan(0);

    const slug = listBody.items[0]?.slug;
    expect(typeof slug).toBe("string");

    const firstDetailRequest = new Request(
      `http://localhost:3001/api/magazines/${slug}`,
      { method: "GET" },
    );
    const firstDetailResponse = await getMagazineBySlug(firstDetailRequest, {
      params: Promise.resolve({ slug }),
    } as never);

    expect(firstDetailResponse.status).toBe(200);
    expect(firstDetailResponse.headers.get("cache-control")).toContain("public");
    expect(firstDetailResponse.headers.get("cache-control")).toContain("max-age=300");

    const etag = firstDetailResponse.headers.get("etag");
    expect(etag).toBeTruthy();

    const secondDetailRequest = new Request(
      `http://localhost:3001/api/magazines/${slug}`,
      {
        method: "GET",
        headers: {
          "if-none-match": etag ?? "",
        },
      },
    );
    const secondDetailResponse = await getMagazineBySlug(secondDetailRequest, {
      params: Promise.resolve({ slug }),
    } as never);

    expect(secondDetailResponse.status).toBe(304);
    expect(secondDetailResponse.headers.get("etag")).toBe(etag);
  });
});
