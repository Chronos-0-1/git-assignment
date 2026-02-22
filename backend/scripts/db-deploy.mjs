#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function readDatabaseUrlFromDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return "";
  const content = fs.readFileSync(envPath, "utf8");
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

function resolveSchemaPath() {
  const databaseUrl = process.env.DATABASE_URL || readDatabaseUrlFromDotEnv();
  if (!databaseUrl.trim()) {
    return "prisma/schema.prisma";
  }
  if (databaseUrl.startsWith("file:")) {
    return "prisma/schema.prisma";
  }
  return "prisma/postgres/schema.prisma";
}

const schemaPath = resolveSchemaPath();
const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["prisma", "migrate", "deploy", "--schema", schemaPath],
  {
    stdio: "inherit",
    env: process.env,
  },
);

if (result.error) {
  process.stderr.write(`db deploy failed: ${result.error.message}\n`);
  process.exit(1);
}

process.exit(result.status ?? 1);
