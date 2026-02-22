import { describe, expect, it } from "vitest";
import { GET as getAdminContent } from "@/app/api/admin/content/route";
import { GET as getAdminSystem } from "@/app/api/admin/system/route";

describe("admin RBAC rules", () => {
  it("returns 401 when no authorization header is provided", async () => {
    const request = new Request("http://localhost:3001/api/admin/system", {
      method: "GET",
    });

    const response = await getAdminSystem(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("returns 401 when token is invalid", async () => {
    const request = new Request("http://localhost:3001/api/admin/system", {
      method: "GET",
      headers: {
        Authorization: "Bearer invalid-token",
      },
    });

    const response = await getAdminSystem(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("returns 403 when editor token calls admin-only route", async () => {
    const request = new Request("http://localhost:3001/api/admin/system", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
      },
    });

    const response = await getAdminSystem(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error?.code).toBe("FORBIDDEN");
  });

  it("allows editor token on editor/admin route", async () => {
    const request = new Request("http://localhost:3001/api/admin/content", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
      },
    });

    const response = await getAdminContent(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data?.role).toBe("editor");
  });
});
