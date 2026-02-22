import crypto from "node:crypto";

function toAmzDate(date: Date) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

function toDateStamp(date: Date) {
  return toAmzDate(date).slice(0, 8);
}

function sha256Hex(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function hmac(key: Buffer | string, value: string) {
  return crypto.createHmac("sha256", key).update(value).digest();
}

function encodeRfc3986(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodePath(path: string) {
  return path
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeRfc3986(segment))
    .join("/");
}

function buildSigningKey(secretAccessKey: string, dateStamp: string, region: string) {
  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  return hmac(kService, "aws4_request");
}

export interface CreateR2PresignedUploadUrlInput {
  endpoint: string;
  bucket: string;
  key: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  expiresInSec: number;
  now?: Date;
}

export function createR2PresignedUploadUrl(input: CreateR2PresignedUploadUrlInput) {
  const now = input.now ?? new Date();
  const url = new URL(input.endpoint);
  const amzDate = toAmzDate(now);
  const dateStamp = toDateStamp(now);
  const credentialScope = `${dateStamp}/${input.region}/s3/aws4_request`;

  const endpointPath = url.pathname.replace(/\/+$/, "");
  const objectPath = encodePath(`${input.bucket}/${input.key}`);
  const canonicalUri = `${endpointPath}/${objectPath}`.replace(/\/{2,}/g, "/");
  const signedHeaders = "host";

  const query = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${input.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(input.expiresInSec),
    "X-Amz-SignedHeaders": signedHeaders,
  });

  const canonicalQuery = [...query.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${encodeRfc3986(key)}=${encodeRfc3986(value)}`)
    .join("&");

  const canonicalHeaders = `host:${url.host}\n`;
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = buildSigningKey(input.secretAccessKey, dateStamp, input.region);
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");

  query.set("X-Amz-Signature", signature);

  return `${url.origin}${canonicalUri}?${query.toString()}`;
}

export function buildPublicAssetUrl(baseUrl: string, assetKey: string) {
  const trimmedBase = baseUrl.replace(/\/+$/, "");
  return `${trimmedBase}/${encodePath(assetKey)}`;
}
