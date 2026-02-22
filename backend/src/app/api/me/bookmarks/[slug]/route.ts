import { z } from "zod";
import { requireUser } from "@/auth/user";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import { removeBookmarkBySlug } from "@/repositories/userLibrary";

export const runtime = "nodejs";

const bookmarkSlugParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

interface BookmarkRouteContext {
  params: Promise<{ slug: string }>;
}

export const DELETE = withApiHandler<BookmarkRouteContext>(async (request, context) => {
  const { user } = await requireUser(request);
  const { slug } = await validateAsyncParams(context.params, bookmarkSlugParamsSchema);

  await removeBookmarkBySlug(user.id, slug);

  return dataResponse({ ok: true });
});
