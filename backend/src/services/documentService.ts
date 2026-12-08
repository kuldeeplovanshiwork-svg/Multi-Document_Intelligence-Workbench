import { DocumentProcessingStatus } from '@prisma/client';
import fs from 'fs/promises';
import { prisma } from '../db/prisma';
import { AppError } from '../utils/errors';
import { sanitizeOriginalFilename, validateUploadedFileMeta } from '../utils/fileSafety';
import { extractTextFromFile } from './documentProcessor';

export interface ListDocumentsOptions {
  status?: DocumentProcessingStatus;
  limit?: number;
}

export interface DocumentUploadFailure {
  documentId?: string;
  originalFilename: string;
  status: 'FAILED';
  error: string;
}

export interface BatchUploadResult {
  documents: Awaited<ReturnType<typeof prisma.document.findMany>>;
  failures: DocumentUploadFailure[];
  summary: {
    total: number;
    succeeded: number;
    failed: number;
  };
}

async function cleanupTempFile(filePath?: string): Promise<void> {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
    console.log(`[UPLOAD] Cleaned temp file: ${filePath}`);
  } catch {
    // Ignore already-deleted or missing temp files
  }
}

export async function uploadAndProcessDocuments(
  files: Express.Multer.File[]
): Promise<BatchUploadResult> {
  if (!files || files.length === 0) {
    throw new AppError(
      400,
      'Please upload at least one document under the "files" field.'
    );
  }

  console.log(`[UPLOAD] Received batch upload of ${files.length} file(s)`);
  const processedDocuments = [];
  const failures: DocumentUploadFailure[] = [];

  for (const file of files) {
    const displayFallback = sanitizeOriginalFilename(file.originalname || 'document');
    let createdRecordId: string | undefined;

    try {
      const meta = validateUploadedFileMeta(file);
      console.log(
        `[UPLOAD] Validated "${meta.originalFilename}" -> safeFilename="${meta.safeFilename}", mime="${meta.mimeType}", size=${file.size}`
      );

      const pendingRecord = await prisma.document.create({
        data: {
          originalFilename: meta.originalFilename,
          safeFilename: meta.safeFilename,
          mimeType: meta.mimeType,
          sizeBytes: file.size,
          extractedContent: '',
          charCount: 0,
          wordCount: 0,
          processingStatus: DocumentProcessingStatus.PENDING,
        },
      });
      createdRecordId = pendingRecord.id;

      const extracted = await extractTextFromFile(file, meta);

      const processedRecord = await prisma.document.update({
        where: { id: pendingRecord.id },
        data: {
          extractedContent: extracted.extractedContent,
          charCount: extracted.charCount,
          wordCount: extracted.wordCount,
          processingStatus: DocumentProcessingStatus.PROCESSED,
          errorMessage: null,
        },
      });

      console.log(
        `[UPLOAD] Saved Document id=${processedRecord.id} ("${processedRecord.originalFilename}") status=${processedRecord.processingStatus}`
      );
      processedDocuments.push(processedRecord);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : `Failed to process "${displayFallback}".`;
      console.warn(`[UPLOAD] Failed "${displayFallback}": ${message}`);

      if (createdRecordId) {
        await prisma.document
          .update({
            where: { id: createdRecordId },
            data: {
              processingStatus: DocumentProcessingStatus.FAILED,
              errorMessage: message,
            },
          })
          .catch(() => {});
      }

      failures.push({
        ...(createdRecordId ? { documentId: createdRecordId } : {}),
        originalFilename: displayFallback,
        status: 'FAILED',
        error: message,
      });
    } finally {
      await cleanupTempFile(file.path);
    }
  }

  return {
    documents: processedDocuments,
    failures,
    summary: {
      total: files.length,
      succeeded: processedDocuments.length,
      failed: failures.length,
    },
  };
}

export async function listDocuments(options: ListDocumentsOptions = {}) {
  const { status, limit = 50 } = options;

  return prisma.document.findMany({
    where: status ? { processingStatus: status } : undefined,
    orderBy: { uploadedAt: 'desc' },
    take: limit,
    select: {
      id: true,
      originalFilename: true,
      safeFilename: true,
      mimeType: true,
      sizeBytes: true,
      extractedContent: true,
      charCount: true,
      wordCount: true,
      processingStatus: true,
      errorMessage: true,
      uploadedAt: true,
    },
  });
}

export async function getDocumentById(id: string) {
  const document = await prisma.document.findUnique({
    where: { id },
  });

  if (!document) {
    throw new AppError(404, `Document "${id}" was not found.`);
  }

  return document;
}

export async function deleteDocumentById(id: string) {
  const existing = await prisma.document.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, `Document "${id}" was not found.`);
  }

  await prisma.document.delete({ where: { id } });
  return { deletedId: id };
}
