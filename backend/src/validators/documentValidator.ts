import { z } from 'zod';

export const documentIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Document ID is required.'),
});

export const listDocumentsQuerySchema = z.object({
  status: z.enum(['PENDING', 'PROCESSED', 'FAILED']).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
