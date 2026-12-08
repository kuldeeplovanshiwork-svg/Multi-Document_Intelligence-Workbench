import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1).default('file:./dev.db'),
  MAX_FILE_SIZE_MB: z.coerce.number().positive().default(10),
  AI_PROVIDER: z.enum(['groq', 'auto', 'gemini', 'openai', 'mock']).default('groq'),
  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_BASE_URL: z.string().default('https://api.groq.com/openai/v1'),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_BASE_URL: z.string().default('https://api.openai.com/v1'),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

export type ActiveAiProvider = 'groq' | 'gemini' | 'openai' | 'mock';

export function resolveActiveProvider(): ActiveAiProvider {
  const groqKey = raw.GROQ_API_KEY.trim();
  const geminiKey = raw.GEMINI_API_KEY.trim();
  const openaiKey = raw.OPENAI_API_KEY.trim();

  if (raw.AI_PROVIDER === 'groq') {
    return groqKey ? 'groq' : 'mock';
  }
  if (raw.AI_PROVIDER === 'gemini') {
    return geminiKey ? 'gemini' : 'mock';
  }
  if (raw.AI_PROVIDER === 'openai') {
    return openaiKey ? 'openai' : 'mock';
  }
  if (raw.AI_PROVIDER === 'mock') {
    return 'mock';
  }
  // auto
  if (groqKey) return 'groq';
  if (geminiKey) return 'gemini';
  if (openaiKey) return 'openai';
  return 'mock';
}

export const env = {
  port: raw.PORT,
  corsOrigin: raw.CORS_ORIGIN,
  databaseUrl: raw.DATABASE_URL,
  maxFileSizeBytes: Math.round(raw.MAX_FILE_SIZE_MB * 1024 * 1024),
  maxFileSizeMb: raw.MAX_FILE_SIZE_MB,
  aiProviderSetting: raw.AI_PROVIDER,
  groqApiKey: raw.GROQ_API_KEY.trim(),
  groqBaseUrl: raw.GROQ_BASE_URL.replace(/\/+$/, ''),
  groqModel: raw.GROQ_MODEL.trim(),
  geminiApiKey: raw.GEMINI_API_KEY.trim(),
  geminiModel: raw.GEMINI_MODEL.trim(),
  openaiApiKey: raw.OPENAI_API_KEY.trim(),
  openaiBaseUrl: raw.OPENAI_BASE_URL.replace(/\/+$/, ''),
  openaiModel: raw.OPENAI_MODEL.trim(),
};
