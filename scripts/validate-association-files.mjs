import fs from "node:fs/promises";
import path from "node:path";

const REQUIRED_FILES = [
  "public/.well-known/apple-app-site-association",
  "public/apple-app-site-association",
  "public/.well-known/assetlinks.json",
];

const PLACEHOLDER_PATTERN = /TODO_REPLACE_/;

async function readFileText(relativePath) {
  const fullPath = path.resolve(process.cwd(), relativePath);
  return {
    relativePath,
    fullPath,
    text: await fs.readFile(fullPath, "utf8"),
  };
}

async function main() {
  const files = await Promise.all(REQUIRED_FILES.map((file) => readFileText(file)));

  for (const file of files) {
    try {
      JSON.parse(file.text);
    } catch (error) {
      console.error(`Invalid JSON in ${file.relativePath}`);
      process.exit(1);
    }
  }

  const placeholderFiles = files
    .filter((file) => PLACEHOLDER_PATTERN.test(file.text))
    .map((file) => file.relativePath);

  if (placeholderFiles.length > 0) {
    console.error("Deep link association placeholders are still present:");
    for (const file of placeholderFiles) {
      console.error(`- ${file}`);
    }
    process.exit(1);
  }

  console.log("Deep link association files are valid and placeholder-free.");
}

main().catch((error) => {
  console.error("Failed to validate association files.");
  process.exit(1);
});
