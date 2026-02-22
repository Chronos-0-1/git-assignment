import { afterEach, describe, expect, it } from "vitest";
import { GET as getArticles } from "@/app/api/articles/route";
import { GET as getAdminSystem } from "@/app/api/admin/system/route";
import { POST as postOpsAlerts } from "@/app/api/ops/cron/alerts/route";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getVersion } from "@/app/api/version/route";

const previousAdminLimit = process.env.RATE_LIMIT_ADMIN_MAX;
const previousAdminWindow = process.env.RATE_LIMIT_ADMIN_WINDOW_SEC;
const previousCorsAllowedOrigins = process.env.CORS_ALLOWED_ORIGINS;
const previousAllowedOrigins = process.env.ALLOWED_ORIGINS;
const previousRateLimitEnabled = process.env.RATE_LIMIT_ENABLED;
const previousOpsLimit = process.env.RATE_LIMIT_OPS_MAX;
const previousOpsWindow = process.env.RATE_LIMIT_OPS_WINDOW_SEC;
const previousCronSecret = process.env.CRON_SECRET;
const previousAlertsEnabled = process.env.ALERTS_ENABLED;

afterEach(() => {
  process.env.RATE_LIMIT_ADMIN_MAX = previousAdminLimit;
  process.env.RATE_LIMIT_ADMIN_WINDOW_SEC = previousAdminWindow;
  process.env.CORS_ALLOWED_ORIGINS = previousCorsAllowedOrigins;
  process.env.ALLOWED_ORIGINS = previousAllowedOrigins;
  process.env.RATE_LIMIT_ENABLED = previousRateLimitEnabled;
  process.env.RATE_LIMIT_OPS_MAX = previousOpsLimit;
  process.env.RATE_LIMIT_OPS_WINDOW_SEC = previousOpsWindow;
  process.env.CRON_SECRET = previousCronSecret;
  process.env.ALERTS_ENABLED = previousAlertsEnabled;
});

describe("operations hardening", () => {
  it("returns health with DB check", async () => {
    const request = new Request("http://localhost:3001/api/health");
    const response = await getHealth(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual(
      expect.objectContaining({
        data: expect.objectContaining({
          ok: true,
          checks: expect.objectContaining({ db: "up" }),
        }),
      }),
    );
    expect(response.headers.get("x-request-id")).toBeTruthy();
  });

  it("propagates incoming x-request-id", async () => {
    process.env.CORS_ALLOWED_ORIGINS = "https://app.example.com";
    process.env.ALLOWED_ORIGINS = "";

    const request = new Request("http://localhost:3001/api/articles", {
      headers: {
        "x-request-id": "req-fixed-id",
        origin: "https://app.example.com",
      },
    });

    const response = await getArticles(request, {} as never);

    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBe("req-fixed-id");
    expect(response.headers.get("access-control-allow-origin")).toBe(
      "https://app.example.com",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("uses ALLOWED_ORIGINS alias when configured", async () => {
    process.env.CORS_ALLOWED_ORIGINS = "";
    process.env.ALLOWED_ORIGINS = "https://alias.example.com";

    const request = new Request("http://localhost:3001/api/articles", {
      headers: {
        origin: "https://alias.example.com",
      },
    });

    const response = await getArticles(request, {} as never);

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(
      "https://alias.example.com",
    );
  });

  it("does not allow wildcard origins", async () => {
    process.env.CORS_ALLOWED_ORIGINS = "*";
    process.env.ALLOWED_ORIGINS = "";

    const request = new Request("http://localhost:3001/api/articles", {
      headers: {
        origin: "https://evil.example.com",
      },
    });

    const response = await getArticles(request, {} as never);

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("returns version metadata", async () => {
    process.env.APP_ENV = "test";
    process.env.APP_GIT_SHA = "abc123";
    process.env.APP_BUILD_TIME = "2026-02-14T00:00:00.000Z";

    const request = new Request("http://localhost:3001/api/version");
    const response = await getVersion(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      data: {
        appEnv: "test",
        gitSha: "abc123",
        buildTime: "2026-02-14T00:00:00.000Z",
      },
    });
  });

  it("applies rate limit on admin endpoints", async () => {
    process.env.RATE_LIMIT_ADMIN_MAX = "1";
    process.env.RATE_LIMIT_ADMIN_WINDOW_SEC = "60";

    const requestFactory = () =>
      new Request("http://localhost:3001/api/admin/system", {
        headers: {
          authorization: `Bearer ${process.env.ADMIN_API_KEY}`,
          "x-forwarded-for": "203.0.113.10",
        },
      });

    const first = await getAdminSystem(requestFactory(), {} as never);
    const second = await getAdminSystem(requestFactory(), {} as never);
    const secondBody = await second.json();

    expect(first.status).toBe(200);
    expect(second.status).toBe(429);
    expect(secondBody.error?.code).toBe("TOO_MANY_REQUESTS");
    expect(second.headers.get("retry-after")).toBeTruthy();
  });

  it("applies rate limit on ops cron endpoints", async () => {
    process.env.RATE_LIMIT_ENABLED = "1";
    process.env.RATE_LIMIT_OPS_MAX = "1";
    process.env.RATE_LIMIT_OPS_WINDOW_SEC = "600";
    process.env.CRON_SECRET = "ops-test-secret";
    process.env.ALERTS_ENABLED = "0";

    const requestFactory = () =>
      new Request("http://localhost:3001/api/ops/cron/alerts", {
        method: "POST",
        headers: {
          "x-cron-secret": "ops-test-secret",
          "x-forwarded-for": "198.51.100.10",
        },
      });

    const first = await postOpsAlerts(requestFactory(), {} as never);
    const second = await postOpsAlerts(requestFactory(), {} as never);
    const secondBody = await second.json();

    expect(first.status).toBe(200);
    expect(second.status).toBe(429);
    expect(secondBody.error?.code).toBe("TOO_MANY_REQUESTS");
    expect(second.headers.get("retry-after")).toBeTruthy();
  });
});
