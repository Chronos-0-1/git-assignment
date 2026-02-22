import { withApiHandler } from "@/lib/api-response";

type RouteContext = object;
type RouteHandler<TContext extends RouteContext = RouteContext> = (
  request: Request,
  context: TContext,
) => Promise<Response>;

export function withRoute<TContext extends RouteContext = RouteContext>(
  handler: RouteHandler<TContext>,
) {
  return withApiHandler(handler);
}
