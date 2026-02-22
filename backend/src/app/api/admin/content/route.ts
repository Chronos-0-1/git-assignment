import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  const auth = await requireRole(request, ["admin", "editor"]);

  return dataResponse({
    ok: true,
    scope: "editor-or-admin",
    role: auth.role,
  });
});
