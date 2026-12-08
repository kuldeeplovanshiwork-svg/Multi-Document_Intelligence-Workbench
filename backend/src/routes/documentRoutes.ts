import { Router } from 'express';
import {
  getDocument,
  getDocuments,
  removeDocument,
  uploadDocuments,
} from '../controllers/documentController';
import { asyncHandler } from '../middleware/errorHandler';
import { uploadDocumentsMiddleware } from '../middleware/uploadMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import {
  documentIdParamSchema,
  listDocumentsQuerySchema,
} from '../validators/documentValidator';

export const documentRoutes = Router();

documentRoutes.get(
  '/',
  validateRequest({ query: listDocumentsQuerySchema }),
  asyncHandler(getDocuments)
);

documentRoutes.get(
  '/:id',
  validateRequest({ params: documentIdParamSchema }),
  asyncHandler(getDocument)
);

documentRoutes.post(
  '/upload',
  uploadDocumentsMiddleware.array('files', 20),
  asyncHandler(uploadDocuments)
);

documentRoutes.delete(
  '/:id',
  validateRequest({ params: documentIdParamSchema }),
  asyncHandler(removeDocument)
);
