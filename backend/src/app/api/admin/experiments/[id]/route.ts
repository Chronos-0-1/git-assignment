import { z } from "zod";
import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import {
  experimentStatusSchema,
  experimentVariantsSchema,
  updateAdminExperiment,
} from "@/lib/experiments";
import { validateAsyncParams, validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const paramsSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
  })
  .strict();

const updateExperimentBodySchema = z
  .object({
    status: experimentStatusSchema.optional(),
    description: z.string().trim().max(300).nullable().optional(),
    variants: experimentVariantsSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.status !== undefined || value.description !== undefined || value.variants !== undefined,
    {
      message: "At least one field is required.",
      path: ["status"],
    },
  );

interface ExperimentRouteContext {
  params: Promise<{ id: string }>;
}

export const PUT = withApiHandler<ExperimentRouteContext>(async (request, context) => {
  await requireRole(request, ["admin", "editor"]);

  const { id } = await validateAsyncParams(context.params, paramsSchema);
  const body = await validateBody(request, updateExperimentBodySchema);
  const updated = await updateAdminExperiment({
    id,
    status: body.status,
    description: body.description,
    variants: body.variants,
  });

  return dataResponse(updated);
});
