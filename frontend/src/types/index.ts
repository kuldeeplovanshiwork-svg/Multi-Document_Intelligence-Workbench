export type DocumentProcessingStatus = 'PENDING' | 'PROCESSED' | 'FAILED';

export interface UploadedDocument {
  id: string;
  originalFilename: string;
  safeFilename: string;
  mimeType: string;
  sizeBytes: number;
  extractedContent: string;
  charCount: number;
  wordCount: number;
  processingStatus: DocumentProcessingStatus;
  errorMessage: string | null;
  uploadedAt: string;
}

export interface DocumentUploadFailure {
  documentId?: string;
  originalFilename: string;
  status: 'FAILED';
  error: string;
}

export interface BatchUploadResponse {
  documents: UploadedDocument[];
  failures: DocumentUploadFailure[];
  summary: {
    total: number;
    succeeded: number;
    failed: number;
  };
  message?: string;
}

export interface HealthStatus {
  status: string;
  timestamp: string;
  database: string;
  ai: {
    provider: string;
    model: string;
    isMock: boolean;
  };
  limits: {
    maxFileSizeMb: number;
    maxFilesPerUpload: number;
  };
}

export interface ExamplePrompt {
  id: string;
  label: string;
  description: string;
  prompt: string;
}

export interface DocumentRef {
  documentId: string;
  documentName: string;
}

export interface ExtractedFact {
  id: string;
  field: string;
  category:
    | 'company_name'
    | 'address'
    | 'registration_number'
    | 'license'
    | 'financial'
    | 'date'
    | 'attribute'
    | 'excerpt';
  value: string;
  evidence: string;
  documentId: string;
  documentName: string;
  origin: 'DIRECT_FACT';
}

export interface DocumentInterpretation {
  id: string;
  summary: string;
  basisFactIds: string[];
  documentId: string;
  documentName: string;
  origin: 'AI_INTERPRETATION';
}

export interface ExtractedEntities {
  companyNames: string[];
  addresses: string[];
  registrationNumbers: string[];
  licenseDetails: string[];
  financialValues: Array<{
    label: string;
    rawValue: string;
    numericValue: number | null;
    currency: string | null;
  }>;
  importantDates: Array<{
    label: string;
    value: string;
  }>;
  customAttributes: Array<{
    key: string;
    value: string;
  }>;
}

export interface Stage1DocumentAnalysis {
  documentId: string;
  documentName: string;
  wordCount: number;
  documentSummary: string;
  extractedEntities: ExtractedEntities;
  extractedFacts: ExtractedFact[];
  interpretations: DocumentInterpretation[];
}

export interface ComparisonRow {
  dimension: string;
  category: string;
  status: 'aligned' | 'differs' | 'partial' | 'missing';
  values: Record<string, string>;
  supportingDocuments: DocumentRef[];
}

export interface MatchingInfoItem {
  id: string;
  field: string;
  category: string;
  value: string;
  supportingDocuments: DocumentRef[];
  origin: 'DIRECT_FACT';
}

export interface DiscrepancySource {
  documentId: string;
  documentName: string;
  claim: string;
  origin: 'DIRECT_FACT';
}

export interface DiscrepancyItem {
  id: string;
  category:
    | 'company_name'
    | 'address'
    | 'registration_number'
    | 'license'
    | 'financial'
    | 'date'
    | 'other';
  topic: string;
  severity: 'high' | 'medium' | 'low';
  description: string;
  origin: 'AI_INTERPRETATION';
  sources: DiscrepancySource[];
}

export interface MissingInfoItem {
  id: string;
  area: string;
  category: string;
  description: string;
  presentInDocuments: DocumentRef[];
  missingFromDocuments: DocumentRef[];
  affectedDocuments: string[];
}

export interface KeyFindingItem {
  id: string;
  title: string;
  detail: string;
  category: string;
  origin: 'DIRECT_FACT' | 'AI_INTERPRETATION';
  supportingDocuments: Array<{
    documentId: string;
    documentName: string;
    evidence?: string;
  }>;
}

export interface StructuredAnalysisResult {
  pipelineStages: {
    stage1Mode: 'individual_per_document';
    stage1DocumentCount: number;
    stage2Mode: 'cross_document_comparison';
  };
  executiveSummary: string;
  individualDocumentAnalyses: Stage1DocumentAnalysis[];
  comparisonResult: {
    summary: string;
    columns: string[];
    documentRefs: DocumentRef[];
    matchingInfo: MatchingInfoItem[];
    rows: ComparisonRow[];
  };
  discrepancies: DiscrepancyItem[];
  missingInfo: MissingInfoItem[];
  keyFindings: KeyFindingItem[];
}

export interface AnalysisAttachedDocument {
  id: string;
  originalFilename: string;
  safeFilename: string;
  mimeType: string;
  sizeBytes: number;
  wordCount: number;
  processingStatus: DocumentProcessingStatus;
  uploadedAt: string;
  attachedAt: string;
}

export interface AnalysisRecord {
  id: string;
  instruction: string;
  summary: string;
  structuredResult: StructuredAnalysisResult | null;
  provider: string;
  model: string;
  createdAt: string;
  documents: AnalysisAttachedDocument[];
}
