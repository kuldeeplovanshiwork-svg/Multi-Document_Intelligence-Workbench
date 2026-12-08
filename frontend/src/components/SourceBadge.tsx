import { FileText } from 'lucide-react';

interface SourceBadgeProps {
  documentName: string;
}

export function SourceBadge({ documentName }: SourceBadgeProps) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
      <FileText className="h-3 w-3 shrink-0 text-indigo-600" />
      <span className="max-w-[210px] truncate" title={documentName}>
        {documentName}
      </span>
    </span>
  );
}
