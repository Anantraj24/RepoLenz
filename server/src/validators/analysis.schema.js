import mongoose from 'mongoose';
import { z } from 'zod';

export const createAnalysisBodySchema = z.object({
  repositoryUrl: z
    .string({ error: 'Repository URL is required.' })
    .trim()
    .min(1, 'Repository URL is required.'),
});

export const listAnalysesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

export const analysisIdParamsSchema = z.object({
  id: z.string().refine((val) => mongoose.isValidObjectId(val), {
    message: 'Invalid analysis ID.',
  }),
});
