import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";

interface BackupOptions {
  outDir: string;
}

function readArgValue(prefix: string): string | null {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith(prefix)) {
      return arg.slice(prefix.length);
    }
  }
  return null;
}

function resolveBackupOptions(): BackupOptions {
  const argOutDir = readArgValue("--outDir=");
  const envOutDir = process.env.SQLITE_BACKUP_DIR?.trim();
  const outDir = argOutDir?.trim() || envOutDir || "backups";
  return { outDir };
}

function timestamp() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  const hour = String(now.getUTCHours()).padStart(2, "0");
  const minute = String(now.getUTCMinutes()).padStart(2, "0");
  const second = String(now.getUTCSeconds()).padStart(2, "0");
  return `${year}${month}${day}-${hour}${minute}${second}`;
}

function resolveSqlitePath(databaseUrl: string): string | null {
  if (!databaseUrl.startsWith("file:")) {
    return null;
  }

  const withoutPrefix = databaseUrl.slice("file:".length);
  const withoutQuery = withoutPrefix.split("?")[0] ?? "";
  if (!withoutQuery) {
    return null;
  }

  if (path.isAbsolute(withoutQuery)) {
    return withoutQuery;
  }

  // Prisma interprets relative sqlite paths from schema directory (`backend/prisma`).
  return path.resolve(process.cwd(), "prisma", withoutQuery);
}

function readDatabaseUrlFromDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fsSync.existsSync(envPath)) return "";
  const content = fsSync.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    if (key !== "DATABASE_URL") continue;
    const value = line.slice(idx + 1).trim();
    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      return value.slice(1, -1);
    }
    return value;
  }
  return "";
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim() || readDatabaseUrlFromDotEnv();
  const sqlitePath = resolveSqlitePath(databaseUrl);
  if (!sqlitePath) {
    process.stdout.write(
      JSON.stringify(
        {
          ok: true,
          skipped: true,
          reason: "DATABASE_URL is not sqlite file: URL",
        },
        null,
        2,
      ),
    );
    process.stdout.write("\n");
    return;
  }

  const options = resolveBackupOptions();
  const outDirPath = path.resolve(process.cwd(), options.outDir);
  await fs.mkdir(outDirPath, { recursive: true });

  const sourceBaseName = path.basename(sqlitePath);
  const extension = path.extname(sourceBaseName) || ".db";
  const baseName = sourceBaseName.endsWith(extension)
    ? sourceBaseName.slice(0, -extension.length)
    : sourceBaseName;
  const backupName = `${baseName}-${timestamp()}${extension}`;
  const backupPath = path.join(outDirPath, backupName);

  await fs.copyFile(sqlitePath, backupPath);

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        databaseFile: sqlitePath,
        backupFile: backupPath,
      },
      null,
      2,
    ),
  );
  process.stdout.write("\n");
}

main().catch((error) => {
  process.stderr.write(
    `backup-sqlite failed: ${error instanceof Error ? error.message : "unknown"}\n`,
  );
  process.exitCode = 1;
});
