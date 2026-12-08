import type { ComparisonRow } from '../types';

interface ComparisonTableProps {
  columns: string[];
  rows: ComparisonRow[];
}

function StatusPill({ status }: { status?: ComparisonRow['status'] }) {
  if (!status) return null;

  const styles =
    status === 'aligned'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : status === 'differs'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : status === 'missing'
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-slate-200 bg-slate-100 text-slate-600';

  const label =
    status === 'aligned'
      ? 'Aligned'
      : status === 'differs'
        ? 'Differs'
        : status === 'missing'
          ? 'Missing'
          : 'Partial';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles}`}
    >
      {label}
    </span>
  );
}

export function ComparisonTable({ columns, rows }: ComparisonTableProps) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
        No comparable dimensions were extracted across these documents.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50/90">
            <tr>
              <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Dimension
              </th>
              <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Status
              </th>
              {columns.map((col) => (
                <th
                  key={col}
                  className="min-w-[180px] px-4 py-3 text-xs font-semibold tracking-wide text-slate-700"
                >
                  <span className="block truncate" title={col}>
                    {col}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {rows.map((row) => (
              <tr key={row.dimension} className="transition hover:bg-slate-50/60">
                <td className="px-4 py-3 font-medium text-slate-900">
                  {row.dimension}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <StatusPill status={row.status} />
                </td>
                {columns.map((col) => (
                  <td
                    key={col}
                    className="px-4 py-3 leading-relaxed text-slate-600"
                  >
                    {row.values[col] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
