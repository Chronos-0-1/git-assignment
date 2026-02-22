import fs from "node:fs/promises";
import path from "node:path";

const projectRoot = process.cwd();

const REQUIRED_PATHS = [
  "fastlane/Snapfile",
  "fastlane/Screengrabfile",
  "fastlane/screenshots/README.md",
  "fastlane/metadata/android/ko-KR/images/README.md",
  "fastlane/metadata/android/en-US/images/README.md",
];

function enabled() {
  return (process.env.SCREENSHOTS_REQUIRED || "").trim() === "1";
}

async function exists(fullPath) {
  try {
    await fs.access(fullPath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!enabled()) {
    console.log("[screenshots] skip (SCREENSHOTS_REQUIRED!=1)");
    process.exit(0);
  }

  const missing = [];
  for (const relativePath of REQUIRED_PATHS) {
    const fullPath = path.join(projectRoot, relativePath);
    if (!(await exists(fullPath))) {
      missing.push(relativePath);
    }
  }

  if (missing.length > 0) {
    console.error("[screenshots] missing required scaffold files:");
    for (const relativePath of missing) {
      console.error(`- ${relativePath}`);
    }
    process.exit(1);
  }

  console.log("[screenshots] scaffold validation passed");
}

main().catch(() => {
  console.error("[screenshots] validation failed");
  process.exit(1);
});
