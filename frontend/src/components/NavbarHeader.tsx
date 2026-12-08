import { BrainCircuit, Plus } from 'lucide-react';
import type { HealthStatus } from '../types';

interface NavbarHeaderProps {
  onNewAnalysis: () => void;
  hasContent: boolean;
  health: HealthStatus | null;
  healthError: boolean;
}

export function NavbarHeader({
  onNewAnalysis,
  hasContent,
  health,
  healthError,
}: NavbarHeaderProps) {
  const pillStyle = healthError
    ? 'border-rose-200 bg-rose-50 text-rose-700'
    : !health
      ? 'border-slate-200 bg-slate-100 text-slate-600'
      : health.ai.isMock
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-emerald-200 bg-emerald-50 text-emerald-700';

  const pillLabel = healthError
    ? 'Backend Offline'
    : !health
      ? 'Connecting...'
      : health.ai.isMock
        ? 'API Connected · Local Analyzer'
        : `API Connected · ${health.ai.provider} (${health.ai.model})`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                Multi-Document Intelligence Workbench
              </h1>
            </div>
            <p className="text-xs text-slate-500 sm:text-[13px]">
              Two-stage document extraction, cross-document comparison, and structured intelligence
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:inline-flex ${pillStyle}`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {pillLabel}
          </span>

          <button
            type="button"
            onClick={onNewAnalysis}
            disabled={!hasContent}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-slate-500" />
            <span>New Analysis</span>
          </button>
        </div>
      </div>
    </header>
  );
}
