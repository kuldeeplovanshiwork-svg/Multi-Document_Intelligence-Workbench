import { Request, Response } from 'express';
import { env, resolveActiveProvider } from '../config/env';
import { prisma } from '../db/prisma';

export async function getHealth(_req: Request, res: Response): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
  const activeProvider = resolveActiveProvider();
  const activeModel =
    activeProvider === 'groq'
      ? env.groqModel
      : activeProvider === 'gemini'
        ? env.geminiModel
        : activeProvider === 'openai'
          ? env.openaiModel
          : 'local-content-analyzer';

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: 'sqlite',
    ai: {
      provider: activeProvider,
      model: activeModel,
      isMock: activeProvider === 'mock',
    },
    limits: {
      maxFileSizeMb: env.maxFileSizeMb,
      maxFilesPerUpload: 20,
    },
  });
}
