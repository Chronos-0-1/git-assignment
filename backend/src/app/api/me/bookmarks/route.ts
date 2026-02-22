import { z } from "zod";
import { requireUser } from "@/auth/user";
import { dataResponse, listResponse, withApiHandler } from "@/lib/api-response";
import { validateBody, validateQuery } from "@/lib/validate";
import { addBookmarkBySlug, listBookmarksByUserId } from "@/repositories/userLibrary";

export const runtime = "nodejs";

const bookmarkListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const bookmarkUpsertBodySchema = z
  .object({
    slug: z.string().trim().min(1),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const query = validateQuery(request, bookmarkListQuerySchema);

  const { items, pageInfo } = await listBookmarksByUserId(user.id, {
    page: query.page,
    pageSize: query.pageSize,
  });

  return listResponse(items, pageInfo);
});

export const POST = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const body = await validateBody(request, bookmarkUpsertBodySchema);

  await addBookmarkBySlug(user.id, body.slug);

  return dataResponse({ ok: true });
});
