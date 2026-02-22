import { requireUser } from "@/auth/user";
import { dataResponse, withApiHandler } from "@/lib/api-response";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);

  return dataResponse({
    user: {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt.toISOString(),
    },
  });
});
