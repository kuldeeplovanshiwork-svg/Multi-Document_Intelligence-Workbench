import { parse } from 'csv-parse/sync';
import { AppError } from '../../utils/errors';

export function extractCsvText(buffer: Buffer, filename: string): string {
  const raw = buffer.toString('utf-8').replace(/^\uFEFF/, '');

  if (!raw.trim()) {
    throw new AppError(400, `CSV file "${filename}" is empty.`);
  }

  let records: string[][];
  try {
    records = parse(raw, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
    }) as string[][];
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Invalid CSV syntax';
    throw new AppError(422, `Failed to parse CSV "${filename}": ${reason}`);
  }

  if (!records || records.length === 0) {
    throw new AppError(400, `CSV file "${filename}" contains no rows.`);
  }

  const headers = records[0].map((col, idx) => col || `Column_${idx + 1}`);
  const dataRows = records.slice(1);

  if (dataRows.length === 0) {
    return `Columns (${headers.length}): ${headers.join(', ')}\nRows: 0 (header-only CSV)`;
  }

  const formattedRows = dataRows.map((row, rowIndex) => {
    const pairs = headers.map((header, colIndex) => {
      const value = row[colIndex] ?? '';
      return `${header}: ${value || '(empty)'}`;
    });

    // Include any extra cells beyond header count if row had more columns
    if (row.length > headers.length) {
      for (let extra = headers.length; extra < row.length; extra++) {
        pairs.push(`Column_${extra + 1}: ${row[extra] || '(empty)'}`);
      }
    }

    return `Row ${rowIndex + 1}: ${pairs.join(' | ')}`;
  });

  return [
    `Columns (${headers.length}): ${headers.join(', ')}`,
    `Total Data Rows: ${dataRows.length}`,
    '',
    ...formattedRows,
  ].join('\n');
}
