import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { StorageDriver } from "@/lib/storage/types";

interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
}

let cachedClient: S3Client | null = null;
let cachedConfig: S3Config | null = null;

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

function encodeKeyPath(key: string) {
  return key
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function resolveS3Config(): S3Config {
  if (cachedConfig) return cachedConfig;

  const endpoint = (process.env.S3_ENDPOINT?.trim() || process.env.R2_ENDPOINT?.trim() || "");
  const region = process.env.S3_REGION?.trim() || process.env.R2_REGION?.trim() || "auto";
  const bucket = (process.env.S3_BUCKET?.trim() || process.env.R2_BUCKET?.trim() || "");
  const accessKeyId =
    process.env.S3_ACCESS_KEY_ID?.trim() || process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey =
    process.env.S3_SECRET_ACCESS_KEY?.trim() ||
    process.env.R2_SECRET_ACCESS_KEY?.trim() ||
    "";
  const publicBaseUrl =
    process.env.S3_PUBLIC_BASE_URL?.trim() ||
    process.env.ASSET_PUBLIC_BASE_URL?.trim() ||
    "";

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "S3 asset storage is not configured.");
  }

  cachedConfig = {
    endpoint: trimTrailingSlash(endpoint),
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl: trimTrailingSlash(publicBaseUrl),
  };
  return cachedConfig;
}

function getS3Client() {
  if (cachedClient) return cachedClient;
  const config = resolveS3Config();
  cachedClient = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: true,
  });
  return cachedClient;
}

function toS3PublicUrl(key: string) {
  const config = resolveS3Config();
  return `${config.publicBaseUrl}/${encodeKeyPath(key)}`;
}

async function bodyToBuffer(body: unknown): Promise<Buffer> {
  if (!body) {
    return Buffer.alloc(0);
  }

  if (Buffer.isBuffer(body)) {
    return body;
  }

  if (body instanceof Uint8Array) {
    return Buffer.from(body);
  }

  if (
    typeof body === "object" &&
    body !== null &&
    "transformToByteArray" in body &&
    typeof (body as { transformToByteArray?: () => Promise<Uint8Array> }).transformToByteArray ===
      "function"
  ) {
    const bytes = await (
      body as { transformToByteArray: () => Promise<Uint8Array> }
    ).transformToByteArray();
    return Buffer.from(bytes);
  }

  if (
    typeof body === "object" &&
    body !== null &&
    "arrayBuffer" in body &&
    typeof (body as { arrayBuffer?: () => Promise<ArrayBuffer> }).arrayBuffer === "function"
  ) {
    const arrayBuffer = await (
      body as { arrayBuffer: () => Promise<ArrayBuffer> }
    ).arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  if (typeof body === "object" && body !== null && "on" in body) {
    const streamBody = body as NodeJS.ReadableStream;
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      streamBody.on("data", (chunk) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      streamBody.on("end", () => resolve());
      streamBody.on("error", (error) => reject(error));
    });
    return Buffer.concat(chunks);
  }

  throw new ApiError(API_ERROR_CODE.INTERNAL, "Unsupported object stream type.");
}

export const s3StorageDriver: StorageDriver = {
  async putObject(input) {
    const config = resolveS3Config();
    const client = getS3Client();

    try {
      await client.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: input.key,
          Body: input.body,
          ContentType: input.contentType,
        }),
      );
    } catch {
      throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to upload asset to storage.");
    }

    return {
      publicUrl: toS3PublicUrl(input.key),
    };
  },

  async deleteObject(input) {
    const config = resolveS3Config();
    const client = getS3Client();

    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: config.bucket,
          Key: input.key,
        }),
      );
    } catch {
      throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to delete asset from storage.");
    }
  },

  async getObject(input) {
    const config = resolveS3Config();
    const client = getS3Client();

    try {
      const output = await client.send(
        new GetObjectCommand({
          Bucket: config.bucket,
          Key: input.key,
        }),
      );

      return {
        body: await bodyToBuffer(output.Body),
        contentType: output.ContentType ?? undefined,
      };
    } catch (error) {
      const statusCode =
        typeof error === "object" &&
        error !== null &&
        "$metadata" in error &&
        typeof (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode ===
          "number"
          ? (error as { $metadata: { httpStatusCode: number } }).$metadata.httpStatusCode
          : undefined;

      if (statusCode === 404) {
        throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Asset file not found.");
      }
      throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to load asset from storage.");
    }
  },

  getPublicUrl(key: string) {
    return toS3PublicUrl(key);
  },
};
