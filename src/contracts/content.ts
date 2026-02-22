import { z } from "zod";

export const figureSchema = z.object({
  url: z.string().min(1),
  alt: z.string().min(1),
  caption: z.string().min(1).optional(),
  credit: z.string().min(1).optional(),
});

export type FigureDTO = z.infer<typeof figureSchema>;

export const assetSchema = z.object({
  id: z.string().min(1),
  url: z.string().url(),
  alt: z.string().min(1),
  caption: z.string().min(1).optional(),
  credit: z.string().min(1).optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  createdAt: z.string().datetime({ offset: true }),
});

export type AssetDTO = z.infer<typeof assetSchema>;

export const paragraphBlockSchema = z.object({
  type: z.literal("paragraph"),
  text: z.string().min(1),
});

export const headingBlockSchema = z.object({
  type: z.literal("heading"),
  level: z.number().int().min(1).max(6),
  text: z.string().min(1),
});

export const figureBlockSchema = z.object({
  type: z.literal("figure"),
  figure: figureSchema,
});

export const pullQuoteBlockSchema = z.object({
  type: z.literal("pullQuote"),
  quote: z.string().min(1),
  attribution: z.string().min(1).optional(),
});

export const noteBlockSchema = z.object({
  type: z.literal("note"),
  text: z.string().min(1),
  tone: z.enum(["info", "warning", "success"]).optional(),
});

export const threeEmbedBlockSchema = z.object({
  type: z.literal("threeEmbed"),
  provider: z.string().min(1),
  embedId: z.string().min(1),
  url: z.string().url().optional(),
  title: z.string().min(1).optional(),
});

export const stickySceneOptionsSchema = z.object({
  scrim: z.enum(["weak", "medium", "strong"]).optional(),
  align: z.enum(["left", "center"]).optional(),
  tone: z.enum(["neutral", "film"]).optional(),
  transition: z.enum(["auto", "smart", "zoom", "slide", "crossfade"]).optional(),
  triggerMode: z.enum(["scroll", "touch"]).optional(),
  touchSwipeDistance: z.number().int().min(40).max(260).optional(),
  smartLinkMode: z.enum(["auto", "manual"]).optional(),
  smartGroupId: z.string().trim().min(1).max(40).optional(),
  panXStart: z.number().min(0).max(500).optional(),
  panXEnd: z.number().min(0).max(500).optional(),
  panDirection: z.enum(["auto", "forward", "reverse", "alternate"]).optional(),
  panDurationMs: z.number().int().min(400).max(12000).optional(),
});

export const stickySceneBlockSchema = z.object({
  type: z.literal("stickyScene"),
  id: z.string().trim().min(1).max(64),
  indexLabel: z.string().trim().min(1).max(8),
  title: z.string().trim().min(1).max(200),
  captionLines: z.array(z.string().trim().min(1).max(200)).min(1).max(4),
  assetId: z.string().trim().min(1).max(64),
  mediaType: z.enum(["image", "video"]).optional(),
  mediaUrl: z.string().url().optional(),
  mediaAlt: z.string().trim().min(1).max(200).optional(),
  options: stickySceneOptionsSchema.optional(),
});

export const blockSchema = z.discriminatedUnion("type", [
  paragraphBlockSchema,
  headingBlockSchema,
  figureBlockSchema,
  pullQuoteBlockSchema,
  noteBlockSchema,
  threeEmbedBlockSchema,
  stickySceneBlockSchema,
]);

export type BlockDTO = z.infer<typeof blockSchema>;
export type StickySceneBlockDTO = z.infer<typeof stickySceneBlockSchema>;
export type StickySceneOptionsDTO = z.infer<typeof stickySceneOptionsSchema>;

export const articleCardSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  publishedAt: z.string().datetime({ offset: true }),
  cover: figureSchema.optional(),
  tags: z.array(z.string().min(1)).default([]),
  author: z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
  }),
  magazineSlug: z.string().min(1).optional(),
});

export type ArticleCardDTO = z.infer<typeof articleCardSchema>;

export const articleDetailSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  publishedAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }).optional(),
  cover: figureSchema.optional(),
  tags: z.array(z.string().min(1)).default([]),
  author: z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
    bio: z.string().min(1).optional(),
  }),
  magazine: z
    .object({
      slug: z.string().min(1),
      title: z.string().min(1),
    })
    .optional(),
  blocks: z.array(blockSchema),
});

export type ArticleDetailDTO = z.infer<typeof articleDetailSchema>;

export const magazineSectionSchema = z.object({
  key: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1).optional(),
  articleSlugs: z.array(z.string().min(1)).optional(),
});

export const magazineSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().min(1).optional(),
  templateKey: z.string().min(1),
  themeKey: z.string().min(1),
  cover: figureSchema.optional(),
  coverPlacement: z
    .object({
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
      zoom: z.number().min(1).max(2.5),
      textX: z.number().min(0).max(100).optional(),
      textY: z.number().min(0).max(100).optional(),
      textWidth: z.number().min(30).max(100).optional(),
      textAlign: z.enum(["left", "center", "right"]).optional(),
      mediaType: z.enum(["image", "video"]).nullable().optional(),
      playbackMode: z.enum(["loop", "intro_then_hold", "intro_then_loop"]).optional(),
      holdAssetId: z.string().min(1).nullable().optional(),
      holdMediaUrl: z.string().min(1).nullable().optional(),
      holdMediaAlt: z.string().max(500).optional(),
      holdMediaType: z.enum(["image", "video"]).nullable().optional(),
      holdX: z.number().min(0).max(100).optional(),
      holdY: z.number().min(0).max(100).optional(),
      holdZoom: z.number().min(1).max(2.5).optional(),
    })
    .optional(),
  featured: z.boolean().optional(),
  sections: z.array(magazineSectionSchema).optional(),
});

export type MagazineDTO = z.infer<typeof magazineSchema>;
