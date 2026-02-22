import { createHmac } from "node:crypto";

function resolvePepper() {
  const explicit = process.env.PII_HASH_PEPPER?.trim();
  if (explicit) return explicit;

  const fallback = process.env.AUTH_TOKEN_PEPPER?.trim();
  if (fallback) return fallback;

  return "dev-only-pepper";
}

export function hmacSha256(value: string, pepper = resolvePepper()) {
  return createHmac("sha256", pepper).update(value).digest("hex");
}
