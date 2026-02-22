import { requireRole } from "@/auth";
import { getAppleIapConfig } from "@/iap/apple/client";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);

  const { client } = getAppleIapConfig();

  try {
    const response = await client.requestTestNotification();
    return dataResponse({
      requested: true,
      testNotificationToken: response.testNotificationToken ?? null,
    });
  } catch {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Failed to request Apple test notification.",
    );
  }
});
