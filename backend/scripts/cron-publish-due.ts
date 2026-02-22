async function main() {
  const baseUrl = process.env.APP_BASE_URL?.trim() || "http://127.0.0.1:3201";
  const cronSecret = process.env.CRON_SECRET?.trim();

  if (!cronSecret) {
    throw new Error("CRON_SECRET is required.");
  }

  const endpoint = new URL("/api/internal/cron/publish-due", baseUrl).toString();

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "x-cron-secret": cronSecret,
    },
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorCode =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      payload.error &&
      typeof payload.error === "object" &&
      "code" in payload.error &&
      typeof payload.error.code === "string"
        ? payload.error.code
        : "UNKNOWN";
    throw new Error(`cron publish-due failed: ${response.status} (${errorCode})`);
  }

  const processed =
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    payload.data &&
    typeof payload.data === "object" &&
    "processed" in payload.data &&
    typeof payload.data.processed === "number"
      ? payload.data.processed
      : 0;

  console.log(`[cron.publish-due] status=${response.status} processed=${processed}`);
}

void main();
