import { spawnSync } from "node:child_process";
import path from "node:path";

function run(cmd, args) {
  return spawnSync(cmd, args, { encoding: "utf8" });
}

function normalizePath(p) {
  return p.replace(/\\/g, "/");
}

function isEnvViolation(filePath) {
  const basename = path.posix.basename(filePath);
  const allowed = new Set([
    ".env.example",
    ".env.mobile.example",
    ".env.staging.example",
    ".env.production.example",
    ".env.staging",
    ".env.production",
  ]);
  if (allowed.has(basename)) return false;

  if (basename === ".env") return true;
  if (basename.endsWith(".local")) return true;
  if (basename.startsWith(".env.") && !basename.endsWith(".example")) return true;
  return false;
}

function findViolations(files) {
  const violations = [];
  for (const file of files) {
    const f = normalizePath(file);

    if (isEnvViolation(f)) {
      violations.push(f);
      continue;
    }
    if (/(^|\/)android\/app\/\.secrets\//.test(f)) {
      violations.push(f);
      continue;
    }
    if (/(^|\/)android\/app\/.*\.keystore$/i.test(f)) {
      violations.push(f);
      continue;
    }
    if (/(^|\/)android\/app\/play-key\.json$/i.test(f)) {
      violations.push(f);
      continue;
    }
    if (/(^|\/)ios\/.*\.(mobileprovision|p12|cer|keychain-db)$/i.test(f)) {
      violations.push(f);
      continue;
    }
    if (/(^|\/)(dev|staging|production)\.db(-journal|-wal|-shm)?$/i.test(f)) {
      violations.push(f);
      continue;
    }
  }
  return violations;
}

function main() {
  const probe = run("git", ["rev-parse", "--is-inside-work-tree"]);
  if (probe.status !== 0 || probe.stdout.trim() !== "true") {
    console.log("[repo] skip (not inside a git work tree)");
    process.exit(0);
  }

  const result = run("git", ["ls-files", "-z"]);
  if (result.status !== 0) {
    console.error("[repo] failed to list tracked files");
    process.exit(1);
  }

  const files = result.stdout.split("\u0000").filter(Boolean);
  const violations = findViolations(files);

  if (violations.length > 0) {
    console.error("[repo] sensitive tracked files detected:");
    for (const file of violations.sort()) {
      console.error(`- ${file}`);
    }
    process.exit(1);
  }

  console.log("[repo] sensitive file validation passed");
}

main();
