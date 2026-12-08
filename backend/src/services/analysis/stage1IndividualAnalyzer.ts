import { ActiveAiProvider } from '../../config/env';
import { AppError } from '../../utils/errors';
import { callStructuredLlm } from './llmClient';
import {
  ExtractedEntities,
  ExtractedFact,
  Stage1DocumentAnalysis,
  Stage1DocumentAnalysisSchema,
} from './schemas';

export interface Stage1InputDocument {
  id: string;
  originalFilename: string;
  extractedContent: string;
  wordCount: number;
  charCount: number;
}

const MAX_SINGLE_DOC_CHARS = 80_000;

function extractInstructionKeywords(instruction: string): string[] {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'about',
    'what', 'which', 'where', 'when', 'how', 'are', 'was', 'were', 'have',
    'has', 'had', 'not', 'but', 'all', 'any', 'can', 'will', 'based',
    'documents', 'document', 'analyze', 'analysis', 'please', 'give', 'list',
    'compare', 'find', 'extract', 'across', 'these', 'their', 'between',
  ]);

  return Array.from(
    new Set(
      instruction
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !stopWords.has(w))
    )
  ).slice(0, 15);
}

export function parseNumericCurrency(raw: string): {
  numericValue: number | null;
  currency: string | null;
} {
  let currency: string | null = null;
  if (/\$|USD/i.test(raw)) currency = 'USD';
  else if (/€|EUR/i.test(raw)) currency = 'EUR';
  else if (/£|GBP/i.test(raw)) currency = 'GBP';
  else if (/₹|INR/i.test(raw)) currency = 'INR';

  const match = raw.match(/([\d,]+(?:\.\d+)?)\s*(k|thousand|m|million|b|billion)?/i);
  if (!match) {
    return { numericValue: null, currency };
  }

  const base = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(base)) {
    return { numericValue: null, currency };
  }

  const suffix = (match[2] ?? '').toLowerCase();
  let multiplier = 1;
  if (suffix === 'k' || suffix === 'thousand') multiplier = 1_000;
  else if (suffix === 'm' || suffix === 'million') multiplier = 1_000_000;
  else if (suffix === 'b' || suffix === 'billion') multiplier = 1_000_000_000;

  return { numericValue: base * multiplier, currency };
}

interface ParsedKeyValueLine {
  key: string;
  value: string;
  evidence: string;
}

function extractKeyValuePairs(content: string): ParsedKeyValueLine[] {
  const results: ParsedKeyValueLine[] = [];
  const lines = content
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    // Unpack formatted CSV rows produced by csvExtractor: "Row 1: ColA: ValA | ColB: ValB"
    const csvRowMatch = line.match(/^Row\s+\d+:\s+(.+)$/);
    if (csvRowMatch) {
      const cells = csvRowMatch[1].split(' | ');
      for (const cell of cells) {
        const kv = cell.match(/^([^:]{1,45}):\s*(.+)$/);
        if (kv && kv[2].trim() !== '(empty)') {
          results.push({
            key: kv[1].trim(),
            value: kv[2].trim(),
            evidence: line,
          });
        }
      }
      continue;
    }

    // Standard "Key: Value" or "- Key: Value" lines
    const cleanedLine = line.replace(/^[-*•]\s+/, '');
    const kv = cleanedLine.match(/^([A-Za-z][A-Za-z0-9\s/&().-]{1,45}):\s*(.+)$/);
    if (kv) {
      const key = kv[1].trim();
      const value = kv[2].trim();
      if (!/^columns(\s*\(\d+\))?$/i.test(key) && !/^total data rows$/i.test(key)) {
        results.push({ key, value, evidence: line });
      }
    }
  }

  return results;
}

function pushUnique(arr: string[], value: string) {
  const trimmed = value.trim();
  if (!trimmed) return;
  if (!arr.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
    arr.push(trimmed);
  }
}

