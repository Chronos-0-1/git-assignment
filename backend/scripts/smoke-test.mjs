const baseUrl = process.argv[2]?.trim() || process.env.BASE_URL?.trim();

if (!baseUrl) {
  throw new Error("Usage: node scripts/smoke-test.mjs <baseUrl>");
}

async function fetchJson(pathname) {
  const url = new URL(pathname, baseUrl).toString();
  const response = await fetch(url, {
    headers: {
      "x-request-id": `smoke-${Date.now()}`,
    },
  });
  const text = await response.text();

  if (!response.ok) {
    throw new Error(`${url} -> ${response.status} ${text}`);
  }

  return {
    url,
    status: response.status,
    body: text,
  };
}

const checks = [
  "/api/health",
  "/api/version",
  "/api/articles?page=1&pageSize=2",
];

for (const check of checks) {
  const result = await fetchJson(check);
  console.log(`[smoke] ${result.status} ${result.url}`);
  console.log(result.body);
}
