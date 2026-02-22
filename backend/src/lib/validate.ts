import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { z, type ZodTypeAny } from "zod";

function formatIssues(error: z.ZodError) {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "root";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}

function parseWithSchema<TSchema extends ZodTypeAny>(
  schema: TSchema,
  input: unknown,
  source: "query" | "params" | "body",
): z.infer<TSchema> {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return parsed.data;
  }
  throw new ApiError(
    API_ERROR_CODE.BAD_REQUEST,
    `Invalid ${source}. ${formatIssues(parsed.error)}`,
  );
}

function searchParamsToObject(searchParams: URLSearchParams) {
  const result: Record<string, unknown> = {};

  for (const [key, value] of searchParams.entries()) {
    const current = result[key];
    if (current === undefined) {
      result[key] = value;
      continue;
    }
    if (Array.isArray(current)) {
      current.push(value);
      continue;
    }
    result[key] = [current, value];
  }

  return result;
}

export function validateQuery<TSchema extends ZodTypeAny>(
  request: Request,
  schema: TSchema,
) {
  const query = searchParamsToObject(new URL(request.url).searchParams);
  return parseWithSchema(schema, query, "query");
}

export function validateParams<TSchema extends ZodTypeAny>(
  params: unknown,
  schema: TSchema,
) {
  return parseWithSchema(schema, params, "params");
}

export async function validateAsyncParams<TSchema extends ZodTypeAny>(
  params: Promise<unknown>,
  schema: TSchema,
) {
  const resolved = await params;
  return parseWithSchema(schema, resolved, "params");
}

export async function validateBody<TSchema extends ZodTypeAny>(
  request: Request,
  schema: TSchema,
) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. Expected JSON.");
  }

  return parseWithSchema(schema, json, "body");
}

