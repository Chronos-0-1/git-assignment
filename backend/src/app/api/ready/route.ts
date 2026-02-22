import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withApiHandler(async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      "Database is unavailable.",
      503,
    );
  }

  return dataResponse({
    ok: true,
  });
});
