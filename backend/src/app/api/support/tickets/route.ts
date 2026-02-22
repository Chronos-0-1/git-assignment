import { createSupportTicketBodySchema } from "@/contracts";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import { validateBody } from "@/lib/validate";
import { createSupportTicket } from "@/repositories/supportTickets";
import {
  buildRateLimitedResponse,
  consumeFixedWindowRateLimit,
} from "@/security/rateLimit";
import { resolveSupportSubject } from "@/security/supportSubject";
import { sanitizeSupportDiagnostics } from "@/support/diagnostics";

export const runtime = "nodejs";

const DEFAULT_SUPPORT_TICKET_PER_HOUR = 5;
const DEFAULT_SUPPORT_TICKET_PER_DAY = 20;

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function buildRateLimitIdentifier(request: Request, subjectIdHash: string | null, subjectType: string) {
  if (subjectIdHash) {
    return `${subjectType}:${subjectIdHash.slice(0, 32)}`;
  }

  const ip = getClientIp(request) ?? "unknown";
  return `ip:${ip}`;
}

export const POST = withApiHandler(async (request) => {
  const body = await validateBody(request, createSupportTicketBodySchema);
  const subject = await resolveSupportSubject(request);

  const rateLimitIdentifier = buildRateLimitIdentifier(
    request,
    subject.subjectIdHash,
    subject.subjectType,
  );

  const hourlyRateLimit = await consumeFixedWindowRateLimit({
    namespace: "support_ticket_create.hourly",
    identifier: rateLimitIdentifier,
    limit: readPositiveInt(
      process.env.RATE_LIMIT_SUPPORT_TICKET_PER_HOUR,
      DEFAULT_SUPPORT_TICKET_PER_HOUR,
    ),
    windowSeconds: 60 * 60,
  });
  if (!hourlyRateLimit.allowed) {
    return buildRateLimitedResponse(
      hourlyRateLimit,
      "Too many support ticket attempts. Please retry later.",
    );
  }

  const dailyRateLimit = await consumeFixedWindowRateLimit({
    namespace: "support_ticket_create.daily",
    identifier: rateLimitIdentifier,
    limit: readPositiveInt(
      process.env.RATE_LIMIT_SUPPORT_TICKET_PER_DAY,
      DEFAULT_SUPPORT_TICKET_PER_DAY,
    ),
    windowSeconds: 24 * 60 * 60,
  });
  if (!dailyRateLimit.allowed) {
    return buildRateLimitedResponse(
      dailyRateLimit,
      "Too many support ticket attempts. Please retry later.",
    );
  }

  const sanitizedDiagnostics = body.includeDiagnostics
    ? sanitizeSupportDiagnostics(body.diagnostics)
    : {
        diagnostics: null,
        lastErrorCode: null,
        lastRequestId: null,
      };

  const created = await createSupportTicket({
    category: body.category,
    message: body.message,
    contactEmail: body.contactEmail ?? null,
    subjectType: subject.subjectType,
    subjectIdHash: subject.subjectIdHash,
    userId: subject.userId,
    includeDiagnostics: body.includeDiagnostics,
    diagnostics: sanitizedDiagnostics.diagnostics,
    lastErrorCode: sanitizedDiagnostics.lastErrorCode,
    lastRequestId: sanitizedDiagnostics.lastRequestId,
  });

  return dataResponse({
    ok: true,
    ticketId: created.ticketId,
  });
});
