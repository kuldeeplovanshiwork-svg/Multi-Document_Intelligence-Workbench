import fs from 'fs/promises';
import { AppError } from '../utils/errors';
import { ValidatedFileMeta, validateUploadedFileMeta } from '../utils/fileSafety';
import { extractCsvText } from './extractors/csvExtractor';
import { extractDocxText } from './extractors/docxExtractor';
import { extractPdfText } from './extractors/pdfExtractor';
import { extractPlainText } from './extractors/textExtractor';

export interface ProcessedFileResult extends ValidatedFileMeta {
  sizeBytes: number;
  extractedContent: string;
  charCount: number;
  wordCount: number;
}

function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function countWords(text: string): number {
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

async function readUploadedFileBuffer(file: Express.Multer.File): Promise<Buffer> {
  if (file.buffer && file.buffer.length > 0) {
    return file.buffer;
  }
  if (file.path) {
    return fs.readFile(file.path);
  }
  throw new AppError(400, `Uploaded file "${file.originalname}" is empty or unreadable.`);
}

export async function extractTextFromFile(
  file: Express.Multer.File,
  meta: ValidatedFileMeta
): Promise<ProcessedFileResult> {
  const buffer = await readUploadedFileBuffer(file);

  let rawText = '';
  console.log(
    `[EXTRACTOR] Extracting "${meta.originalFilename}" using ${meta.extension} extractor (${file.size} bytes)`
  );

  switch (meta.extension) {
    case '.pdf':
      rawText = await extractPdfText(buffer, meta.originalFilename);
      break;
    case '.csv':
      rawText = extractCsvText(buffer, meta.originalFilename);
      break;
    case '.docx':
      rawText = await extractDocxText(buffer, meta.originalFilename);
      break;
    case '.txt':
    case '.md':
    case '.json':
      rawText = extractPlainText(buffer, meta.originalFilename, meta.extension);
      break;
    default:
      throw new AppError(
        400,
        `No text extractor registered for extension "${meta.extension}".`
      );
  }

  const extractedContent = normalizeText(rawText);

  if (!extractedContent) {
    throw new AppError(
      400,
      `No readable text could be extracted from "${meta.originalFilename}".`
    );
  }

  const wordCount = countWords(extractedContent);
  console.log(
    `[EXTRACTOR] Extracted "${meta.originalFilename}": ${extractedContent.length} chars, ${wordCount} words | Preview: ${JSON.stringify(extractedContent.slice(0, 100))}`
  );

  return {
    ...meta,
    sizeBytes: file.size,
    extractedContent,
    charCount: extractedContent.length,
    wordCount,
  };
}

export async function processUploadedFile(
  file: Express.Multer.File
): Promise<ProcessedFileResult> {
  const meta = validateUploadedFileMeta(file);
  return extractTextFromFile(file, meta);
}
