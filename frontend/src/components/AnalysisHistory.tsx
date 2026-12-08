import { History, Trash2 } from 'lucide-react';
import type { AnalysisRecord } from '../types';
import { SectionCard } from './SectionCard';

interface AnalysisHistoryProps {
  analyses: AnalysisRecord[];
  activeId: string | null;
  onSelect: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function AnalysisHistory({
  analyses,
  activeId,
  onSelect,
  onDelete,
}: AnalysisHistoryProps) {
  return (
    <SectionCard
      title="Saved Analyses"
      subtitle="Persisted analysis history from SQLite"
      icon={<History className="h-4 w-4" />}
      badge={
        analyses.length > 0 ? (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {analyses.length}
          </span>
        ) : null
      }
    >
      {analyses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
          No saved analyses yet. Run an analysis to persist results in the database.
        </div>
      ) : (
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {analyses.map((item) => {
            const isActive = item.id === activeId;
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => void onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    void onSelect(item.id);
                  }
                }}
                className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 transition ${
                  isActive
                    ? 'border-indigo-300 bg-indigo-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {item.instruction}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {item.documents.length} docs &middot; {item.provider} &middot;{' '}
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onDelete(item.id);
                  }}
                  aria-label="Delete analysis"
                  title="Delete analysis"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}
