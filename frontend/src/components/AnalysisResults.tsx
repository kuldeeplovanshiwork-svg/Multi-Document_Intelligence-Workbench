import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  FileSearch,
  Files,
  GitCompare,
  HelpCircle,
  Lightbulb,
  Loader2,
} from 'lucide-react';
import { formatAnalysisAsMarkdown } from '../data/prompts';
import type { AnalysisRecord } from '../types';
import { ComparisonTable } from './ComparisonTable';
import { SectionCard } from './SectionCard';
import { SourceBadge } from './SourceBadge';

interface AnalysisResultsProps {
  analysis: AnalysisRecord | null;
  isAnalyzing: boolean;
}

function SeverityBadge({ severity }: { severity: 'high' | 'medium' | 'low' }) {
  const styles =
    severity === 'high'
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : severity === 'medium'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : 'border-slate-200 bg-slate-100 text-slate-700';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${styles}`}
    >
      {severity}
    </span>
  );
}

function OriginBadge({ origin }: { origin: 'DIRECT_FACT' | 'AI_INTERPRETATION' }) {
  const isFact = origin === 'DIRECT_FACT';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
        isFact
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-indigo-200 bg-indigo-50 text-indigo-700'
      }`}
    >
      {isFact ? 'Direct Fact' : 'AI Interpretation'}
    </span>
  );
}