export function analyzeSingleDocumentLocally(
  instruction: string,
  doc: Stage1InputDocument
): Stage1DocumentAnalysis {
  console.log(
    `[STAGE 1][local] Analyzing doc id=${doc.id} name="${doc.originalFilename}" (${doc.wordCount} words)`
  );
  const entities: ExtractedEntities = {
    companyNames: [],
    addresses: [],
    registrationNumbers: [],
    licenseDetails: [],
    financialValues: [],
    importantDates: [],
    customAttributes: [],
  };

  const extractedFacts: ExtractedFact[] = [];
  let factCounter = 0;

  const addFact = (
    field: string,
    category: ExtractedFact['category'],
    value: string,
    evidence: string
  ): string => {
    factCounter += 1;
    const id = `${doc.id}-fact-${factCounter}`;
    extractedFacts.push({
      id,
      field,
      category,
      value,
      evidence: evidence.slice(0, 260),
      documentId: doc.id,
      documentName: doc.originalFilename,
      origin: 'DIRECT_FACT',
    });
    return id;
  };

  const kvPairs = extractKeyValuePairs(doc.extractedContent);

  for (const { key, value, evidence } of kvPairs) {
    const k = key.toLowerCase();

    if (/^(company(\s+name)?|vendor(\s+name)?|organization|org|entity|legal\s+name|client|supplier|contractor|party)$/.test(k)) {
      pushUnique(entities.companyNames, value);
      addFact(key, 'company_name', value, evidence);
    } else if (/address|location|office|headquarters|\bhq\b/.test(k)) {
      pushUnique(entities.addresses, value);
      addFact(key, 'address', value, evidence);
    } else if (/registration|reg(\.|istration)?\s*(no|num|number|id)?|\bein\b|\btin\b|\bgstin\b|\bcin\b|\bvat\b|tax\s*id|company\s*id/.test(k)) {
      pushUnique(entities.registrationNumbers, value);
      addFact(key, 'registration_number', value, evidence);
    } else if (/licen[sc]e|permit|certification|accreditation/.test(k)) {
      pushUnique(entities.licenseDetails, value);
      addFact(key, 'license', value, evidence);
    } else if (/revenue|cost|price|pricing|budget|fee|amount|total|salary|profit|income|arr|mrr|spend|contract\s*value|valuation|payment/.test(k)) {
      const parsed = parseNumericCurrency(value);
      entities.financialValues.push({
        label: key,
        rawValue: value,
        numericValue: parsed.numericValue,
        currency: parsed.currency,
      });
      addFact(key, 'financial', value, evidence);
    } else if (/date|deadline|expiry|expiration|timeline|term|effective|valid\s+until|renewal|signed|issued/.test(k)) {
      entities.importantDates.push({ label: key, value });
      addFact(key, 'date', value, evidence);
    } else {
      entities.customAttributes.push({ key, value });
      addFact(key, 'attribute', value, evidence);
    }
  }

  // Fallback inline scanning on prose lines for entities not prefixed by "Key:"
  const lines = doc.extractedContent
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    // Inline legal company suffix detection
    const companyMatches =
      line.match(
        /\b[A-Z][A-Za-z0-9&.,' -]{1,50}\s+(?:Inc\.|LLC|Ltd\.|Limited|Corp\.|Corporation|Pvt\.?\s*Ltd\.?|GmbH|LLP)\b/g
      ) ?? [];
    for (const m of companyMatches) {
      if (!entities.companyNames.some((c) => c.toLowerCase() === m.trim().toLowerCase())) {
        pushUnique(entities.companyNames, m);
        addFact('Company Name', 'company_name', m.trim(), line);
      }
    }

    // Inline currency extraction if no labeled financial value captured this amount
    const currencyMatches =
      line.match(
        /(?:\$|USD\s?|EUR\s?|GBP\s?|INR\s?|£|€|₹)\s?\d[\d,.]*(?:\s?(?:k|m|million|billion))?(?:\s?(?:\/yr|\/year|\/mo|\/month|annually|per\s+year))?/gi
      ) ?? [];
    for (const rawAmt of currencyMatches) {
      const cleaned = rawAmt.trim();
      const alreadyCaptured = entities.financialValues.some((fv) =>
        fv.rawValue.includes(cleaned)
      );
      if (!alreadyCaptured) {
        const parsed = parseNumericCurrency(cleaned);
        entities.financialValues.push({
          label: 'Extracted Financial Amount',
          rawValue: cleaned,
          numericValue: parsed.numericValue,
          currency: parsed.currency,
        });
        addFact('Financial Amount', 'financial', cleaned, line);
      }
    }

    // Inline ISO / Calendar dates if not already captured
    const dateMatches =
      line.match(
        /\b(?:\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})\b/gi
      ) ?? [];
    for (const dt of dateMatches) {
      const cleaned = dt.trim();
      const alreadyCaptured = entities.importantDates.some((d) =>
        d.value.includes(cleaned)
      );
      if (!alreadyCaptured) {
        entities.importantDates.push({ label: 'Mentioned Date', value: cleaned });
        addFact('Date', 'date', cleaned, line);
      }
    }
  }

  // Ensure at least instruction-relevant excerpts are recorded as DIRECT_FACT if sparse
  const keywords = extractInstructionKeywords(instruction);
  const matchingLines = keywords.length
    ? lines.filter((l) => keywords.some((kw) => l.toLowerCase().includes(kw)))
    : [];
  const excerptCandidates = (matchingLines.length > 0 ? matchingLines : lines).slice(0, 3);

  for (const excerpt of excerptCandidates) {
    const alreadyInEvidence = extractedFacts.some((f) => f.evidence === excerpt);
    if (!alreadyInEvidence) {
      addFact('Relevant Excerpt', 'excerpt', excerpt.slice(0, 200), excerpt);
    }
  }

  const factIds = extractedFacts.slice(0, 6).map((f) => f.id);
  const entityHighlights: string[] = [];
  if (entities.companyNames.length > 0) {
    entityHighlights.push(`Company: ${entities.companyNames.join(', ')}`);
  }
  if (entities.registrationNumbers.length > 0) {
    entityHighlights.push(`Registration: ${entities.registrationNumbers.join(', ')}`);
  }
  if (entities.financialValues.length > 0) {
    entityHighlights.push(
      `Financials: ${entities.financialValues
        .slice(0, 3)
        .map((f) => `${f.label}=${f.rawValue}`)
        .join('; ')}`
    );
  }
  if (entities.importantDates.length > 0) {
    entityHighlights.push(
      `Dates: ${entities.importantDates
        .slice(0, 3)
        .map((d) => `${d.label}=${d.value}`)
        .join('; ')}`
    );
  }

  const documentSummary =
    entityHighlights.length > 0
      ? `"${doc.originalFilename}" (${doc.wordCount} words) contains ${extractedFacts.length} extracted facts covering ${entityHighlights.join(' | ')}.`
      : `"${doc.originalFilename}" (${doc.wordCount} words) yielded ${extractedFacts.length} extracted text facts relevant to the instruction.`;

  console.log(
    `[STAGE 1][local] Completed "${doc.originalFilename}": ${extractedFacts.length} facts | companies=${JSON.stringify(entities.companyNames)} | regs=${JSON.stringify(entities.registrationNumbers)} | financials=${entities.financialValues.length}`
  );

  return Stage1DocumentAnalysisSchema.parse({
    documentId: doc.id,
    documentName: doc.originalFilename,
    wordCount: doc.wordCount,
    documentSummary,
    extractedEntities: entities,
    extractedFacts,
    interpretations: [
      {
        id: `${doc.id}-interp-1`,
        summary: documentSummary,
        basisFactIds: factIds,
        documentId: doc.id,
        documentName: doc.originalFilename,
        origin: 'AI_INTERPRETATION',
      },
    ],
  });
}

