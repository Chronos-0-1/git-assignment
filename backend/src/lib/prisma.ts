import { PrismaClient } from "@prisma/client";
import { runWithSpan } from "@/observability/otel";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function isOtelEnabled() {
  return (process.env.OTEL_ENABLED?.trim() ?? "0") === "1";
}

function resolveDbSystem() {
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  const normalized = databaseUrl.toLowerCase();
  if (normalized.startsWith("postgresql://") || normalized.startsWith("postgres://")) {
    return "postgresql";
  }
  if (normalized.startsWith("mysql://")) {
    return "mysql";
  }
  if (normalized.startsWith("sqlserver://")) {
    return "sqlserver";
  }
  return "sqlite";
}

function createPrismaClient() {
  const baseClient = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  return baseClient.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!isOtelEnabled()) {
            return query(args);
          }

          const prismaModel = model ?? "unknown";
          const prismaAction = operation ?? "unknown";
          const startedAt = Date.now();

          return runWithSpan({
            name: `prisma.${prismaModel}.${prismaAction}`,
            attributes: {
              "db.system": resolveDbSystem(),
              "prisma.model": prismaModel,
              "prisma.action": prismaAction,
            },
            fn: async (span) => {
              const result = await query(args);
              if (span) {
                span.setAttribute("db.duration_ms", Date.now() - startedAt);
              }
              return result;
            },
          });
        },
      },
    },
  }) as PrismaClient;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
