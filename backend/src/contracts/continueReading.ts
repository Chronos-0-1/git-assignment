import { z } from "zod";
import { articleCardSchema } from "./content";

export const continueReadingItemSchema = z.object({
  article: articleCardSchema,
  progress: z.number().min(0).max(1),
  lastSeenAt: z.string().datetime({ offset: true }),
});

export type ContinueReadingItemDTO = z.infer<typeof continueReadingItemSchema>;
