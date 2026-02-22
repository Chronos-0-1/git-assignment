import { ArticleStatus } from "@prisma/client";
import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

const articleSlugParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

interface ArticleFiguresRouteContext {
  params: Promise<{ slug: string }>;
}

export const GET = withApiHandler<ArticleFiguresRouteContext>(
  async (_request, context) => {
    const { slug } = await validateAsyncParams(context.params, articleSlugParamsSchema);

    const article = await prisma.article.findFirst({
      where: {
        slug,
        status: ArticleStatus.PUBLISHED,
      },
      select: {
        id: true,
        figures: {
          orderBy: [{ order: "asc" }],
          select: {
            order: true,
            alt: true,
            caption: true,
            credit: true,
            asset: {
              select: {
                url: true,
                alt: true,
                caption: true,
                credit: true,
                width: true,
                height: true,
              },
            },
          },
        },
      },
    });

    if (!article) {
      throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${slug}`);
    }

    return itemsResponse(
      article.figures.map((figure) => ({
        order: figure.order,
        url: figure.asset.url,
        alt: figure.alt || figure.asset.alt,
        caption: figure.caption ?? figure.asset.caption ?? undefined,
        credit: figure.credit ?? figure.asset.credit ?? undefined,
        width: figure.asset.width ?? undefined,
        height: figure.asset.height ?? undefined,
      })),
    );
  },
);

