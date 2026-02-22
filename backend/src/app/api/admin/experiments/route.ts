import { z } from "zod";
import { requireRole } from "@/auth";
import { dataResponse, listResponse, withApiHandler } from "@/lib/api-response";
import {
  createAdminExperiment,
  experimentEnvSchema,
  experimentKeySchema,
  experimentStatusSchema,
  experimentVariantsSchema,
  listAdminExperiments,
} from "@/lib/experiments";
import { validateBody, validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

const listExperimentsQuerySchema = z
  .object({
    env: experimentEnvSchema.optional(),
    status: experimentStatusSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createExperimentBodySchema = z
  .object({
    env: experimentEnvSchema,
    key: experimentKeySchema,
    status: experimentStatusSchema.default("draft"),
    description: z.string().trim().max(300).optional(),
    variants: experimentVariantsSchema,
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const query = validateQuery(request, listExperimentsQuerySchema);
  const result = await listAdminExperiments({
    env: query.env,
    status: query.status,
    page: query.page,
    pageSize: query.pageSize,
  });

  return listResponse(result.items, result.pageInfo);
});

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const body = await validateBody(request, createExperimentBodySchema);
  const created = await createAdminExperiment({
    env: body.env,
    key: body.key,
    status: body.status,
    description: body.description,
    variants: body.variants,
  });

  return dataResponse(created);
});
