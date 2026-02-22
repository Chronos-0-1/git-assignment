import { requireUser, listUserSessions } from "@/auth/user";
import { itemsResponse, withApiHandler } from "@/lib/api-response";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  const { user, session: currentSession } = await requireUser(request);
  const sessions = await listUserSessions(user.id);

  return itemsResponse(
    sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      lastSeenAt: session.lastUsedAt ? session.lastUsedAt.toISOString() : null,
      userAgent: session.userAgent ?? null,
      isCurrent: session.id === currentSession.id,
    })),
  );
});
