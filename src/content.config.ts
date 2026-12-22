import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const guides = defineCollection({
  loader: glob({ pattern: "*.md", base: "./content" }),
  schema: z.object({
    title: z.string().min(1),
    slug: z.string().min(1),
    category: z.string().min(1),
    target_keyword: z.string().min(1),
    seo_title: z.string().min(1).max(60),
    meta_description: z.string().min(1).max(160),
    verifiedVersion: z.string().min(1).optional(),
    game_version: z.string().min(1),
    updated_at: z.union([z.string().min(4), z.date()]),
    published_at: z.union([z.string().min(4), z.date()]).optional(),
    sources: z.array(z.object({ label: z.string().min(1), url: z.string().url() })).optional(),
    featured_image: z.string().optional(),
    description: z.string().min(1).optional(),
    quickAnswer: z.string().min(1).optional(),
    keywords: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
    draft: z.boolean().optional(),
  }).transform((data) => ({
    ...data,
    game_version: data.verifiedVersion ?? data.game_version,
    description: data.description || data.meta_description,
    keywords: data.keywords?.length ? data.keywords : data.tags || [],
  })),
});

export const collections = { guides };
