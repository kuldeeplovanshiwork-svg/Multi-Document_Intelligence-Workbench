import { z } from 'zod';

export const FactOriginSchema = z.enum(['DIRECT_FACT', 'AI_INTERPRETATION']);

export const DocumentRefSchema = z.object({
  documentId: z.string().min(1),
  documentName: z.string().min(1),
});

export const SupportingEvidenceRefSchema = DocumentRefSchema.extend({
  evidence: z.string().optional(),
});

export const ExtractedFactSchema = z.object({
  id: z.string().min(1),
  field: z.string().min(1),
  category: z.enum([
    'company_name',
    'address',
    'registration_number',
    'license',
    'financial',
    'date',
    'attribute',
    'excerpt',
  ]),
  value: z.string().min(1),
  evidence: z.string().min(1),
  documentId: z.string().min(1),
  documentName: z.string().min(1),
  origin: z.literal('DIRECT_FACT'),
});

export const DocumentInterpretationSchema = z.object({
  id: z.string().min(1),
  summary: z.string().min(1),
  basisFactIds: z.array(z.string()),
  documentId: z.string().min(1),
  documentName: z.string().min(1),
  origin: z.literal('AI_INTERPRETATION'),
});

export const ExtractedEntitiesSchema = z.object({
  companyNames: z.array(z.string()),
  addresses: z.array(z.string()),
  registrationNumbers: z.array(z.string()),
  licenseDetails: z.array(z.string()),
  financialValues: z.array(
    z.object({
      label: z.string().min(1),
      rawValue: z.string().min(1),
      numericValue: z.number().nullable(),
      currency: z.string().nullable(),
    })
  ),
  importantDates: z.array(
    z.object({
      label: z.string().min(1),
      value: z.string().min(1),
    })
  ),
  customAttributes: z.array(
    z.object({
      key: z.string().min(1),
      value: z.string().min(1),
    })
  ),
});

export const Stage1DocumentAnalysisSchema = z.object({
  documentId: z.string().min(1),
  documentName: z.string().min(1),
  wordCount: z.number().int().nonnegative(),
  documentSummary: z.string().min(1),
  extractedEntities: ExtractedEntitiesSchema,
  extractedFacts: z.array(ExtractedFactSchema),
  interpretations: z.array(DocumentInterpretationSchema),
});

export const ComparisonRowSchema = z.object({
  dimension: z.string().min(1),
  category: z.string().min(1),
  status: z.enum(['aligned', 'differs', 'partial', 'missing']),
  values: z.record(z.string(), z.string()),
  supportingDocuments: z.array(DocumentRefSchema),
});

export const MatchingInfoSchema = z.object({
  id: z.string().min(1),
  field: z.string().min(1),
  category: z.string().min(1),
  value: z.string().min(1),
  supportingDocuments: z.array(DocumentRefSchema).min(1),
  origin: z.literal('DIRECT_FACT'),
});

export const DiscrepancySourceSchema = z.object({
  documentId: z.string().min(1),
  documentName: z.string().min(1),
  claim: z.string().min(1),
  origin: z.literal('DIRECT_FACT'),
});

export const DiscrepancySchema = z.object({
  id: z.string().min(1),
  category: z.enum([
    'company_name',
    'address',
    'registration_number',
    'license',
    'financial',
    'date',
    'other',
  ]),
  topic: z.string().min(1),
  severity: z.enum(['high', 'medium', 'low']),
  description: z.string().min(1),
  origin: z.literal('AI_INTERPRETATION'),
  sources: z.array(DiscrepancySourceSchema).min(1),
});

export const MissingInfoSchema = z.object({
  id: z.string().min(1),
  area: z.string().min(1),
  category: z.string().min(1),
  description: z.string().min(1),
  presentInDocuments: z.array(DocumentRefSchema),
  missingFromDocuments: z.array(DocumentRefSchema),
  affectedDocuments: z.array(z.string()),
});

export const KeyFindingSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  detail: z.string().min(1),
  category: z.string().min(1),
  origin: FactOriginSchema,
  supportingDocuments: z.array(SupportingEvidenceRefSchema).min(1),
});

export const Stage2OutputSchema = z.object({
  executiveSummary: z.string().min(1),
  comparisonResult: z.object({
    summary: z.string().min(1),
    columns: z.array(z.string()).min(1),
    documentRefs: z.array(DocumentRefSchema).min(1),
    matchingInfo: z.array(MatchingInfoSchema),
    rows: z.array(ComparisonRowSchema),
  }),
  discrepancies: z.array(DiscrepancySchema),
  missingInfo: z.array(MissingInfoSchema),
  keyFindings: z.array(KeyFindingSchema),
});

export const StructuredAnalysisResultSchema = z.object({
  pipelineStages: z.object({
    stage1Mode: z.literal('individual_per_document'),
    stage1DocumentCount: z.number().int().positive(),
    stage2Mode: z.literal('cross_document_comparison'),
  }),
  executiveSummary: z.string().min(1),
  individualDocumentAnalyses: z.array(Stage1DocumentAnalysisSchema).min(1),
  comparisonResult: Stage2OutputSchema.shape.comparisonResult,
  discrepancies: z.array(DiscrepancySchema),
  missingInfo: z.array(MissingInfoSchema),
  keyFindings: z.array(KeyFindingSchema),
});

export type DocumentRef = z.infer<typeof DocumentRefSchema>;
export type ExtractedFact = z.infer<typeof ExtractedFactSchema>;
export type ExtractedEntities = z.infer<typeof ExtractedEntitiesSchema>;
export type Stage1DocumentAnalysis = z.infer<typeof Stage1DocumentAnalysisSchema>;
export type Stage2Output = z.infer<typeof Stage2OutputSchema>;
export type StructuredAnalysisPayload = z.infer<typeof StructuredAnalysisResultSchema>;
