import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const distDir = path.join(rootDir, "dist");

async function collectFiles(dir, base = dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const out = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await collectFiles(fullPath, base)));
      continue;
    }
    if (!entry.isFile()) continue;
    const stat = await fs.stat(fullPath);
    out.push({
      relativePath: path.relative(base, fullPath).replace(/\\/g, "/"),
      size: stat.size,
    });
  }
  return out;
}

function formatBytes(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KiB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MiB`;
}

async function main() {
  try {
    await fs.access(distDir);
  } catch {
    console.log("[dist] skip (dist directory not found)");
    process.exit(0);
  }

  const files = await collectFiles(distDir);
  if (files.length === 0) {
    console.log("[dist] no files found");
    process.exit(0);
  }

  const total = files.reduce((sum, file) => sum + file.size, 0);
  const top = [...files].sort((a, b) => b.size - a.size).slice(0, 10);
  const mapCount = files.filter((file) => file.relativePath.endsWith(".map")).length;

  console.log(`[dist] total_files=${files.length} total_size=${formatBytes(total)} map_files=${mapCount}`);
  for (const file of top) {
    console.log(`[dist] top ${formatBytes(file.size)} ${file.relativePath}`);
  }
}

main().catch(() => {
  console.error("[dist] failed to report size");
  process.exit(1);
});
