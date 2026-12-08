import { DocumentProcessingStatus } from '@prisma/client';
import { prisma } from '../db/prisma';
import { AppError } from '../utils/errors';
import { analyzeDocuments, StructuredAnalysisPayload } from './aiAnalyzer';

export interface CreateAnalysisInput {
  instruction: string;
  documentIds: string[];
}

export interface ListAnalysesOptions {
  limit?: number;
}

function serializeAnalysisRecord(record: {
  id: string;
  instruction: string;
  summary: string;
  structuredResult: string;
  provider: string;
  model: string;
  createdAt: Date;
  documents: Array<{
    attachedAt: Date;
    document: {
      id: string;
      originalFilename: string;
      safeFilename: string;
      mimeType: string;
      sizeBytes: number;
      wordCount: number;
      processingStatus: DocumentProcessingStatus;
      uploadedAt: Date;
    };
  }>;
}) {
  let parsedStructured: StructuredAnalysisPayload | null = null;
  try {
    parsedStructured = JSON.parse(record.structuredResult) as StructuredAnalysisPayload;
  } catch {
    parsedStructured = null;
  }

  return {
    id: record.id,
    instruction: record.instruction,
    summary: record.summary,
    structuredResult: parsedStructured,
    provider: record.provider,
    model: record.model,
    createdAt: record.createdAt,
    documents: record.documents.map((link) => ({
      ...link.document,
      attachedAt: link.attachedAt,
    })),
  };
}

const analysisInclude = {
  documents: {
    include: {
      document: {
        select: {
          id: true,
          originalFilename: true,
          safeFilename: true,
          mimeType: true,
          sizeBytes: true,
          wordCount: true,
          processingStatus: true,
          uploadedAt: true,
        },
      },
    },
  },
} as const;

export async function createAnalysis(input: CreateAnalysisInput) {
  const uniqueIds = Array.from(new Set(input.documentIds));
  console.log(
    `[ANALYSIS] Creating analysis for ${uniqueIds.length} document(s): ${uniqueIds.join(', ')}`
  );

  const documents = await prisma.document.findMany({
    where: { id: { in: uniqueIds } },
    select: {
      id: true,
      originalFilename: true,
      extractedContent: true,
      wordCount: true,
      charCount: true,
      processingStatus: true,
    },
  });

  if (documents.length !== uniqueIds.length) {
    const foundIds = new Set(documents.map((d) => d.id));
    const missingIds = uniqueIds.filter((id) => !foundIds.has(id));
    throw new AppError(
      404,
      `The following document IDs were not found: ${missingIds.join(', ')}.`
    );
  }

  const unprocessed = documents.filter(
    (d) => d.processingStatus !== DocumentProcessingStatus.PROCESSED
  );
  if (unprocessed.length > 0) {
    throw new AppError(
      400,
      `Documents not ready for analysis: ${unprocessed
        .map((d) => `${d.originalFilename} (${d.processingStatus})`)
        .join(', ')}.`
    );
  }

  const generated = await analyzeDocuments(input.instruction, documents);

  const created = await prisma.analysis.create({
    data: {
      instruction: input.instruction,
      summary: generated.summary,
      structuredResult: JSON.stringify(generated.structuredResult),
      provider: generated.provider,
      model: generated.model,
      documents: {
        create: documents.map((doc) => ({
          document: { connect: { id: doc.id } },
        })),
      },
    },
    include: analysisInclude,
  });

  console.log(
    `[ANALYSIS] Persisted Analysis id=${created.id} provider=${created.provider} model=${created.model}`
  );
  return serializeAnalysisRecord(created);
}

export async function listAnalyses(options: ListAnalysesOptions = {}) {
  const { limit = 50 } = options;

  const analyses = await prisma.analysis.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: analysisInclude,
  });

  return analyses.map(serializeAnalysisRecord);
}

export async function getAnalysisById(id: string) {
  const analysis = await prisma.analysis.findUnique({
    where: { id },
    include: analysisInclude,
  });

  if (!analysis) {
    throw new AppError(404, `Analysis "${id}" was not found.`);
  }

  return serializeAnalysisRecord(analysis);
}

export async function deleteAnalysisById(id: string) {
  const existing = await prisma.analysis.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, `Analysis "${id}" was not found.`);
  }

  await prisma.analysis.delete({ where: { id } });
  return { deletedId: id };
}
