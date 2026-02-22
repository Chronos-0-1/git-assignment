import { getRequestId, REQUEST_ID_HEADER } from "@/lib/requestContext";

export { REQUEST_ID_HEADER };

export function resolveRequestId(request: Request) {
  return getRequestId(request);
}

export function getOrCreateRequestId(request: Request) {
  return resolveRequestId(request);
}

export function attachRequestIdHeader(response: Response, requestId: string) {
  response.headers.set(REQUEST_ID_HEADER, requestId);
}
