import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withApiHandler(async () => {
  const dbCheckStartedAt = Date.now();

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Database connectivity check failed.",
      503,
    );
  }

  return dataResponse({
    ok: true,
    checks: {
      db: "up",
    },
    dbLatencyMs: Date.now() - dbCheckStartedAt,
    now: new Date().toISOString(),
  });
});
