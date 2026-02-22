import { prisma } from "../src/lib/prisma";
import {
  createMissingVariantsForAllAssets,
  isAssetVariantsEnabled,
} from "../src/services/assets/variants";

interface ScriptOptions {
  limit?: number;
  onlyMissing: boolean;
}

function parseBooleanFlag(raw: string | undefined, fallback: boolean) {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function parsePositiveInt(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return Math.floor(parsed);
}

function parseArgs(argv: string[]): ScriptOptions {
  let limit: number | undefined;
  let onlyMissing = true;

  for (const arg of argv) {
    if (arg.startsWith("--limit=")) {
      limit = parsePositiveInt(arg.slice("--limit=".length));
      continue;
    }

    if (arg.startsWith("--onlyMissing=")) {
      onlyMissing = parseBooleanFlag(arg.slice("--onlyMissing=".length), true);
    }
  }

  return {
    limit,
    onlyMissing,
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (!isAssetVariantsEnabled()) {
    process.stdout.write(
      JSON.stringify(
        {
          ok: true,
          variantsEnabled: false,
          message: "ASSET_VARIANTS_ENABLED is disabled. Backfill skipped.",
        },
        null,
        2,
      ),
    );
    process.stdout.write("\n");
    return;
  }

  const result = await createMissingVariantsForAllAssets({
    limit: options.limit,
    onlyMissing: options.onlyMissing,
  });

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        variantsEnabled: true,
        options,
        ...result,
      },
      null,
      2,
    ),
  );
  process.stdout.write("\n");
}

main()
  .catch((error) => {
    process.stderr.write(
      `backfill-asset-variants failed: ${error instanceof Error ? error.message : "unknown"}\n`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
