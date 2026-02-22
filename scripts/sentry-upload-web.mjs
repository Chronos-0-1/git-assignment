import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const argv = new Set(process.argv.slice(2));
const validateOnly = argv.has("--validate-only");
const projectRoot = process.cwd();
const distDir = path.join(projectRoot, "dist");

function boolEnv(name) {
  return (process.env[name] || "").trim() === "1";
}

function normalize(value) {
  return (value || "").trim();
}

function resolveRelease() {
  const fromEnv = normalize(process.env.VITE_SENTRY_RELEASE);
  if (fromEnv) return fromEnv;

  const appVersion = normalize(process.env.VITE_APP_VERSION);
  const gitSha = normalize(process.env.VITE_GIT_SHA);
  if (appVersion || gitSha) {
    const normalizedVersion = appVersion || "0.0.0";
    const normalizedSha = (gitSha || "dev").slice(0, 12);
    return `${normalizedVersion}-${normalizedSha}`;
  }

  const fromTag = normalize(process.env.GITHUB_REF_NAME);
  if (fromTag) return fromTag;

  const fromSha = normalize(process.env.GITHUB_SHA);
  if (fromSha) return fromSha.slice(0, 12);

  return "";
}

function runSentryCli(args, options = {}) {
  const capture = options.capture === true;
  const result = spawnSync("npx", ["sentry-cli", ...args], {
    cwd: projectRoot,
    stdio: capture ? "pipe" : "inherit",
    encoding: capture ? "utf8" : undefined,
    env: process.env,
  });

  if (
    result.status !== 0 &&
    options.allowAlreadyExists === true &&
    `${result.stdout || ""}\n${result.stderr || ""}`.toLowerCase().includes("already exists")
  ) {
    return;
  }

  if (result.status !== 0) {
    if (capture) {
      if (result.stdout) process.stdout.write(result.stdout);
      if (result.stderr) process.stderr.write(result.stderr);
    }
    process.exit(result.status ?? 1);
  }
}

async function countMapFiles(dir) {
  let count = 0;
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      count += await countMapFiles(fullPath);
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".map")) {
      count += 1;
    }
  }
  return count;
}

async function removeMapFiles(dir) {
  let removed = 0;
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removed += await removeMapFiles(fullPath);
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".map")) {
      await fs.rm(fullPath);
      removed += 1;
    }
  }
  return removed;
}

async function main() {
  if (!boolEnv("SENTRY_UPLOAD")) {
    console.log("[sentry] skip (SENTRY_UPLOAD!=1)");
    process.exit(0);
  }

  const projectFromAlias = normalize(process.env.SENTRY_PROJECT);
  if (projectFromAlias && !normalize(process.env.SENTRY_PROJECT_WEB)) {
    process.env.SENTRY_PROJECT_WEB = projectFromAlias;
  }

  const required = ["SENTRY_AUTH_TOKEN", "SENTRY_ORG", "SENTRY_PROJECT_WEB"];
  const missing = required.filter((key) => !normalize(process.env[key]));
  if (missing.length > 0) {
    console.error("[sentry] missing required environment variables:");
    for (const key of missing) {
      console.error(`- ${key}`);
    }
    process.exit(1);
  }

  const release = resolveRelease();
  if (!release) {
    console.error("[sentry] missing release identifier (VITE_SENTRY_RELEASE or CI ref/sha)");
    process.exit(1);
  }

  if (validateOnly) {
    console.log("[sentry] validate-only check passed");
    process.exit(0);
  }

  try {
    await fs.access(distDir);
  } catch {
    console.error("[sentry] dist directory not found");
    process.exit(1);
  }

  const org = normalize(process.env.SENTRY_ORG);
  const project = normalize(process.env.SENTRY_PROJECT_WEB);
  const sentryUrl = normalize(process.env.SENTRY_URL);
  const environment = normalize(process.env.VITE_SENTRY_ENVIRONMENT);

  const baseArgs = [];
  if (sentryUrl) {
    baseArgs.push("--url", sentryUrl);
  }
  baseArgs.push("--org", org);

  runSentryCli([...baseArgs, "releases", "new", release], {
    allowAlreadyExists: true,
    capture: true,
  });
  runSentryCli([
    ...baseArgs,
    "--project",
    project,
    "releases",
    "files",
    release,
    "upload-sourcemaps",
    "dist",
    "--url-prefix",
    "~/",
    "--rewrite",
    "--validate",
  ]);
  runSentryCli([...baseArgs, "releases", "finalize", release]);

  if (environment === "staging" || environment === "production") {
    runSentryCli([...baseArgs, "releases", "deploys", release, "new", "-e", environment]);
  }

  const beforeCount = await countMapFiles(distDir);
  const removed = await removeMapFiles(distDir);
  const afterCount = Math.max(0, beforeCount - removed);
  console.log(`[sentry] sourcemap upload done, removed ${removed} map files, remaining ${afterCount}`);
}

main().catch(() => {
  console.error("[sentry] upload script failed");
  process.exit(1);
});
