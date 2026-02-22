import { dataResponse, withApiHandler } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readBuildTime() {
  const raw = process.env.APP_BUILD_TIME?.trim();
  if (!raw) {
    return null;
  }

  const timestamp = Date.parse(raw);
  if (Number.isNaN(timestamp)) {
    return raw;
  }

  return new Date(timestamp).toISOString();
}

export const GET = withApiHandler(async () => {
  return dataResponse({
    appEnv: process.env.APP_ENV?.trim() || process.env.NODE_ENV || "development",
    gitSha: process.env.APP_GIT_SHA?.trim() || "dev",
    buildTime: readBuildTime(),
  });
});
