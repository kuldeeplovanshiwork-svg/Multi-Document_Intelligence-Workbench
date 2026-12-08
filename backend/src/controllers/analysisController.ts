import { Request, Response } from 'express';
import {
  createAnalysis,
  deleteAnalysisById,
  getAnalysisById,
  listAnalyses,
} from '../services/analysisService';

export async function startAnalysis(req: Request, res: Response): Promise<void> {
  const { instruction, documentIds } = req.body as {
    instruction: string;
    documentIds: string[];
  };
  const analysis = await createAnalysis({ instruction, documentIds });
  res.status(201).json({ analysis });
}

export async function getAnalyses(req: Request, res: Response): Promise<void> {
  const limit = req.query.limit ? Number(req.query.limit) : undefined;
  const analyses = await listAnalyses({ limit });
  res.json({ analyses });
}

export async function getAnalysis(req: Request, res: Response): Promise<void> {
  const analysis = await getAnalysisById(String(req.params.id));
  res.json({ analysis });
}

export async function removeAnalysis(req: Request, res: Response): Promise<void> {
  const result = await deleteAnalysisById(String(req.params.id));
  res.json(result);
}
