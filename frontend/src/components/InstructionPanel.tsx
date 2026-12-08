import React from 'react';
import { Loader2, Play, Sparkles } from 'lucide-react';
import type { ExamplePrompt } from '../types';
import { SectionCard } from './SectionCard';

interface InstructionPanelProps {
  instruction: string;
  onInstructionChange: (value: string) => void;
  examplePrompts: ExamplePrompt[];
  documentCount: number;
  isAnalyzing: boolean;
  onAnalyze: () => void;
}

export function InstructionPanel({
  instruction,
  onInstructionChange,
  examplePrompts,
  documentCount,
  isAnalyzing,
  onAnalyze,
}: InstructionPanelProps) {
  const canAnalyze = documentCount > 0 && instruction.trim().length > 0 && !isAnalyzing;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canAnalyze) {
      onAnalyze();
    }
  };

  return (
    <SectionCard
      title="Analysis Instruction"
      subtitle="Define the objective or select a starter workflow prompt"
      icon={<Sparkles className="h-4 w-4" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="analysis-instruction"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-500"
          >
            Prompt / Directive
          </label>
          <textarea
            id="analysis-instruction"
            rows={4}
            value={instruction}
            onChange={(e) => onInstructionChange(e.target.value)}
            placeholder="e.g., Compare vendor pricing schedules, flag conflicting delivery timelines, and highlight missing SLA terms across these documents..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15 focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Example Prompts
            </span>
            <span className="text-xs text-slate-400">Click to apply</span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {examplePrompts.map((example) => {
              const isActive = instruction.trim() === example.prompt.trim();
              return (
                <button
                  key={example.id}
                  type="button"
                  onClick={() => onInstructionChange(example.prompt)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    isActive
                      ? 'border-indigo-300 bg-indigo-50/70 ring-1 ring-indigo-200'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-800">
                    {example.label}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    {example.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            {documentCount === 0
              ? 'Upload at least one document to enable analysis.'
              : instruction.trim().length === 0
                ? 'Enter an instruction or pick an example prompt.'
                : `Ready to analyze ${documentCount} ${
                    documentCount === 1 ? 'document' : 'documents'
                  }.`}
          </p>

          <button
            type="submit"
            disabled={!canAnalyze}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-3 focus:ring-indigo-500/25 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing Documents...</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Analyze Documents</span>
              </>
            )}
          </button>
        </div>
      </form>
    </SectionCard>
  );
}
