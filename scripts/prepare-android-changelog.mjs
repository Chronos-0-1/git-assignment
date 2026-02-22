import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const androidMetadataRoot = path.join(rootDir, "fastlane", "metadata", "android");

function normalize(value) {
  return (value || "").trim();
}

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const versionCode = normalize(process.env.ANDROID_VERSION_CODE);
  if (!versionCode) {
    console.error("[changelog] missing required environment variable:");
    console.error("- ANDROID_VERSION_CODE");
    process.exit(1);
  }

  const entries = await fs.readdir(androidMetadataRoot, { withFileTypes: true });
  const localeDirs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();

  if (localeDirs.length === 0) {
    console.error("[changelog] no locale directories found under fastlane/metadata/android");
    process.exit(1);
  }

  const missingTemplateLocales = [];
  let preparedCount = 0;

  for (const locale of localeDirs) {
    const localeDir = path.join(androidMetadataRoot, locale);
    const templateCandidates = [
      path.join(localeDir, "changelog.txt"),
      path.join(localeDir, "release_notes.txt"),
    ];
    const templatePath = (
      await Promise.all(templateCandidates.map(async (candidate) => ((await exists(candidate)) ? candidate : null)))
    ).find(Boolean);

    if (!templatePath) {
      missingTemplateLocales.push(locale);
      continue;
    }

    const changelogDir = path.join(localeDir, "changelogs");
    await fs.mkdir(changelogDir, { recursive: true });

    const targetPath = path.join(changelogDir, `${versionCode}.txt`);
    await fs.copyFile(templatePath, targetPath);
    preparedCount += 1;
  }

  if (missingTemplateLocales.length > 0) {
    console.error("[changelog] missing changelog template for locales:");
    for (const locale of missingTemplateLocales) {
      console.error(`- ${locale}`);
    }
    process.exit(1);
  }

  console.log(`[changelog] prepared ${preparedCount} locale changelog files for versionCode=${versionCode}`);
}

main().catch(() => {
  console.error("[changelog] failed to prepare Android changelog files");
  process.exit(1);
});
