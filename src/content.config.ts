import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.{md, mdx}' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      pubDate: z.coerce.date(),
      image: z
        .object({
          url: image(),
          ariaLabel: z.string().optional(),
          alt: z.string(),
          caption: z.string(),
          link: z.url().optional(),
        })
        .optional(),
      audio: z
        .object({
          url: z.url(),
          length: z.number().int(),
        })
        .optional(),
    }),
});

export const collections = {
  blog,
};
