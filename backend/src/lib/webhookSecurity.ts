import { timingSafeEqual } from "node:crypto";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

export function timingSafeEqualStr(expected: string, actual: string) {
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(actual);

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, actualBuffer);
}

export function enforceMaxBodySize(request: Request, maxBytes: number) {
  const contentLengthHeader = request.headers.get("content-length");
  if (!contentLengthHeader) return;

  const parsed = Number(contentLengthHeader);
  if (!Number.isFinite(parsed) || parsed <= 0) return;

  if (parsed > maxBytes) {
    throw new ApiError(
      API_ERROR_CODE.PAYLOAD_TOO_LARGE,
      `Payload too large. Max ${maxBytes} bytes allowed.`,
      413,
    );
  }
}

export async function readRequestTextWithMaxSize(request: Request, maxBytes: number) {
  enforceMaxBodySize(request, maxBytes);
  const rawBody = await request.text();
  const actualSize = Buffer.byteLength(rawBody, "utf8");
  if (actualSize > maxBytes) {
    throw new ApiError(
      API_ERROR_CODE.PAYLOAD_TOO_LARGE,
      `Payload too large. Max ${maxBytes} bytes allowed.`,
      413,
    );
  }
  return rawBody;
}
