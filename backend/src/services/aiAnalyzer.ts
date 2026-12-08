import { ActiveAiProvider, resolveActiveProvider } from '../config/env';
import { AppError } from '../utils/errors';
import {
  StructuredAnalysisPayload,
  StructuredAnalysisResultSchema,
} from './analysis/schemas';
import {
  analyzeSingleDocumentLocally,
  analyzeSingleDocumentWithLlm,
  Stage1InputDocument,
} from './analysis/stage1IndividualAnalyzer';
import {
  compareStage1Locally,
  compareStage1WithLlm,
} from './analysis/stage2CrossComparator';

export type AnalysisDocumentInput = Stage1InputDocument;
export { StructuredAnalysisResultSchema as structuredResultSchema };
export type { StructuredAnalysisPayload };

export interface AnalysisGenerationResult {
  summary: string;
  structuredResult: StructuredAnalysisPayload;
  provider: ActiveAiProvider;
  model: string;
}

export async function analyzeDocuments(
  instruction: string,
  documents: AnalysisDocumentInput[]
): Promise<AnalysisGenerationResult> {
  if (documents.length === 0) {
    throw new AppError(400, 'At least one processed document is required for analysis.');
  }

  const provider = resolveActiveProvider();
  console.log(
    `[ANALYZER] Starting two-stage analysis (provider=${provider}, docs=${documents.length}, instruction=${JSON.stringify(instruction.slice(0, 120))})`
  );

  if (provider === 'mock') {
    // Stage 1: Analyze each document independently without merging raw contents
    const stage1Results = documents.map((doc) =>
      analyzeSingleDocumentLocally(instruction, doc)
    );

    // Stage 2: Cross-document comparison over structured Stage 1 outputs
    const stage2 = compareStage1Locally(instruction, stage1Results);

    const structuredResult = StructuredAnalysisResultSchema.parse({
      pipelineStages: {
        stage1Mode: 'individual_per_document',
        stage1DocumentCount: stage1Results.length,
        stage2Mode: 'cross_document_comparison',
      },
      executiveSummary: stage2.executiveSummary,
      individualDocumentAnalyses: stage1Results,
      comparisonResult: stage2.comparisonResult,
      discrepancies: stage2.discrepancies,
      missingInfo: stage2.missingInfo,
      keyFindings: stage2.keyFindings,
    });

    return {
      summary: structuredResult.executiveSummary,
      structuredResult,
      provider: 'mock',
      model: 'two-stage-local-analyzer',
    };
  }

  // Live LLM Stage 1: Analyze each document separately
  // Run sequentially for Groq to stay within free-tier TPM rate limits
  const stage1Outputs = [];
  if (provider === 'groq') {
    for (const doc of documents) {
      stage1Outputs.push(
        await analyzeSingleDocumentWithLlm(provider, instruction, doc)
      );
    }
  } else {
    stage1Outputs.push(
      ...(await Promise.all(
        documents.map((doc) => analyzeSingleDocumentWithLlm(provider, instruction, doc))
      ))
    );
  }
  const stage1Results = stage1Outputs.map((out) => out.analysis);

  // Live LLM Stage 2: Compare structured Stage 1 extractions across documents
  const stage2Output = await compareStage1WithLlm(
    provider,
    instruction,
    stage1Results
  );

  const structuredResult = StructuredAnalysisResultSchema.parse({
    pipelineStages: {
      stage1Mode: 'individual_per_document',
      stage1DocumentCount: stage1Results.length,
      stage2Mode: 'cross_document_comparison',
    },
    executiveSummary: stage2Output.comparison.executiveSummary,
    individualDocumentAnalyses: stage1Results,
    comparisonResult: stage2Output.comparison.comparisonResult,
    discrepancies: stage2Output.comparison.discrepancies,
    missingInfo: stage2Output.comparison.missingInfo,
    keyFindings: stage2Output.comparison.keyFindings,
  });

  return {
    summary: structuredResult.executiveSummary,
    structuredResult,
    provider: stage2Output.provider,
    model: stage2Output.model,
  };
}
