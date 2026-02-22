import { POST as publicPostHandler } from "@/app/api/public/account-deletion-request/route";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return publicPostHandler(request, {});
}

