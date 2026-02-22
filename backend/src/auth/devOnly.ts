import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

export function isProductionEnvironment() {
  return process.env.NODE_ENV === "production" || process.env.APP_ENV === "production";
}

export function assertNotProduction() {
  if (isProductionEnvironment()) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Not found.");
  }
}
