const baseUrl = process.env.APP_BASE_URL?.trim();
const cronSecret = process.env.CRON_SECRET?.trim();

if (!baseUrl) {
  throw new Error("APP_BASE_URL is required.");
}

if (!cronSecret) {
  throw new Error("CRON_SECRET is required.");
}

const endpoint = new URL("/api/cron/publish-scheduled", baseUrl).toString();

const response = await fetch(endpoint, {
  method: "POST",
  headers: {
    authorization: `Bearer ${cronSecret}`,
    "content-type": "application/json",
  },
});

const responseText = await response.text();

if (!response.ok) {
  throw new Error(`Cron publish failed: ${response.status} ${responseText}`);
}

console.log(`[cron.publish] ${response.status} ${responseText}`);
