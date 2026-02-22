import fs from "node:fs/promises";
import path from "node:path";

const projectRoot = process.cwd();
const PLACEHOLDER = "TODO_REPLACE_ME";

const REQUIRED_FILES = [
  "fastlane/metadata/ko-KR/description.txt",
  "fastlane/metadata/ko-KR/keywords.txt",
  "fastlane/metadata/ko-KR/release_notes.txt",
  "fastlane/metadata/en-US/description.txt",
  "fastlane/metadata/en-US/keywords.txt",
  "fastlane/metadata/en-US/release_notes.txt",
  "fastlane/metadata/android/ko-KR/title.txt",
  "fastlane/metadata/android/ko-KR/full_description.txt",
  "fastlane/metadata/android/ko-KR/short_description.txt",
  "fastlane/metadata/android/ko-KR/changelog.txt",
  "fastlane/metadata/android/en-US/title.txt",
  "fastlane/metadata/android/en-US/full_description.txt",
  "fastlane/metadata/android/en-US/short_description.txt",
  "fastlane/metadata/android/en-US/changelog.txt",
];

function isStrictMode() {
  return (process.env.STORE_METADATA_REQUIRED || "").trim() === "1";
}

async function main() {
  if (!isStrictMode()) {
    console.log("[metadata] skip (STORE_METADATA_REQUIRED!=1)");
    process.exit(0);
  }

  const missing = [];
  const hasPlaceholder = [];

  for (const relativePath of REQUIRED_FILES) {
    const fullPath = path.join(projectRoot, relativePath);
    let content = "";
    try {
      content = await fs.readFile(fullPath, "utf8");
    } catch {
      missing.push(relativePath);
      continue;
    }
    if (content.includes(PLACEHOLDER)) {
      hasPlaceholder.push(relativePath);
    }
  }

  if (missing.length > 0 || hasPlaceholder.length > 0) {
    if (missing.length > 0) {
      console.error("[metadata] missing files:");
      for (const file of missing) {
        console.error(`- ${file}`);
      }
    }
    if (hasPlaceholder.length > 0) {
      console.error("[metadata] placeholder remains:");
      for (const file of hasPlaceholder) {
        console.error(`- ${file}`);
      }
    }
    process.exit(1);
  }

  console.log("[metadata] validation passed");
}

main().catch(() => {
  console.error("[metadata] validation failed");
  process.exit(1);
});
