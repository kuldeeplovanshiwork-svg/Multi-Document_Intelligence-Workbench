import { DocumentProcessingStatus } from '@prisma/client';
import { Request, Response } from 'express';
import {
  deleteDocumentById,
  getDocumentById,
  listDocuments,
  uploadAndProcessDocuments,
} from '../services/documentService';

export async function uploadDocuments(req: Request, res: Response): Promise<void> {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const result = await uploadAndProcessDocuments(files);

  if (result.summary.succeeded === 0) {
    res.status(400).json({
      error:
        result.failures.map((f) => f.error).join(' ') ||
        'All uploaded documents failed validation or processing.',
      ...result,
    });
    return;
  }

  if (result.summary.failed > 0) {
    res.status(207).json({
      message: `${result.summary.succeeded} document(s) processed; ${result.summary.failed} failed.`,
      ...result,
    });
    return;
  }

  res.status(201).json(result);
}

export async function getDocuments(req: Request, res: Response): Promise<void> {
  const status = req.query.status as DocumentProcessingStatus | undefined;
  const limit = req.query.limit ? Number(req.query.limit) : undefined;
  const documents = await listDocuments({ status, limit });
  res.json({ documents });
}

export async function getDocument(req: Request, res: Response): Promise<void> {
  const document = await getDocumentById(String(req.params.id));
  res.json({ document });
}

export async function removeDocument(req: Request, res: Response): Promise<void> {
  const result = await deleteDocumentById(String(req.params.id));
  res.json(result);
}
