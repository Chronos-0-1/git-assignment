import { NextResponse } from "next/server";
import { createPreflightResponse, applyHttpPolicyHeaders } from "@/lib/http-policy";
import { attachRequestIdHeader, resolveRequestId } from "@/lib/request-id";

export function proxy(request: Request) {
  const requestId = resolveRequestId(request);

  if (request.method === "OPTIONS") {
    const response = createPreflightResponse(request);
    attachRequestIdHeader(response, requestId);
    response.headers.set("x-trace-id", "not-traced");
    return response;
  }

  const response = NextResponse.next();
  applyHttpPolicyHeaders(response, request);
  attachRequestIdHeader(response, requestId);
  return response;
}

export const config = {
  matcher: ["/api/:path*"],
};
