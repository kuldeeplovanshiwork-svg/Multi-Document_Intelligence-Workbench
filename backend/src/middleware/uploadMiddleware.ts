import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import os from 'os';
import path from 'path';
import { env } from '../config/env';
import { sanitizeOriginalFilename } from '../utils/fileSafety';

export const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'mdi-workbench-uploads');

fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
    cb(null, TEMP_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const cleanName = sanitizeOriginalFilename(file.originalname || 'upload');
    const rawExt = path.extname(cleanName).toLowerCase();
    const safeExt = /^[.a-z0-9]{1,10}$/.test(rawExt) ? rawExt : '.tmp';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

// Allow individual file validation in documentService so one invalid/oversized file
// does not abort the remaining valid documents in the same upload batch.
const HARD_SAFETY_FILE_CAP = Math.max(env.maxFileSizeBytes * 3, 30 * 1024 * 1024);

export const uploadDocumentsMiddleware = multer({
  storage,
  limits: {
    fileSize: HARD_SAFETY_FILE_CAP,
    files: 20,
  },
});
