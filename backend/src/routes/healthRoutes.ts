import { Router } from 'express';
import { getHealth } from '../controllers/healthController';
import { asyncHandler } from '../middleware/errorHandler';

export const healthRoutes = Router();

healthRoutes.get('/', asyncHandler(getHealth));
