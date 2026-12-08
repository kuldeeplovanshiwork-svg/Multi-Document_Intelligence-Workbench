import { z } from 'zod';

export const createAnalysisSchema = z.object({
  instruction: z
    .string()
    .trim()
    .min(3, 'Analysis instruction must be at least 3 characters.')
    .max(4000, 'Analysis instruction must not exceed 4000 characters.'),
  documentIds: z
    .array(z.string().trim().min(1, 'Document IDs cannot be empty.'))
    .min(1, 'Select at least one document to analyze.')
    .max(20, 'You can analyze at most 20 documents per request.'),
});

export const analysisIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Analysis ID is required.'),
});

export const listAnalysesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
