import crypto from 'crypto';
import path from 'path';
import { env } from '../config/env';
import { AppError } from './errors';

export const ALLOWED_FILE_RULES: Record<string, ReadonlySet<string>> = {
  '.txt': new Set(['text/plain', 'application/octet-stream']),
  '.md': new Set(['text/markdown', 'text/x-markdown', 'text/plain', 'application/octet-stream']),
  '.csv': new Set(['text/csv', 'application/csv', 'application/vnd.ms-excel', 'text/plain']),
  '.json': new Set(['application/json', 'text/json', 'text/plain']),
  '.pdf': new Set(['application/pdf']),
  '.docx': new Set([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/octet-stream',
  ]),
};

export interface ValidatedFileMeta {
  originalFilename: string;
  safeFilename: string;
  extension: string;
  mimeType: string;
}

export function sanitizeOriginalFilename(rawName: string): string {
  // Strip any Unix or Windows directory path segments
  const baseName = rawName.split(/[/\\]/).pop() ?? '';

  // Remove null bytes, control characters, and reserved filesystem characters
  const cleaned = baseName
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^\.+/, '')
    .trim();

  if (!cleaned) {
    return 'uploaded_document';
  }

  if (cleaned.length <= 160) {
    return cleaned;
  }

  const ext = path.extname(cleaned);
  const stem = cleaned.slice(0, Math.max(1, 160 - ext.length));
  return `${stem}${ext}`;
}

export function generateSafeFilename(extension: string): string {
  const normalizedExt = extension.toLowerCase();
  return `${crypto.randomUUID()}${normalizedExt}`;
}

export function validateUploadedFileMeta(file: Express.Multer.File): ValidatedFileMeta {
  const originalFilename = sanitizeOriginalFilename(file.originalname || 'document');
  const extension = path.extname(originalFilename).toLowerCase();
  const allowedMimes = ALLOWED_FILE_RULES[extension];

  if (!allowedMimes) {
    throw new AppError(
      400,
      `Unsupported file extension "${extension || 'none'}" for "${originalFilename}". Allowed formats: ${Object.keys(ALLOWED_FILE_RULES).join(', ')}.`
    );
  }

  const normalizedMime = (file.mimetype || 'application/octet-stream')
    .split(';')[0]
    .trim()
    .toLowerCase();

  if (!allowedMimes.has(normalizedMime)) {
    throw new AppError(
      400,
      `Invalid MIME type "${normalizedMime}" for "${originalFilename}" (${extension}).`
    );
  }

  if (file.size <= 0) {
    throw new AppError(400, `File "${originalFilename}" is empty (0 bytes).`);
  }

  if (file.size > env.maxFileSizeBytes) {
    throw new AppError(
      400,
      `File "${originalFilename}" exceeds the ${env.maxFileSizeMb} MB limit.`
    );
  }

  return {
    originalFilename,
    safeFilename: generateSafeFilename(extension),
    extension,
    mimeType: normalizedMime,
  };
}
