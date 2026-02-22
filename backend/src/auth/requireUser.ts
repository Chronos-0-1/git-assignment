import { getAuthContext } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

export async function requireUser(request: Request) {
  const auth = await getAuthContext(request);

  if (!auth.isAuthenticated || auth.authType !== "session" || !auth.user || !auth.session) {
    const message =
      auth.failureReason === "expired_token"
        ? "Access token expired. Refresh required."
        : "Authentication required. Provide a valid Bearer session token.";
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      message,
    );
  }

  return {
    user: auth.user,
    session: auth.session,
  };
}
