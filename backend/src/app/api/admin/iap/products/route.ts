import { requireRole } from "@/auth";
import {
  createIapProductBodySchema,
} from "@/contracts";
import {
  dataResponse,
  itemsResponse,
  withApiHandler,
} from "@/lib/api-response";
import { validateBody } from "@/lib/validate";
import { createIapProduct, listIapProducts } from "@/repositories/iapProducts";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const items = await listIapProducts();
  return itemsResponse(items);
});

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const body = await validateBody(request, createIapProductBodySchema);
  const created = await createIapProduct(body);
  return dataResponse(created, { status: 201 });
});
