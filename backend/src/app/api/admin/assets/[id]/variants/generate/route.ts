import { z } from "zod";
import { requireRole } from "@/auth";
import { adminAssetIdParamsSchema } from "@/lib/admin-assets-upload";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import { createMissingVariantsForAsset } from "@/services/assets/variants";

export const runtime = "nodejs";

const variantGenerateBodySchema = z
  .object({
    widths: z.array(z.coerce.number().int().positive()).min(1).max(12).optional(),
    formats: z
      .array(z.enum(["webp", "jpeg", "png"]))
      .min(1)
      .max(3)
      .optional(),
    quality: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

interface AdminAssetGenerateVariantsRouteContext {
  params: Promise<{ id: string }>;
}

function formatValidationIssues(error: z.ZodError) {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "root";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}

async function validateOptionalBody(request: Request) {
  const raw = await request.text();
  if (!raw.trim()) {
    return {};
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(raw);
  } catch {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. Expected JSON.");
  }

  const parsed = variantGenerateBodySchema.safeParse(parsedBody);
  if (!parsed.success) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Invalid body. ${formatValidationIssues(parsed.error)}`,
    );
  }

  return parsed.data;
}

export const POST = withApiHandler<AdminAssetGenerateVariantsRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, adminAssetIdParamsSchema);
    const body = await validateOptionalBody(request);

    const result = await createMissingVariantsForAsset(id, {
      widths: body.widths,
      formats: body.formats,
      quality: body.quality,
    });

    return dataResponse({
      ok: true,
      created: result.created,
      skipped: result.skipped,
    });
  },
);
