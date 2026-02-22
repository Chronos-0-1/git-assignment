import { createHash } from "node:crypto";

export function hashBlocks(blocks: unknown) {
  const serialized = JSON.stringify(blocks ?? null);
  return createHash("sha256").update(serialized).digest("hex");
}

