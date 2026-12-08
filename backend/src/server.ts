import { createApp } from './app';
import { env, resolveActiveProvider } from './config/env';
import { prisma } from './db/prisma';

const app = createApp();

const server = app.listen(env.port, () => {
  const provider = resolveActiveProvider();
  console.log(`Backend listening on http://localhost:${env.port}`);
  console.log(`AI provider setting: ${env.aiProviderSetting} | active mode: ${provider}`);
  if (env.aiProviderSetting === 'groq' && !env.groqApiKey) {
    console.warn(
      'GROQ_API_KEY is not set in backend/.env. Using local analyzer fallback until GROQ_API_KEY is provided.'
    );
  }
});

async function shutdown(signal: string) {
  console.log(`\nReceived ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
