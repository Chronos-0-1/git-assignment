import { GetObjectCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";
import { spawn } from "node:child_process";
import fsSync from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import zlib from "node:zlib";

type DatabaseProvider = "postgres" | "sqlite";

interface RestoreOptions {
  fromS3Latest: boolean;
  backupFile: string | null;
  backupEnv: string;
  s3Prefix: string;
}

interface VerifySummary {
  rowCounts: Record<string, number>;
  sampleArticleFound: boolean;
}

const prisma = new PrismaClient();

function readArgValue(prefix: string): string | null {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith(prefix)) {
      return arg.slice(prefix.length);
    }
  }
  return null;
}

function hasFlag(flag: string): boolean {
  return process.argv.slice(2).includes(flag);
}

function sanitizeErrorMessage(input: string): string {
  return input
    .replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, "postgres://***@")
    .replace(/(password=)[^\s]+/gi, "$1***")
    .replace(/(AWS_SECRET_ACCESS_KEY=)[^\s]+/gi, "$1***")
    .replace(/(AWS_ACCESS_KEY_ID=)[^\s]+/gi, "$1***")
    .replace(/(DATABASE_URL=)[^\s]+/gi, "$1***");
}

function sanitizeFileSegment(input: string): string {
  const sanitized = input.replace(/[^a-zA-Z0-9._-]/g, "-");
  return sanitized.length > 0 ? sanitized : "unknown";
}

function trimSlashes(input: string): string {
  return input.replace(/^\/+|\/+$/g, "");
}

function toCount(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  }
  if (typeof value === "bigint") {
    return Number(value >= BigInt(0) ? value : BigInt(0));
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
  }
  return 0;
}

function detectDatabaseProvider(databaseUrl: string): DatabaseProvider {
  const normalized = databaseUrl.toLowerCase();
  if (normalized.startsWith("postgres://") || normalized.startsWith("postgresql://")) {
    return "postgres";
  }
  if (normalized.startsWith("file:") || normalized.includes("sqlite")) {
    return "sqlite";
  }
  throw new Error("Unsupported DATABASE_URL scheme for restore verification");
}

function resolveOptions(): RestoreOptions {
  const backupFileArg = readArgValue("--backup-file=")?.trim();
  const fromS3Latest = hasFlag("--from-s3-latest") || process.env.BACKUP_FROM_S3 === "1";
  const backupEnv =
    readArgValue("--backup-env=")?.trim() ||
    process.env.BACKUP_ENV?.trim() ||
    process.env.APP_ENV?.trim() ||
    "unknown";
  const s3Prefix = readArgValue("--s3-prefix=")?.trim() || process.env.BACKUP_S3_PREFIX?.trim() || "arte/backups";

  return {
    fromS3Latest,
    backupFile: backupFileArg || null,
    backupEnv: sanitizeFileSegment(backupEnv),
    s3Prefix: trimSlashes(s3Prefix),
  };
}

function buildS3Client() {
  const endpoint = process.env.BACKUP_S3_ENDPOINT?.trim() || undefined;
  const region = process.env.BACKUP_S3_REGION?.trim() || process.env.AWS_REGION?.trim() || "auto";

  const accessKeyId =
    process.env.AWS_ACCESS_KEY_ID?.trim() || process.env.S3_ACCESS_KEY_ID?.trim() || undefined;
  const secretAccessKey =
    process.env.AWS_SECRET_ACCESS_KEY?.trim() || process.env.S3_SECRET_ACCESS_KEY?.trim() || undefined;
  const sessionToken = process.env.AWS_SESSION_TOKEN?.trim() || undefined;

  return new S3Client({
    region,
    endpoint,
    forcePathStyle: Boolean(endpoint),
    credentials:
      accessKeyId && secretAccessKey
        ? {
            accessKeyId,
            secretAccessKey,
            sessionToken,
          }
        : undefined,
  });
}

function joinS3Key(...parts: string[]) {
  return parts
    .map((part) => trimSlashes(part))
    .filter((part) => part.length > 0)
    .join("/");
}

async function downloadLatestBackupFromS3(options: RestoreOptions): Promise<{ localPath: string; objectKey: string }> {
  const bucket = process.env.BACKUP_S3_BUCKET?.trim();
  if (!bucket) {
    throw new Error("BACKUP_S3_BUCKET is required to download backups from S3");
  }

  const client = buildS3Client();
  const prefix = joinS3Key(options.s3Prefix, options.backupEnv);

  const listed = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
      MaxKeys: 200,
    }),
  );

  const candidate =
    listed.Contents?.filter((item) => item.Key && item.LastModified)
      .filter((item) => {
        const key = item.Key ?? "";
        return key.endsWith(".dump") || key.endsWith(".sql") || key.endsWith(".sql.gz");
      })
      .sort((a, b) => (b.LastModified?.getTime() ?? 0) - (a.LastModified?.getTime() ?? 0))[0] ?? null;

  if (!candidate?.Key) {
    throw new Error("No backup artifact found in S3 prefix");
  }

  const fileName = path.basename(candidate.Key);
  const localPath = path.join(os.tmpdir(), `restore-${Date.now()}-${fileName}`);

  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: candidate.Key,
    }),
  );

  if (!(response.Body instanceof Readable)) {
    throw new Error("S3 backup body is not readable");
  }

  await pipeline(response.Body, fsSync.createWriteStream(localPath));

  return {
    localPath,
    objectKey: candidate.Key,
  };
}

