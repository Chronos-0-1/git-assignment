import { randomUUID } from "node:crypto";
import { EntitlementStatus } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { POST as forgotPasswordRoute } from "@/app/api/auth/password/forgot/route";
import { POST as resetPasswordRoute } from "@/app/api/auth/password/reset/route";
import { POST as mergeUsersRoute } from "@/app/api/admin/users/merge/route";
import { hmacSha256 } from "@/lib/hmac";
import { prisma } from "@/lib/prisma";

interface SignupResult {
  userId: string;
  email: string;
  token: string;
}

async function signup(prefix: string, password = "Test1234!!"): Promise<SignupResult> {
  const email = `${prefix}-${randomUUID()}@example.com`;
  const response = await signupRoute(
    new Request("http://localhost:3001/api/auth/signup", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
      }),
    }),
    {} as never,
  );

  expect(response.status).toBe(200);
  const body = await response.json();

  return {
    userId: String(body.data.user.id),
    email,
    token: String(body.data.token),
  };
}

describe("password reset + admin merge", () => {
  beforeEach(() => {
    process.env.MAIL_ENABLED = "0";
  });

  it("forgot password endpoint always returns 200 ok", async () => {
    const unknownResponse = await forgotPasswordRoute(
      new Request("http://localhost:3001/api/auth/password/forgot", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: `unknown-${randomUUID()}@example.com` }),
      }),
      {} as never,
    );
    expect(unknownResponse.status).toBe(200);
    await expect(unknownResponse.json()).resolves.toMatchObject({ data: { ok: true } });

    const account = await signup("password-forgot-existing");

    const existingResponse = await forgotPasswordRoute(
      new Request("http://localhost:3001/api/auth/password/forgot", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: account.email }),
      }),
      {} as never,
    );
    expect(existingResponse.status).toBe(200);
    await expect(existingResponse.json()).resolves.toMatchObject({ data: { ok: true } });
  });

  it("resets password with hashed reset token and revokes existing sessions", async () => {
    const account = await signup("password-reset-flow", "OldPass1234!!");
    const rawToken = `prt_${randomUUID().replace(/-/g, "")}`;
    const tokenHash = hmacSha256(rawToken);

    await prisma.passwordResetToken.create({
      data: {
        userId: account.userId,
        tokenHash,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
      select: { id: true },
    });

    const resetResponse = await resetPasswordRoute(
      new Request("http://localhost:3001/api/auth/password/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token: rawToken,
          newPassword: "NewPass1234!!",
        }),
      }),
      {} as never,
    );
    expect(resetResponse.status).toBe(200);
    await expect(resetResponse.json()).resolves.toMatchObject({ data: { ok: true } });

    const meWithOldToken = await meRoute(
      new Request("http://localhost:3001/api/auth/me", {
        method: "GET",
        headers: {
          authorization: `Bearer ${account.token}`,
        },
      }),
      {} as never,
    );
    expect(meWithOldToken.status).toBe(401);

    const oldLoginResponse = await loginRoute(
      new Request("http://localhost:3001/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: account.email,
          password: "OldPass1234!!",
        }),
      }),
      {} as never,
    );
    expect(oldLoginResponse.status).toBe(401);

    const newLoginResponse = await loginRoute(
      new Request("http://localhost:3001/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: account.email,
          password: "NewPass1234!!",
        }),
      }),
      {} as never,
    );
    expect(newLoginResponse.status).toBe(200);
  });

  it("supports admin merge dryRun and execute, then blocks source session", async () => {
    const source = await signup("merge-source");
    const target = await signup("merge-target");

    await prisma.oAuthAccount.create({
      data: {
        provider: "google",
        providerUserId: `google_${randomUUID().replace(/-/g, "")}`,
        userId: source.userId,
        email: source.email,
      },
      select: { id: true },
    });

    const entitlement = await prisma.entitlement.create({
      data: {
        key: `pro_${randomUUID().replace(/-/g, "")}`,
        description: "merge test entitlement",
      },
      select: { id: true, key: true },
    });

    await prisma.userEntitlement.create({
      data: {
        userId: source.userId,
        entitlementId: entitlement.id,
        status: EntitlementStatus.ACTIVE,
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        sourceRef: "test:source",
      },
      select: { id: true },
    });

    await prisma.userEntitlement.create({
      data: {
        userId: target.userId,
        entitlementId: entitlement.id,
        status: EntitlementStatus.EXPIRED,
        startedAt: new Date(),
        expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
        sourceRef: "test:target",
      },
      select: { id: true },
    });

    const dryRunResponse = await mergeUsersRoute(
      new Request("http://localhost:3001/api/admin/users/merge", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.ADMIN_API_KEY}`,
        },
        body: JSON.stringify({
          sourceUserId: source.userId,
          targetUserId: target.userId,
          dryRun: true,
        }),
      }),
      {} as never,
    );
    expect(dryRunResponse.status).toBe(200);
    const dryRunBody = await dryRunResponse.json();
    expect(dryRunBody.data.summary.oauthAccountsToMove).toBe(1);
    expect(dryRunBody.data.summary.entitlementsToMerge).toBe(1);

    const executeResponse = await mergeUsersRoute(
      new Request("http://localhost:3001/api/admin/users/merge", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.ADMIN_API_KEY}`,
        },
        body: JSON.stringify({
          sourceUserId: source.userId,
          targetUserId: target.userId,
          dryRun: false,
        }),
      }),
      {} as never,
    );
    expect(executeResponse.status).toBe(200);
    await expect(executeResponse.json()).resolves.toMatchObject({
      data: { ok: true, merged: true },
    });

    const mergedSource = await prisma.user.findUnique({
      where: { id: source.userId },
      select: {
        status: true,
        mergedIntoUserId: true,
      },
    });
    expect(mergedSource?.status).toBe("merged");
    expect(mergedSource?.mergedIntoUserId).toBe(target.userId);

    const movedOauth = await prisma.oAuthAccount.findFirst({
      where: {
        userId: target.userId,
      },
      select: { id: true },
    });
    expect(movedOauth).not.toBeNull();

    const sourceActiveSessions = await prisma.userSession.count({
      where: {
        userId: source.userId,
        revokedAt: null,
      },
    });
    expect(sourceActiveSessions).toBe(0);

    const meWithSourceToken = await meRoute(
      new Request("http://localhost:3001/api/auth/me", {
        method: "GET",
        headers: {
          authorization: `Bearer ${source.token}`,
        },
      }),
      {} as never,
    );
    expect(meWithSourceToken.status).toBe(401);

    const targetEntitlement = await prisma.userEntitlement.findFirst({
      where: {
        userId: target.userId,
        entitlementId: entitlement.id,
      },
      select: {
        status: true,
      },
    });
    expect(targetEntitlement?.status).toBe(EntitlementStatus.ACTIVE);
  });
});