export function AnalysisResults({ analysis, isAnalyzing }: AnalysisResultsProps) {
  const [copied, setCopied] = useState(false);
  const [showStage1Details, setShowStage1Details] = useState(true);

  const handleCopy = async () => {
    if (!analysis) return;
    await navigator.clipboard.writeText(formatAnalysisAsMarkdown(analysis));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isAnalyzing) {
    return (
      <div className="flex min-h-[460px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
        <h3 className="text-base font-semibold text-slate-900">
          Running Two-Stage Intelligence Pipeline
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-slate-500">
          Stage 1 is analyzing each document independently, followed by Stage 2 cross-document comparison and discrepancy verification...
        </p>
      </div>
    );
  }

  if (!analysis || !analysis.structuredResult) {
    return (
      <div className="flex min-h-[460px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/70 p-10 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 shadow-xs">
          <FileSearch className="h-6 w-6" />
        </div>
        <h3 className="text-base font-semibold text-slate-900">
          Analysis Report Will Appear Here
        </h3>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
          Upload multiple documents on the left, specify your analysis instruction, and click{' '}
          <span className="font-medium text-slate-700">Analyze Documents</span> to run the backend pipeline.
        </p>
      </div>
    );
  }

  const result = analysis.structuredResult;

  return (
    <div className="space-y-6">
      {/* Report Header Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Analysis Complete
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {analysis.provider} ({analysis.model})
            </span>
            <span className="text-xs text-slate-400">
              {new Date(analysis.createdAt).toLocaleString()}
            </span>
          </div>
          <p className="text-sm font-medium text-slate-800">
            <span className="text-slate-500">Instruction:</span> {analysis.instruction}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {analysis.documents.map((doc) => (
              <SourceBadge key={doc.id} documentName={doc.originalFilename} />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              <span className="text-emerald-700">Copied Result</span>
            </>
          ) : (
            <>
              <ClipboardCopy className="h-4 w-4 text-slate-500" />
              <span>Copy Result</span>
            </>
          )}
        </button>
      </div>

      {/* 1. Executive Summary */}
      <SectionCard
        title="Executive Summary"
        subtitle="Two-stage cross-document synthesis grounded in extracted facts"
        icon={<FileSearch className="h-4 w-4 text-indigo-600" />}
        badge={<OriginBadge origin="AI_INTERPRETATION" />}
      >
        <p className="text-[15px] leading-relaxed text-slate-700">
          {result.executiveSummary}
        </p>
      </SectionCard>

      {/* 2. Document Comparison */}
      <SectionCard
        title="Document Comparison"
        subtitle={result.comparisonResult.summary}
        icon={<GitCompare className="h-4 w-4 text-indigo-600" />}
      >
        {result.comparisonResult.matchingInfo.length > 0 && (
          <div className="mb-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-800">
              <span>Verified Matching Information</span>
              <OriginBadge origin="DIRECT_FACT" />
            </div>
            <div className="flex flex-wrap gap-2">
              {result.comparisonResult.matchingInfo.map((match) => (
                <div
                  key={match.id}
                  className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs text-slate-700"
                >
                  <span className="font-semibold text-slate-900">{match.field}:</span>{' '}
                  {match.value}
                </div>
              ))}
            </div>
          </div>
        )}

        <ComparisonTable
          columns={result.comparisonResult.columns}
          rows={result.comparisonResult.rows}
        />
      </SectionCard>

      {/* 3. Discrepancies */}
      <SectionCard
        title="Discrepancies"
        subtitle="Conflicts detected across documents with severity and verbatim source claims"
        icon={<AlertTriangle className="h-4 w-4 text-amber-600" />}
        badge={
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
            {result.discrepancies.length}
          </span>
        }
      >
        {result.discrepancies.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            No discrepancies detected across the selected documents.
          </div>
        ) : (
          <div className="space-y-4">
            {result.discrepancies.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {item.topic}
                    </h3>
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600">
                      {item.category.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <OriginBadge origin={item.origin} />
                    <SeverityBadge severity={item.severity} />
                  </div>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {item.sources.map((src, idx) => (
                    <div
                      key={`${item.id}-src-${idx}`}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <SourceBadge documentName={src.documentName} />
                        <OriginBadge origin={src.origin} />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-700">
                        {src.claim}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* 4. Missing Info */}
      <SectionCard
        title="Missing Info"
        subtitle="Attributes present in some documents (or requested) but absent in others"
        icon={<HelpCircle className="h-4 w-4 text-slate-600" />}
        badge={
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {result.missingInfo.length}
          </span>
        }
      >
        {result.missingInfo.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            No missing information gaps detected.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {result.missingInfo.map((gap) => (
              <div key={gap.id} className="p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  {gap.area}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {gap.description}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {gap.missingFromDocuments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-rose-600">
                        Missing in:
                      </span>
                      {gap.missingFromDocuments.map((doc) => (
                        <SourceBadge
                          key={doc.documentId}
                          documentName={doc.documentName}
                        />
                      ))}
                    </div>
                  )}
                  {gap.presentInDocuments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">
                        Present in:
                      </span>
                      {gap.presentInDocuments.map((doc) => (
                        <SourceBadge
                          key={doc.documentId}
                          documentName={doc.documentName}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* 5. Key Findings */}
      <SectionCard
        title="Key Findings"
        subtitle="Direct extracted facts and AI interpretations with supporting document citations"
        icon={<Lightbulb className="h-4 w-4 text-indigo-600" />}
        badge={
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
            {result.keyFindings.length}
          </span>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {result.keyFindings.map((finding) => (
            <div
              key={finding.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {finding.category.replace('_', ' ')}
                  </span>
                  <OriginBadge origin={finding.origin} />
                </div>
                <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                  {finding.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {finding.detail}
                </p>
              </div>
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Sources:
                </span>
                {finding.supportingDocuments.map((doc, idx) => (
                  <SourceBadge
                    key={`${finding.id}-doc-${doc.documentId}-${idx}`}
                    documentName={doc.documentName}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* 6. Stage 1 Individual Document Breakdown */}
      <SectionCard
        title="Stage 1: Individual Document Extractions"
        subtitle="Facts extracted independently from each document before cross-document comparison"
        icon={<Files className="h-4 w-4 text-slate-600" />}
        badge={
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {result.individualDocumentAnalyses.length} docs
          </span>
        }
        headerAction={
          <button
            type="button"
            onClick={() => setShowStage1Details((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            {showStage1Details ? (
              <>
                <ChevronDown className="h-4 w-4" />
                Hide details
              </>
            ) : (
              <>
                <ChevronRight className="h-4 w-4" />
                Show details
              </>
            )}
          </button>
        }
      >
        {showStage1Details && (
          <div className="space-y-4">
            {result.individualDocumentAnalyses.map((docAnalysis) => (
              <div
                key={docAnalysis.documentId}
                className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SourceBadge documentName={docAnalysis.documentName} />
                  <span className="text-xs text-slate-500">
                    {docAnalysis.wordCount.toLocaleString()} words &middot;{' '}
                    {docAnalysis.extractedFacts.length} direct facts
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {docAnalysis.documentSummary}
                </p>

                {docAnalysis.extractedFacts.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {docAnalysis.extractedFacts.slice(0, 8).map((fact) => (
                      <div
                        key={fact.id}
                        className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-800">
                            {fact.field}:
                          </span>{' '}
                          <span className="text-slate-700">{fact.value}</span>
                        </div>
                        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                          DIRECT FACT
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
