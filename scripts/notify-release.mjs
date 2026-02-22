const argv = process.argv.slice(2);

function parseArgs(args) {
  const out = {};
  for (let i = 0; i < args.length; i += 1) {
    const current = args[i];
    if (!current.startsWith("--")) continue;
    const key = current.slice(2);
    const next = args[i + 1];
    if (next && !next.startsWith("--")) {
      out[key] = next;
      i += 1;
    } else {
      out[key] = "1";
    }
  }
  return out;
}

function valueOf(args, key, fallback = "") {
  const fromArg = (args[key] || "").trim();
  if (fromArg) return fromArg;
  const fromEnv = (process.env[key] || "").trim();
  if (fromEnv) return fromEnv;
  return fallback;
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`notify_http_${response.status}`);
  }
}

async function main() {
  const args = parseArgs(argv);
  const platform = valueOf(args, "platform", valueOf(args, "RELEASE_PLATFORM", "unknown"));
  const envName = valueOf(args, "env", valueOf(args, "RELEASE_ENV", "unknown"));
  const status = valueOf(args, "status", valueOf(args, "RELEASE_STATUS", "unknown"));
  const release = valueOf(args, "release", valueOf(args, "RELEASE_VERSION", "unknown"));
  const runUrl = valueOf(
    args,
    "run-url",
    valueOf(
      args,
      "GITHUB_RUN_URL",
      `${process.env.GITHUB_SERVER_URL || ""}/${process.env.GITHUB_REPOSITORY || ""}/actions/runs/${process.env.GITHUB_RUN_ID || ""}`,
    ),
  );

  const slackWebhook = (process.env.SLACK_WEBHOOK_URL || "").trim();
  const discordWebhook = (process.env.DISCORD_WEBHOOK_URL || "").trim();

  if (!slackWebhook && !discordWebhook) {
    console.log("[notify] skip (no webhook configured)");
    process.exit(0);
  }

  const title = `[release] ${platform} ${envName} ${status}`;
  const summary = `${title}\nrelease=${release}\nrun=${runUrl || "n/a"}`;

  if (slackWebhook) {
    await postJson(slackWebhook, { text: summary });
  }

  if (discordWebhook) {
    await postJson(discordWebhook, { content: summary });
  }

  console.log("[notify] sent");
}

main().catch(() => {
  console.error("[notify] failed");
  process.exit(1);
});
