import { requireRole } from "@/auth";
import {
  supportTicketIdParamsSchema,
  updateSupportTicketBodySchema,
} from "@/contracts";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";
import {
  getSupportTicketDetailById,
  updateSupportTicket,
} from "@/repositories/supportTickets";

export const runtime = "nodejs";

interface AdminSupportTicketRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withApiHandler<AdminSupportTicketRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, supportTicketIdParamsSchema);
    const detail = await getSupportTicketDetailById(id);

    return dataResponse(detail);
  },
);

export const PUT = withApiHandler<AdminSupportTicketRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, supportTicketIdParamsSchema);
    const body = await validateBody(request, updateSupportTicketBodySchema);
    await updateSupportTicket({
      id,
      status: body.status,
      adminNote: body.adminNote,
    });

    return dataResponse({ ok: true });
  },
);
