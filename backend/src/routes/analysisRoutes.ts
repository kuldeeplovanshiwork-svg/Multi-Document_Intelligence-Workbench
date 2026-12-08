import { Router } from 'express';
import {
  getAnalyses,
  getAnalysis,
  removeAnalysis,
  startAnalysis,
} from '../controllers/analysisController';
import { asyncHandler } from '../middleware/errorHandler';
import { validateRequest } from '../middleware/validateRequest';
import {
  analysisIdParamSchema,
  createAnalysisSchema,
  listAnalysesQuerySchema,
} from '../validators/analysisValidator';

export const analysisRoutes = Router();

analysisRoutes.get(
  '/',
  validateRequest({ query: listAnalysesQuerySchema }),
  asyncHandler(getAnalyses)
);

analysisRoutes.get(
  '/:id',
  validateRequest({ params: analysisIdParamSchema }),
  asyncHandler(getAnalysis)
);

analysisRoutes.post(
  '/',
  validateRequest({ body: createAnalysisSchema }),
  asyncHandler(startAnalysis)
);

analysisRoutes.delete(
  '/:id',
  validateRequest({ params: analysisIdParamSchema }),
  asyncHandler(removeAnalysis)
);
