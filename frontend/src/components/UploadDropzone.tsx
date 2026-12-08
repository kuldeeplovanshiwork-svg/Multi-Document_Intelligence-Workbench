import React, { useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FileType,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { UploadedDocument } from '../types';
import { SectionCard } from './SectionCard';

interface UploadDropzoneProps {
  documents: UploadedDocument[];
  selectedIds: string[];
  isUploading: boolean;
  maxFileSizeMb?: number;
  previewDoc: UploadedDocument | null;
  isLoadingPreview: boolean;
  onAddFiles: (files: File[]) => Promise<void>;
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onPreviewDocument: (id: string) => Promise<void>;
  onRemoveDocument: (id: string) => Promise<void>;
  onLoadSampleFiles: () => Promise<void>;
}

const ACCEPTED_EXTENSIONS = '.pdf,.docx,.txt,.md,.csv,.json';

function extractFormat(filename: string): string {
  const parts = filename.split('.');
  if (parts.length < 2) return 'FILE';
  return parts[parts.length - 1].toUpperCase();
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFormatStyle(format: string): string {
  switch (format.toUpperCase()) {
    case 'PDF':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'DOCX':
    case 'DOC':
      return 'border-blue-200 bg-blue-50 text-blue-700';
    case 'CSV':
    case 'XLSX':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    default:
      return 'border-slate-200 bg-slate-100 text-slate-700';
  }
}

function renderFileIcon(format: string) {
  const upper = format.toUpperCase();
  if (upper === 'CSV' || upper === 'XLSX') {
    return <FileSpreadsheet className="h-4 w-4 text-emerald-600" />;
  }
  if (upper === 'PDF') {
    return <FileType className="h-4 w-4 text-rose-600" />;
  }
  return <FileText className="h-4 w-4 text-indigo-600" />;
}

export function UploadDropzone({
  documents,
  selectedIds,
  isUploading,
  maxFileSizeMb = 10,
  previewDoc,
  isLoadingPreview,
  onAddFiles,
  onToggleSelect,
  onSelectAll,
  onClearSelection,
  onPreviewDocument,
  onRemoveDocument,
  onLoadSampleFiles,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const selectedSet = new Set(selectedIds);
  const allSelected = documents.length > 0 && selectedIds.length === documents.length;

  const handleFileList = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || isUploading) return;
    await onAddFiles(Array.from(fileList));
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFileList(e.dataTransfer.files);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onRemoveDocument(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <SectionCard
      title="Source Documents"
      subtitle={`Upload PDF, CSV, TXT, MD, DOCX, or JSON (max ${maxFileSizeMb} MB/file)`}
      icon={<UploadCloud className="h-4 w-4" />}
      badge={
        documents.length > 0 ? (
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
            {selectedIds.length}/{documents.length} selected
          </span>
        ) : null
      }
      headerAction={
        documents.length === 0 ? (
          <button
            type="button"
            disabled={isUploading}
            onClick={() => void onLoadSampleFiles()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Upload sample docs
          </button>
        ) : (
          <button
            type="button"
            onClick={allSelected ? onClearSelection : onSelectAll}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            {allSelected ? 'Clear all' : 'Select all'}
          </button>
        )
      }
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => !isUploading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-200 bg-slate-50/60 hover:border-indigo-400 hover:bg-slate-50'
        } ${isUploading ? 'pointer-events-none opacity-70' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXTENSIONS}
          className="hidden"
          onChange={(e) => void handleFileList(e.target.files)}
        />
        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs group-hover:border-indigo-200 group-hover:text-indigo-600">
          {isUploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </div>
        <p className="text-sm font-medium text-slate-800">
          {isUploading ? (
            'Uploading & extracting text...'
          ) : (
            <>
              Drop multiple documents here, or{' '}
              <span className="text-indigo-600 underline decoration-indigo-300 underline-offset-2">
                browse files
              </span>
            </>
          )}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          PDF, CSV, TXT, MD, DOCX, JSON &middot; Stored individually in SQLite
        </p>
      </div>

      {documents.length > 0 && (
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Document Repository ({documents.length})</span>
            <span>
              {formatFileSize(
                documents.reduce((acc, doc) => acc + doc.sizeBytes, 0)
              )}{' '}
              total
            </span>
          </div>

          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
            {documents.map((doc) => {
              const format = extractFormat(doc.originalFilename);
              const isSelected = selectedSet.has(doc.id);
              const isPreviewOpen = previewDoc?.id === doc.id;
              const isProcessed = doc.processingStatus === 'PROCESSED';

              return (
                <li
                  key={doc.id}
                  className={`transition ${
                    isSelected ? 'bg-indigo-50/35' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={!isProcessed}
                        onChange={() => onToggleSelect(doc.id)}
                        aria-label={`Select ${doc.originalFilename}`}
                        className="h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 accent-indigo-600"
                      />
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                        {renderFileIcon(format)}
                      </div>
                      <div className="min-w-0">
                        <p
                          className="truncate text-sm font-medium text-slate-800"
                          title={doc.originalFilename}
                        >
                          {doc.originalFilename}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          <span
                            className={`inline-flex items-center rounded border px-1.5 py-0 text-[10px] font-semibold uppercase tracking-wide ${getFormatStyle(
                              format
                            )}`}
                          >
                            {format}
                          </span>
                          <span>{formatFileSize(doc.sizeBytes)}</span>
                          <span>&middot;</span>
                          <span>{doc.wordCount.toLocaleString()} words</span>
                          <span
                            className={`rounded px-1.5 py-0 text-[10px] font-semibold ${
                              isProcessed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {doc.processingStatus}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void onPreviewDocument(doc.id)}
                        title={
                          isPreviewOpen
                            ? 'Hide extracted content'
                            : 'Inspect extracted content'
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      >
                        {isPreviewOpen ? (
                          <EyeOff className="h-4 w-4 text-indigo-600" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={deletingId === doc.id}
                        onClick={() => void handleDelete(doc.id)}
                        aria-label={`Remove ${doc.originalFilename}`}
                        title={`Remove ${doc.originalFilename}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isPreviewOpen && (
                    <div className="border-t border-slate-100 bg-slate-50 px-3.5 py-3">
                      <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500">
                        <span>ID: {previewDoc.id}</span>
                        <span>{previewDoc.charCount.toLocaleString()} chars</span>
                      </div>
                      {isLoadingPreview ? (
                        <div className="text-xs text-slate-500">
                          Loading document from API...
                        </div>
                      ) : (
                        <pre className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] whitespace-pre-wrap text-slate-700">
                          {previewDoc.extractedContent.slice(0, 2500)}
                          {previewDoc.extractedContent.length > 2500
                            ? '\n\n[...preview truncated...]'
                            : ''}
                        </pre>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </SectionCard>
  );
}
