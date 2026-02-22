import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getKillSwitches } from "@/lib/appConfig";
import { publicCacheHeaders } from "@/lib/cacheHeaders";

export const runtime = "nodejs";

export const GET = withApiHandler(async () => {
  const switches = await getKillSwitches();

  return dataResponse(
    {
      maintenanceMode: switches.maintenanceMode,
      maintenanceMessage: switches.maintenanceMessage,
      purchaseDisabled: switches.purchase,
      signupDisabled: switches.signup,
      personalizationDisabled: switches.personalization,
    },
    {
      headers: publicCacheHeaders({
        maxAgeSeconds: 60,
        staleWhileRevalidateSeconds: 120,
      }),
    },
  );
});
