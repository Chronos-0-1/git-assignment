import { randomBytes } from "node:crypto";
import { sha256Hex } from "@/security/hash";

const DEFAULT_PREVIEW_SALT = "dev-preview-token-salt";

function resolvePreviewTokenSalt() {
  const configured = process.env.PREVIEW_TOKEN_SALT?.trim();
  if (configured) return configured;
  return DEFAULT_PREVIEW_SALT;
}

export function generatePreviewToken() {
  return randomBytes(32).toString("base64url");
}

export function hashPreviewToken(token: string) {
  return sha256Hex(`${resolvePreviewTokenSalt()}:${token}`);
}
