import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({
    pattern: '*.{md,mdx}',
    base: './_posts',
    generateId: ({ entry }) => entry.replace(/\.(md|mdx)$/, ''),
  }),
  schema: z.object({
    title: z.union([z.string(), z.number()]).nullable().optional(),
    subtitle: z.union([z.string(), z.number()]).nullable().optional(),
    date: z.union([z.date(), z.string()]).nullable().optional(),
    author: z.union([z.string(), z.array(z.string())]).nullable().optional(),
    tag: z.union([z.string(), z.array(z.string())]).nullable().optional(),
    alert: z
      .object({
        content: z.string().nullable().optional(),
        type: z
          .enum(['primary', 'secondary', 'success', 'warning', 'danger'])
          .nullable()
          .optional(),
      })
      .nullable()
      .optional(),
  }),
});

export const collections = { posts };
