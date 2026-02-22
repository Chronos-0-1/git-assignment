import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { POST as sendVerificationRoute } from "@/app/api/auth/email/send-verification/route";
import { POST as verifyEmailRoute } from "@/app/api/auth/email/verify/route";
import { hmacSha256 } from "@/lib/hmac";
import { prisma } from "@/lib/prisma";

interface SignupResult {
  userId: string;
  email: string;
  token: string;
}

async function signup(prefix: string, website = ""): Promise<SignupResult> {
  const email = `${prefix}-${randomUUID()}@example.com`;
  const response = await signupRoute(
    new Request("http://localhost:3001/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email,
        password: "Test1234!!",
        website,
      }),
    }),
    {} as never,
  );

  if (website) {
    expect(response.status).toBe(400);
    return {
      userId: "",
      email,
      token: "",
    };
  }

  expect(response.status).toBe(200);
  const body = await response.json();
  return {
    userId: String(body.data.user.id),
    email,
    token: String(body.data.token),
  };
}

describe("email verification + signup anti-abuse", () => {
  beforeEach(() => {
    process.env.MAIL_ENABLED = "0";
  });

  it("signup sets emailVerified=false and /api/auth/me returns the field", async () => {
    const account = await signup("verify-me");
    const meResponse = await meRoute(
      new Request("http://localhost:3001/api/auth/me", {
        method: "GET",
        headers: {
          authorization: `Bearer ${account.token}`,
        },
      }),
      {} as never,
    );
    expect(meResponse.status).toBe(200);
    const meBody = await meResponse.json();
    expect(meBody.data.user.emailVerified).toBe(false);
  });

  it("send-verification requires authentication", async () => {
    const response = await sendVerificationRoute(
      new Request("http://localhost:3001/api/auth/email/send-verification", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({}),
      }),
      {} as never,
    );

    expect(response.status).toBe(401);
  });

  it("verify endpoint marks emailVerified=true when token is valid", async () => {
    const account = await signup("verify-token");
    const rawToken = `evt_${randomUUID().replace(/-/g, "")}`;

    await prisma.emailVerificationToken.create({
      data: {
        userId: account.userId,
        tokenHash: hmacSha256(rawToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
      select: { id: true },
    });

    const verifyResponse = await verifyEmailRoute(
      new Request("http://localhost:3001/api/auth/email/verify", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          token: rawToken,
        }),
      }),
      {} as never,
    );

    expect(verifyResponse.status).toBe(200);
    await expect(verifyResponse.json()).resolves.toMatchObject({
      data: { ok: true },
    });

    const meResponse = await meRoute(
      new Request("http://localhost:3001/api/auth/me", {
        method: "GET",
        headers: {
          authorization: `Bearer ${account.token}`,
        },
      }),
      {} as never,
    );
    expect(meResponse.status).toBe(200);
    const meBody = await meResponse.json();
    expect(meBody.data.user.emailVerified).toBe(true);
  });

  it("signup honeypot blocks non-empty website", async () => {
    const response = await signupRoute(
      new Request("http://localhost:3001/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: `honeypot-${randomUUID()}@example.com`,
          password: "Test1234!!",
          website: "https://bot.example.com",
        }),
      }),
      {} as never,
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error?.code).toBe("BAD_REQUEST");
  });
});
