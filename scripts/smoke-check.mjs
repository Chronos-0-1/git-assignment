const TIMEOUT_MS = 10000;

function normalize(value) {
  return (value || "").trim();
}

function trimSlash(url) {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

function buildUrl(base, path) {
  return `${trimSlash(base)}${path}`;
}

async function fetchWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { method: "GET", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function expectStatus(name, url, expectedStatuses) {
  const response = await fetchWithTimeout(url);
  const ok = expectedStatuses.includes(response.status);
  if (!ok) {
    throw new Error(`${name}:unexpected_status:${response.status}`);
  }
  console.log(`[smoke] ${name} status=${response.status}`);
}

async function expectHealth(url) {
  const response = await fetchWithTimeout(url);
  if (response.status !== 200) {
    throw new Error(`api_health:unexpected_status:${response.status}`);
  }
  const json = await response.json();
  if (!(json && json.data && json.data.ok === true)) {
    throw new Error("api_health:invalid_payload_shape");
  }
  console.log("[smoke] api_health status=200 shape_ok=true");
}

async function expectArticles(url) {
  const response = await fetchWithTimeout(url);
  if (response.status !== 200) {
    throw new Error(`api_articles:unexpected_status:${response.status}`);
  }
  const json = await response.json();
  if (!json || !Array.isArray(json.items)) {
    throw new Error("api_articles:invalid_payload_shape");
  }
  console.log(`[smoke] api_articles status=200 items_count=${json.items.length}`);
}

async function main() {
  const required = ["PUBLIC_APP_BASE_URL", "API_BASE_URL"];
  const missing = required.filter((key) => !normalize(process.env[key]));
  if (missing.length > 0) {
    console.error("[smoke] missing required environment variables:");
    for (const key of missing) {
      console.error(`- ${key}`);
    }
    process.exit(1);
  }

  const publicBase = normalize(process.env.PUBLIC_APP_BASE_URL);
  const apiBase = normalize(process.env.API_BASE_URL);

  await expectStatus("public_home", buildUrl(publicBase, "/"), [200, 304]);
  await expectStatus("assetlinks", buildUrl(publicBase, "/.well-known/assetlinks.json"), [200]);
  await expectStatus("aasa", buildUrl(publicBase, "/.well-known/apple-app-site-association"), [200]);
  await expectHealth(buildUrl(apiBase, "/api/health"));
  await expectArticles(buildUrl(apiBase, "/api/articles?page=1&pageSize=1"));

  console.log("[smoke] all checks passed");
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "unexpected_failure";
  console.error(`[smoke] failed: ${message}`);
  process.exit(1);
});
