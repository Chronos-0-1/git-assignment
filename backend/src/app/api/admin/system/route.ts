import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  const auth = await requireRole(request, ["admin"]);

  return dataResponse({
    ok: true,
    scope: "admin-only",
    role: auth.role,
  });
});
