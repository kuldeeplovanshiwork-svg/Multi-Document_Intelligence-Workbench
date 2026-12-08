import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { analysisRoutes } from './routes/analysisRoutes';
import { documentRoutes } from './routes/documentRoutes';
import { healthRoutes } from './routes/healthRoutes';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.use((req, res, next) => {
    const start = Date.now();
    console.log(`[HTTP] --> ${req.method} ${req.originalUrl}`);
    res.on('finish', () => {
      console.log(
        `[HTTP] <-- ${req.method} ${req.originalUrl} ${res.statusCode} (${Date.now() - start}ms)`
      );
    });
    next();
  });

  app.get('/', (_req, res) => {
    res.json({
      service: 'Multi-Document Intelligence Workbench API',
      status: 'running',
      endpoints: {
        health: '/api/health',
        documents: '/api/documents',
        uploadDocuments: '/api/documents/upload',
        analyses: '/api/analyses',
      },
    });
  });

  app.use('/api/health', healthRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/analyses', analysisRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);

  return app;
}