async function runCommand(command: string, args: string[], envOverrides: Record<string, string> = {}) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ["ignore", "ignore", "pipe"],
      env: {
        ...process.env,
        ...envOverrides,
      },
    });

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });

    child.on("error", (error) => {
      reject(error);
    });

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(sanitizeErrorMessage(stderr.trim() || `${command} exited with ${String(code)}`)));
    });
  });
}

async function restorePostgres(databaseUrl: string, backupFile: string): Promise<string> {
  if (backupFile.endsWith(".dump")) {
    await runCommand("pg_restore", [
      "--clean",
      "--if-exists",
      "--no-owner",
      "--no-privileges",
      "--dbname",
      databaseUrl,
      backupFile,
    ]);
    return backupFile;
  }

  if (backupFile.endsWith(".sql")) {
    await runCommand("psql", ["--set", "ON_ERROR_STOP=1", "--dbname", databaseUrl, "--file", backupFile]);
    return backupFile;
  }

  if (backupFile.endsWith(".sql.gz")) {
    const decompressedPath = backupFile.slice(0, -3);
    await pipeline(
      fsSync.createReadStream(backupFile),
      zlib.createGunzip(),
      fsSync.createWriteStream(decompressedPath),
    );
    await runCommand("psql", ["--set", "ON_ERROR_STOP=1", "--dbname", databaseUrl, "--file", decompressedPath]);
    return decompressedPath;
  }

  throw new Error("Unsupported backup file extension. Expected .dump, .sql, or .sql.gz");
}

async function runPrismaSmoke(): Promise<VerifySummary> {
  const rowCounts: Record<string, number> = {};
  const tables = ["User", "Article", "Author", "Tag", "Magazine", "WebhookEvent", "SubscriptionSyncJob"];
  let successfulChecks = 0;

  for (const table of tables) {
    try {
      const rows = await prisma.$queryRawUnsafe<Array<{ count: unknown }>>(
        `SELECT COUNT(*) AS count FROM "${table}"`,
      );
      rowCounts[table] = toCount(rows[0]?.count);
      successfulChecks += 1;
    } catch {
      // Ignore missing table for optional deployments.
    }
  }

  let sampleArticleFound = false;
  try {
    const sampleRows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
      'SELECT "id" FROM "Article" ORDER BY "updatedAt" DESC LIMIT 1',
    );
    sampleArticleFound = sampleRows.length > 0;
    successfulChecks += 1;
  } catch {
    // Ignore if table does not exist in this deployment.
  }

  if (successfulChecks === 0) {
    throw new Error("No smoke checks could be executed after restore");
  }

  const strictMode = process.env.RESTORE_VERIFY_REQUIRE_NON_EMPTY === "1";
  if (strictMode) {
    const totalRows = Object.values(rowCounts).reduce((sum, value) => sum + value, 0);
    if (totalRows <= 0) {
      throw new Error("Strict restore verification failed because all checked tables are empty");
    }
  }

  return {
    rowCounts,
    sampleArticleFound,
  };
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const provider = detectDatabaseProvider(databaseUrl);
  if (provider !== "postgres") {
    throw new Error("Restore drill currently supports postgres DATABASE_URL only");
  }

  const options = resolveOptions();

  let backupFile = options.backupFile;
  let downloadedObjectKey: string | null = null;

  if (!backupFile && options.fromS3Latest) {
    const downloaded = await downloadLatestBackupFromS3(options);
    backupFile = downloaded.localPath;
    downloadedObjectKey = downloaded.objectKey;
  }

  if (!backupFile) {
    throw new Error("Backup file is required. Use --backup-file=... or --from-s3-latest");
  }

  const resolvedBackupPath = path.resolve(process.cwd(), backupFile);
  const restoredInputPath = await restorePostgres(databaseUrl, resolvedBackupPath);
  const verifySummary = await runPrismaSmoke();

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        provider,
        backupFile: path.basename(resolvedBackupPath),
        restoredFrom: path.basename(restoredInputPath),
        downloadedObjectKey,
        verify: verifySummary,
      },
      null,
      2,
    ) + "\n",
  );
}

main()
  .catch((error) => {
    const message = error instanceof Error ? sanitizeErrorMessage(error.message) : "unknown";
    process.stderr.write(`restore-verify failed: ${message}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
