import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";
import { spawn, spawnSync } from "node:child_process";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

type DatabaseProvider = "postgres" | "sqlite";

interface BackupOptions {
  upload: boolean;
  outDir: string;
  backupEnv: string;
  s3Prefix: string;
}

interface BackupArtifact {
  provider: DatabaseProvider;
  filePath: string;
  fileName: string;
}

interface BackupManifest {
  schemaVersion: number;
  env: string;
  provider: DatabaseProvider;
  createdAt: string;
  gitSha: string;
  fileName: string;
  fileSizeBytes: number;
  rowCounts: Record<string, number>;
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

function resolveOptions(): BackupOptions {
  const upload = hasFlag("--upload");
  const outDir = readArgValue("--outDir=")?.trim() || process.env.SQLITE_BACKUP_DIR?.trim() || "backups";
  const backupEnv =
    readArgValue("--backup-env=")?.trim() ||
    process.env.BACKUP_ENV?.trim() ||
    process.env.APP_ENV?.trim() ||
    process.env.NODE_ENV?.trim() ||
    "unknown";
  const s3Prefix = readArgValue("--s3-prefix=")?.trim() || process.env.BACKUP_S3_PREFIX?.trim() || "arte/backups";

  return {
    upload,
    outDir,
    backupEnv: sanitizeFileSegment(backupEnv),
    s3Prefix: trimSlashes(s3Prefix),
  };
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

function timestampUtc(): string {
  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const hh = String(now.getUTCHours()).padStart(2, "0");
  const min = String(now.getUTCMinutes()).padStart(2, "0");
  const ss = String(now.getUTCSeconds()).padStart(2, "0");
  return `${yyyy}${mm}${dd}-${hh}${min}${ss}`;
}

function detectDatabaseProvider(databaseUrl: string): DatabaseProvider {
  const normalized = databaseUrl.toLowerCase();
  if (normalized.startsWith("postgres://") || normalized.startsWith("postgresql://")) {
    return "postgres";
  }
  if (normalized.startsWith("file:") || normalized.includes("sqlite")) {
    return "sqlite";
  }
  throw new Error("Unsupported DATABASE_URL scheme for backup");
}

function resolveSqlitePath(databaseUrl: string): string {
  const withoutPrefix = databaseUrl.slice("file:".length);
  const withoutQuery = withoutPrefix.split("?")[0] ?? "";
  if (!withoutQuery) {
    throw new Error("Invalid sqlite DATABASE_URL path");
  }

  if (path.isAbsolute(withoutQuery)) {
    return withoutQuery;
  }

  return path.resolve(process.cwd(), "prisma", withoutQuery);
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

function resolveGitSha(): string {
  const fromEnv = process.env.GITHUB_SHA?.trim() || process.env.APP_GIT_SHA?.trim();
  if (fromEnv) {
    return sanitizeFileSegment(fromEnv.slice(0, 12));
  }

  const result = spawnSync("git", ["rev-parse", "--short", "HEAD"], {
    stdio: ["ignore", "pipe", "ignore"],
    encoding: "utf8",
  });

  if (result.status === 0 && result.stdout) {
    return sanitizeFileSegment(result.stdout.trim());
  }

  return "unknown";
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

async function collectRowCounts(): Promise<Record<string, number>> {
  const tables = ["User", "Article", "Author", "Tag", "Magazine", "WebhookEvent", "SubscriptionSyncJob"];
  const counts: Record<string, number> = {};

  for (const table of tables) {
    try {
      const rows = await prisma.$queryRawUnsafe<Array<{ count: unknown }>>(
        `SELECT COUNT(*) AS count FROM "${table}"`,
      );
      counts[table] = toCount(rows[0]?.count);
    } catch {
      // Ignore missing tables or provider-specific errors.
    }
  }

  return counts;
}

async function createBackupArtifact(
  provider: DatabaseProvider,
  databaseUrl: string,
  outDirPath: string,
  backupEnv: string,
  gitSha: string,
): Promise<BackupArtifact> {
  const timestamp = timestampUtc();
  const extension = provider === "postgres" ? "dump" : "db";
  const fileName = `db-${backupEnv}-${timestamp}-${gitSha}.${extension}`;
  const filePath = path.join(outDirPath, fileName);

  if (provider === "postgres") {
    await runCommand("pg_dump", ["--format=custom", "--no-owner", "--no-acl", "--file", filePath, databaseUrl]);
    return { provider, filePath, fileName };
  }

  const sqlitePath = resolveSqlitePath(databaseUrl);
  await fs.copyFile(sqlitePath, filePath);
  return { provider, filePath, fileName };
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

function joinS3Key(...parts: string[]): string {
  return parts
    .map((part) => trimSlashes(part))
    .filter((part) => part.length > 0)
    .join("/");
}

async function uploadFile(
  client: S3Client,
  bucket: string,
  key: string,
  filePath: string,
  contentType: string,
) {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: fsSync.createReadStream(filePath),
      ContentType: contentType,
    }),
  );
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const options = resolveOptions();
  const provider = detectDatabaseProvider(databaseUrl);
  const outDirPath = path.resolve(process.cwd(), options.outDir);
  const gitSha = resolveGitSha();

  await fs.mkdir(outDirPath, { recursive: true });

  const artifact = await createBackupArtifact(provider, databaseUrl, outDirPath, options.backupEnv, gitSha);
  const stat = await fs.stat(artifact.filePath);
  const rowCounts = await collectRowCounts();

  const manifest: BackupManifest = {
    schemaVersion: 1,
    env: options.backupEnv,
    provider,
    createdAt: new Date().toISOString(),
    gitSha,
    fileName: artifact.fileName,
    fileSizeBytes: stat.size,
    rowCounts,
  };

  const manifestPath = path.join(outDirPath, artifact.fileName.replace(/\.[^.]+$/, "") + ".manifest.json");
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  let uploaded = false;
  let backupObjectKey: string | null = null;
  let manifestObjectKey: string | null = null;

  if (options.upload) {
    const bucket = process.env.BACKUP_S3_BUCKET?.trim();
    if (!bucket) {
      throw new Error("BACKUP_S3_BUCKET is required when --upload is set");
    }

    const client = buildS3Client();
    backupObjectKey = joinS3Key(options.s3Prefix, options.backupEnv, artifact.fileName);
    manifestObjectKey = joinS3Key(
      options.s3Prefix,
      options.backupEnv,
      path.basename(manifestPath),
    );

    await uploadFile(client, bucket, backupObjectKey, artifact.filePath, "application/octet-stream");
    await uploadFile(client, bucket, manifestObjectKey, manifestPath, "application/json");
    uploaded = true;
  }

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        provider,
        env: options.backupEnv,
        backupFile: path.relative(process.cwd(), artifact.filePath),
        manifestFile: path.relative(process.cwd(), manifestPath),
        uploaded,
        backupObjectKey,
        manifestObjectKey,
      },
      null,
      2,
    ) + "\n",
  );
}

main()
  .catch((error) => {
    const message = error instanceof Error ? sanitizeErrorMessage(error.message) : "unknown";
    process.stderr.write(`backup failed: ${message}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
