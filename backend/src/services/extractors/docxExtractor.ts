import mammoth from 'mammoth';
import { AppError } from '../../utils/errors';

export async function extractDocxText(
  buffer: Buffer,
  filename: string
): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value ?? '';

    if (!text.trim()) {
      throw new AppError(
        422,
        `DOCX file "${filename}" contains no extractable text.`
      );
    }

    return text;
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    const reason = err instanceof Error ? err.message : 'Corrupt or unreadable DOCX';
    throw new AppError(422, `Failed to read DOCX "${filename}": ${reason}`);
  }
}
