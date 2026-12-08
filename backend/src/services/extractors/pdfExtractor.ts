import { PDFParse } from 'pdf-parse';
import { AppError } from '../../utils/errors';

export async function extractPdfText(
  buffer: Buffer,
  filename: string
): Promise<string> {
  const parser = new PDFParse({ data: buffer });

  try {
    const parsed = await parser.getText();
    const text = parsed.text ?? '';

    if (!text.trim()) {
      throw new AppError(
        422,
        `PDF "${filename}" contains no extractable text (it may be empty or scanned images only).`
      );
    }

    return text;
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    const reason = err instanceof Error ? err.message : 'Corrupt or unreadable PDF';
    throw new AppError(422, `Failed to read PDF "${filename}": ${reason}`);
  } finally {
    await parser.destroy().catch(() => {});
  }
}
