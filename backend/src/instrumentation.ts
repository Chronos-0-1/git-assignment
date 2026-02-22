import { initOtel } from "@/observability/otel";

export async function register() {
  initOtel();
}
