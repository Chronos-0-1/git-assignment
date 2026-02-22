import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const cwd = process.cwd();
const sourcePath = path.resolve(cwd, "src/lib/readingSettingsModel.ts");
const outputPath = path.resolve(cwd, "scripts/.tmp-reading-settings-model.mjs");

const source = await fs.readFile(sourcePath, "utf8");
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: sourcePath,
});

await fs.writeFile(outputPath, transpiled.outputText, "utf8");

const moduleUrl = `${pathToFileURL(outputPath).href}?v=${Date.now()}`;
const model = await import(moduleUrl);
await fs.unlink(outputPath).catch(() => {});

const defaults = model.createDefaultReadingSettings();
assert.equal(defaults.version, 1);
assert.equal(defaults.fontScale, 1);
assert.equal(defaults.lineHeight, 1.75);
assert.equal(defaults.contentWidth, "normal");
assert.equal(defaults.theme, "system");
assert.equal(defaults.motion, "system");

const sanitized = model.sanitizeReadingSettings({
  version: 999,
  fontScale: 5,
  lineHeight: 0.2,
  contentWidth: "invalid",
  theme: "bad",
  motion: "none",
});

assert.equal(sanitized.version, 1);
assert.equal(sanitized.fontScale, 1.3);
assert.equal(sanitized.lineHeight, 1.5);
assert.equal(sanitized.contentWidth, "normal");
assert.equal(sanitized.theme, "system");
assert.equal(sanitized.motion, "system");

const restored = model.deserializeReadingSettings(
  JSON.stringify({
    version: 1,
    fontScale: 1.1,
    lineHeight: 1.85,
    contentWidth: "wide",
    theme: "dark",
    motion: "reduce",
  }),
);

assert.equal(restored.fontScale, 1.1);
assert.equal(restored.lineHeight, 1.85);
assert.equal(restored.contentWidth, "wide");
assert.equal(restored.theme, "dark");
assert.equal(restored.motion, "reduce");

const patched = model.patchReadingSettings(restored, {
  fontScale: 0.1,
  lineHeight: 9,
  contentWidth: "narrow",
});
assert.equal(patched.fontScale, 0.9);
assert.equal(patched.lineHeight, 2);
assert.equal(patched.contentWidth, "narrow");

console.log("smoke:reading-settings OK");
