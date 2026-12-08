import { AppError } from '../../utils/errors';

function looksBinary(text: string): boolean {
  if (!text) return false;
  let suspiciousCount = 0;
  const sampleLen = Math.min(text.length, 4096);

  for (let i = 0; i < sampleLen; i++) {
    const code = text.charCodeAt(i);
    // Null bytes or non-printable control chars (excluding \t, \n, \r)
    if (code === 0 || (code < 32 && code !== 9 && code !== 10 && code !== 13)) {
      suspiciousCount++;
    }
  }

  return suspiciousCount / sampleLen > 0.02;
}

export function extractPlainText(
  buffer: Buffer,
  filename: string,
  extension: string
): string {
  const raw = buffer.toString('utf-8').replace(/^\uFEFF/, '');

  if (looksBinary(raw)) {
    throw new AppError(
      422,
      `File "${filename}" appears to contain binary or unreadable character data.`
    );
  }

  if (!raw.trim()) {
    throw new AppError(400, `File "${filename}" is empty.`);
  }

  if (extension === '.json') {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      throw new AppError(422, `JSON file "${filename}" contains invalid JSON syntax.`);
    }
  }

  return raw;
}
