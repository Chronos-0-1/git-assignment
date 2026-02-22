import type { CronJobNameDTO } from "../src/contracts";
import { prisma } from "../src/lib/prisma";
import { runCronJob } from "../src/cron/runner";

interface CleanupOptions {
  force: boolean;
}

function parseBooleanFlag(raw: string | undefined, fallback: boolean) {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function parseOptions(argv: string[]): CleanupOptions {
  let force = false;

  for (const arg of argv) {
    if (arg === "--force") {
      force = true;
      continue;
    }

    if (arg.startsWith("--force=")) {
      force = parseBooleanFlag(arg.slice("--force=".length), false);
    }
  }

  return { force };
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  const jobs: CronJobNameDTO[] = [
    "cleanup_rate_limits",
    "cleanup_audit_logs",
    "cleanup_webhook_events",
  ];

  const results = [] as Array<{
    jobName: CronJobNameDTO;
    status: "performed" | "deduped" | "skipped";
    runId: string | null;
    stats?: Record<string, unknown>;
    reason?: string;
  }>;

  for (const jobName of jobs) {
    const result = await runCronJob(jobName, {
      trigger: "external",
      force: options.force,
      requestId: `cleanup:${jobName}:${Date.now()}`,
    });

    results.push({
      jobName,
      status: result.status,
      runId: result.runId,
      stats: result.stats,
      reason: result.reason,
    });
  }

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        options,
        results,
      },
      null,
      2,
    ),
  );
  process.stdout.write("\n");
}

main()
  .catch((error) => {
    process.stderr.write(`cleanup failed: ${error instanceof Error ? error.message : "unknown"}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
