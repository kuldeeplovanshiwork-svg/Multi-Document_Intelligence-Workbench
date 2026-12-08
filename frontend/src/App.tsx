import { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  deleteAnalysis,
  deleteDocument,
  fetchAnalyses,
  fetchAnalysisById,
  fetchDocumentById,
  fetchDocuments,
  fetchHealth,
  startDocumentAnalysis,
  uploadDocuments,
} from './api/client';
import { AnalysisHistory } from './components/AnalysisHistory';
import { AnalysisResults } from './components/AnalysisResults';
import { InstructionPanel } from './components/InstructionPanel';
import { NavbarHeader } from './components/NavbarHeader';
import { UploadDropzone } from './components/UploadDropzone';
import { createSampleUploadFiles, EXAMPLE_PROMPTS } from './data/prompts';
import type {
  AnalysisRecord,
  HealthStatus,
  UploadedDocument,
} from './types';

export function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [previewDoc, setPreviewDoc] = useState<UploadedDocument | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<AnalysisRecord | null>(null);

  const [instruction, setInstruction] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    const loadInitialState = async () => {
      try {
        const [healthRes, docsRes, analysesRes] = await Promise.all([
          fetchHealth(),
          fetchDocuments(),
          fetchAnalyses(),
        ]);
        setHealth(healthRes);
        setHealthError(false);
        setDocuments(docsRes);
        setSelectedDocIds(
          docsRes
            .filter((d) => d.processingStatus === 'PROCESSED')
            .map((d) => d.id)
        );
        setAnalyses(analysesRes);
        if (analysesRes.length > 0) {
          setActiveAnalysis(analysesRes[0]);
        }
      } catch (err) {
        setHealthError(true);
        setErrorBanner(
          err instanceof Error
            ? err.message
            : 'Unable to connect to the backend API at /api.'
        );
      }
    };

    void loadInitialState();
  }, []);

  const handleAddFiles = async (files: File[]) => {
    setErrorBanner(null);
    setIsUploading(true);
    try {
      const response = await uploadDocuments(files);
      if (response.documents.length > 0) {
        setDocuments((prev) => [...response.documents, ...prev]);
        setSelectedDocIds((prev) =>
          Array.from(
            new Set([
              ...prev,
              ...response.documents
                .filter((d) => d.processingStatus === 'PROCESSED')
                .map((d) => d.id),
            ])
          )
        );
      }
      if (response.failures.length > 0) {
        setErrorBanner(
          response.failures
            .map((f) => `${f.originalFilename}: ${f.error}`)
            .join(' | ')
        );
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to upload documents.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleLoadSampleFiles = async () => {
    const sampleFiles = createSampleUploadFiles();
    await handleAddFiles(sampleFiles);
    if (!instruction.trim()) {
      setInstruction(EXAMPLE_PROMPTS[0].prompt);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePreviewDocument = async (id: string) => {
    if (previewDoc?.id === id) {
      setPreviewDoc(null);
      return;
    }
    setErrorBanner(null);
    setIsLoadingPreview(true);
    try {
      const fullDoc = await fetchDocumentById(id);
      setPreviewDoc(fullDoc);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to fetch document details.'
      );
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleRemoveDocument = async (id: string) => {
    setErrorBanner(null);
    try {
      await deleteDocument(id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      setSelectedDocIds((prev) => prev.filter((docId) => docId !== id));
      if (previewDoc?.id === id) {
        setPreviewDoc(null);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to delete document.'
      );
    }
  };

  const handleAnalyze = async () => {
    if (selectedDocIds.length === 0 || !instruction.trim() || isAnalyzing) return;
    setErrorBanner(null);
    setIsAnalyzing(true);
    try {
      const created = await startDocumentAnalysis(
        instruction.trim(),
        selectedDocIds
      );
      setAnalyses((prev) => [created, ...prev]);
      setActiveAnalysis(created);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to run document analysis.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectAnalysis = async (id: string) => {
    setErrorBanner(null);
    try {
      const full = await fetchAnalysisById(id);
      setActiveAnalysis(full);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to load analysis.'
      );
    }
  };

  const handleDeleteAnalysis = async (id: string) => {
    setErrorBanner(null);
    try {
      await deleteAnalysis(id);
      setAnalyses((prev) => {
        const next = prev.filter((a) => a.id !== id);
        if (activeAnalysis?.id === id) {
          setActiveAnalysis(next[0] ?? null);
        }
        return next;
      });
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to delete analysis.'
      );
    }
  };

  const handleNewAnalysis = () => {
    setInstruction('');
    setActiveAnalysis(null);
    setErrorBanner(null);
  };

  const hasContent =
    instruction.trim().length > 0 || activeAnalysis !== null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <NavbarHeader
        onNewAnalysis={handleNewAnalysis}
        hasContent={hasContent}
        health={health}
        healthError={healthError}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {errorBanner && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Dismiss error"
              className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left Column: Document Upload, Instruction Controls & Saved History */}
          <div className="space-y-6 lg:col-span-5 xl:col-span-4">
            <UploadDropzone
              documents={documents}
              selectedIds={selectedDocIds}
              isUploading={isUploading}
              maxFileSizeMb={health?.limits.maxFileSizeMb ?? 10}
              previewDoc={previewDoc}
              isLoadingPreview={isLoadingPreview}
              onAddFiles={handleAddFiles}
              onToggleSelect={handleToggleSelect}
              onSelectAll={() =>
                setSelectedDocIds(
                  documents
                    .filter((d) => d.processingStatus === 'PROCESSED')
                    .map((d) => d.id)
                )
              }
              onClearSelection={() => setSelectedDocIds([])}
              onPreviewDocument={handlePreviewDocument}
              onRemoveDocument={handleRemoveDocument}
              onLoadSampleFiles={handleLoadSampleFiles}
            />

            <InstructionPanel
              instruction={instruction}
              onInstructionChange={setInstruction}
              examplePrompts={EXAMPLE_PROMPTS}
              documentCount={selectedDocIds.length}
              isAnalyzing={isAnalyzing}
              onAnalyze={() => void handleAnalyze()}
            />

            <AnalysisHistory
              analyses={analyses}
              activeId={activeAnalysis?.id ?? null}
              onSelect={handleSelectAnalysis}
              onDelete={handleDeleteAnalysis}
            />
          </div>

          {/* Right Column: Structured Enterprise Analysis Output */}
          <div className="lg:col-span-7 xl:col-span-8">
            <AnalysisResults analysis={activeAnalysis} isAnalyzing={isAnalyzing} />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