export async function analyzeSingleDocumentWithLlm(
  provider: Exclude<ActiveAiProvider, 'mock'>,
  instruction: string,
  doc: Stage1InputDocument
): Promise<{
  analysis: Stage1DocumentAnalysis;
  provider: Exclude<ActiveAiProvider, 'mock'>;
  model: string;
}> {
  console.log(
    `[STAGE 1][${provider}] Sending single doc id=${doc.id} name="${doc.originalFilename}" (${doc.wordCount} words)`
  );
  const truncated = doc.extractedContent.length > MAX_SINGLE_DOC_CHARS;
  const content = truncated
    ? `${doc.extractedContent.slice(0, MAX_SINGLE_DOC_CHARS)}\n\n[...truncated ${
        doc.extractedContent.length - MAX_SINGLE_DOC_CHARS
      } characters...]`
    : doc.extractedContent;

  const systemPrompt = [
    'You are Stage 1 of a Two-Stage Multi-Document Intelligence pipeline.',
    'Analyze ONLY the single document provided below based on the user instruction.',
    'STRICT GROUNDING RULES:',
    '1. NEVER invent, guess, or extrapolate values not explicitly present in this document.',
    '2. If a category (e.g., companyNames, addresses, registrationNumbers, licenseDetails, financialValues, importantDates) is absent, return an empty array [].',
    '3. Every item in extractedFacts MUST have origin="DIRECT_FACT" and an exact verbatim evidence quote from the document.',
    '4. Every item in interpretations MUST have origin="AI_INTERPRETATION" and list basisFactIds referencing extractedFacts IDs.',
    '5. Respond ONLY with valid JSON matching this schema:',
    '{',
    `  "documentId": ${JSON.stringify(doc.id)},`,
    `  "documentName": ${JSON.stringify(doc.originalFilename)},`,
    `  "wordCount": ${doc.wordCount},`,
    '  "documentSummary": string,',
    '  "extractedEntities": {',
    '    "companyNames": string[],',
    '    "addresses": string[],',
    '    "registrationNumbers": string[],',
    '    "licenseDetails": string[],',
    '    "financialValues": [{ "label": string, "rawValue": string, "numericValue": number | null, "currency": string | null }],',
    '    "importantDates": [{ "label": string, "value": string }],',
    '    "customAttributes": [{ "key": string, "value": string }]',
    '  },',
    '  "extractedFacts": [{ "id": string, "field": string, "category": "company_name" | "address" | "registration_number" | "license" | "financial" | "date" | "attribute" | "excerpt", "value": string, "evidence": string, "documentId": string, "documentName": string, "origin": "DIRECT_FACT" }],',
    '  "interpretations": [{ "id": string, "summary": string, "basisFactIds": string[], "documentId": string, "documentName": string, "origin": "AI_INTERPRETATION" }]',
    '}',
  ].join('\n');

  const userPrompt = [
    `USER INSTRUCTION:\n${instruction}`,
    `DOCUMENT METADATA: id=${doc.id}, filename=${doc.originalFilename}, wordCount=${doc.wordCount}`,
    `DOCUMENT CONTENT:\n${content}`,
  ].join('\n\n');

  const llmResponse = await callStructuredLlm(provider, systemPrompt, userPrompt);

  // Enforce authentic document identity metadata on all returned facts/interpretations
  const raw = llmResponse.parsedJson as Record<string, unknown>;
  if (raw && typeof raw === 'object') {
    raw.documentId = doc.id;
    raw.documentName = doc.originalFilename;
    raw.wordCount = doc.wordCount;
    if (!raw.documentSummary || typeof raw.documentSummary !== 'string') {
      raw.documentSummary = `Extracted structured facts from "${doc.originalFilename}".`;
    }
    const rawEntities =
      raw.extractedEntities && typeof raw.extractedEntities === 'object'
        ? (raw.extractedEntities as Record<string, unknown>)
        : {};
    raw.extractedEntities = {
      companyNames: Array.isArray(rawEntities.companyNames) ? rawEntities.companyNames : [],
      addresses: Array.isArray(rawEntities.addresses) ? rawEntities.addresses : [],
      registrationNumbers: Array.isArray(rawEntities.registrationNumbers)
        ? rawEntities.registrationNumbers
        : [],
      licenseDetails: Array.isArray(rawEntities.licenseDetails)
        ? rawEntities.licenseDetails
        : [],
      financialValues: Array.isArray(rawEntities.financialValues)
        ? rawEntities.financialValues
        : [],
      importantDates: Array.isArray(rawEntities.importantDates)
        ? rawEntities.importantDates
        : [],
      customAttributes: Array.isArray(rawEntities.customAttributes)
        ? rawEntities.customAttributes
        : [],
    };
    const rawFacts = Array.isArray(raw.extractedFacts) ? raw.extractedFacts : [];
    const rawInterps = Array.isArray(raw.interpretations) ? raw.interpretations : [];
    raw.extractedFacts = rawFacts.map((fact: unknown, idx: number) => {
      const f = typeof fact === 'object' && fact ? (fact as Record<string, unknown>) : {};
      const validCategories = new Set([
        'company_name',
        'address',
        'registration_number',
        'license',
        'financial',
        'date',
        'attribute',
        'excerpt',
      ]);
      return {
        ...f,
        id:
          typeof f.id === 'string' && f.id.trim()
            ? f.id
            : `${doc.id}-fact-${idx + 1}`,
        category:
          typeof f.category === 'string' && validCategories.has(f.category)
            ? f.category
            : 'attribute',
        documentId: doc.id,
        documentName: doc.originalFilename,
        origin: 'DIRECT_FACT',
      };
    });
    raw.interpretations = rawInterps.map((interp: unknown, idx: number) => {
      const i =
        typeof interp === 'object' && interp ? (interp as Record<string, unknown>) : {};
      return {
        ...i,
        id:
          typeof i.id === 'string' && i.id.trim()
            ? i.id
            : `${doc.id}-interp-${idx + 1}`,
        basisFactIds: Array.isArray(i.basisFactIds) ? i.basisFactIds : [],
        documentId: doc.id,
        documentName: doc.originalFilename,
        origin: 'AI_INTERPRETATION',
      };
    });
  }

  const validated = Stage1DocumentAnalysisSchema.safeParse(raw);
  if (!validated.success) {
    console.error(
      `[STAGE 1][${provider}] Schema validation failed for "${doc.originalFilename}":`,
      JSON.stringify(validated.error.issues)
    );
    throw new AppError(
      502,
      `Stage 1 LLM output for "${doc.originalFilename}" failed schema validation: ${validated.error.issues[0]?.message ?? 'Invalid JSON'}`
    );
  }

  return {
    analysis: validated.data,
    provider: llmResponse.provider,
    model: llmResponse.model,
  };
}
