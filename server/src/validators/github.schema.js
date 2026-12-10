import { z } from 'zod';

export const repositoryQuerySchema = z.object({
  url: z
    .string({ error: 'Repository URL is required.' })
    .trim()
    .min(1, 'Repository URL is required.'),
});
