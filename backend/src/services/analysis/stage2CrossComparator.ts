import { ActiveAiProvider } from '../../config/env';
import { AppError } from '../../utils/errors';
import { callStructuredLlm } from './llmClient';
import {
  DocumentRef,
  Stage1DocumentAnalysis,
  Stage2Output,
  Stage2OutputSchema,
} from './schemas';

function normalizeCompareValue(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRegistration(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

interface DimensionEntry {
  doc: DocumentRef;
  displayValues: string[];
  compareKeys: string[];
  numericValues?: number[];
}

function evaluateDimension(
  idPrefix: string,
  dimensionLabel: string,
  discrepancyCategory: Stage2Output['discrepancies'][number]['category'],
  severityOnConflict: 'high' | 'medium' | 'low',
  entries: DimensionEntry[],
  allDocRefs: DocumentRef[],
  comparisonRows: Stage2Output['comparisonResult']['rows'],
  matchingInfo: Stage2Output['comparisonResult']['matchingInfo'],
  discrepancies: Stage2Output['discrepancies'],
  missingInfo: Stage2Output['missingInfo']
): void {
  const presentEntries = entries.filter((e) => e.displayValues.length > 0);
  if (presentEntries.length === 0) {
    return;
  }

  const missingEntries = entries.filter((e) => e.displayValues.length === 0);
  const valuesByDoc: Record<string, string> = {};
  for (const entry of entries) {
    valuesByDoc[entry.doc.documentName] =
      entry.displayValues.length > 0
        ? entry.displayValues.join('; ')
        : 'Not present in document';
  }

  // Compare primary/joined keys across documents that have values
  const distinctCompareSets = new Set(
    presentEntries.map((e) => e.compareKeys.slice().sort().join('||'))
  );

  const hasConflict = presentEntries.length >= 2 && distinctCompareSets.size > 1;
  const hasMissing = missingEntries.length > 0;

  let status: 'aligned' | 'differs' | 'partial' | 'missing' = 'aligned';
  if (hasConflict) status = 'differs';
  else if (hasMissing) status = 'partial';

  comparisonRows.push({
    dimension: dimensionLabel,
    category: discrepancyCategory,
    status,
    values: valuesByDoc,
    supportingDocuments: presentEntries.map((e) => e.doc),
  });

  if (!hasConflict && presentEntries.length >= 2) {
    matchingInfo.push({
      id: `match-${idPrefix}`,
      field: dimensionLabel,
      category: discrepancyCategory,
      value: presentEntries[0].displayValues.join('; '),
      supportingDocuments: presentEntries.map((e) => e.doc),
      origin: 'DIRECT_FACT',
    });
  }

  if (hasConflict) {
    let extraNote = '';
    if (discrepancyCategory === 'financial') {
      const nums = presentEntries
        .map((e) => e.numericValues?.[0])
        .filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
      if (nums.length >= 2) {
        const min = Math.min(...nums);
        const max = Math.max(...nums);
        const diff = max - min;
        if (diff > 0) {
          extraNote = ` Numeric spread: ${min.toLocaleString()} vs ${max.toLocaleString()} (difference of ${diff.toLocaleString()}).`;
        }
      }
    }

    discrepancies.push({
      id: `disc-${idPrefix}`,
      category: discrepancyCategory,
      topic: `${dimensionLabel} Mismatch`,
      severity: severityOnConflict,
      description: `Uploaded documents contain conflicting values for ${dimensionLabel}.${extraNote}`,
      origin: 'AI_INTERPRETATION',
      sources: presentEntries.map((e) => ({
        documentId: e.doc.documentId,
        documentName: e.doc.documentName,
        claim: e.displayValues.join('; '),
        origin: 'DIRECT_FACT',
      })),
    });
  }

  if (hasMissing && allDocRefs.length >= 2) {
    missingInfo.push({
      id: `miss-${idPrefix}`,
      area: dimensionLabel,
      category: discrepancyCategory,
      description: `${dimensionLabel} was extracted from ${presentEntries
        .map((e) => e.doc.documentName)
        .join(', ')} but is absent from ${missingEntries
        .map((e) => e.doc.documentName)
        .join(', ')}.`,
      presentInDocuments: presentEntries.map((e) => e.doc),
      missingFromDocuments: missingEntries.map((e) => e.doc),
      affectedDocuments: missingEntries.map((e) => e.doc.documentName),
    });
  }
}

export function compareStage1Locally(
  instruction: string,
  stage1Results: Stage1DocumentAnalysis[]
): Stage2Output {
  console.log(
    `[STAGE 2][local] Comparing ${stage1Results.length} Stage 1 document extraction(s)`
  );
  const allDocRefs: DocumentRef[] = stage1Results.map((r) => ({
    documentId: r.documentId,
    documentName: r.documentName,
  }));
  const columns = allDocRefs.map((d) => d.documentName);

  const comparisonRows: Stage2Output['comparisonResult']['rows'] = [];
  const matchingInfo: Stage2Output['comparisonResult']['matchingInfo'] = [];
  const discrepancies: Stage2Output['discrepancies'] = [];
  const missingInfo: Stage2Output['missingInfo'] = [];

  // 1. Company Names
  evaluateDimension(
    'company-name',
    'Company Name',
    'company_name',
    'high',
    stage1Results.map((r) => ({
      doc: { documentId: r.documentId, documentName: r.documentName },
      displayValues: r.extractedEntities.companyNames,
      compareKeys: r.extractedEntities.companyNames.map(normalizeCompareValue),
    })),
    allDocRefs,
    comparisonRows,
    matchingInfo,
    discrepancies,
    missingInfo
  );

  // 2. Addresses
  evaluateDimension(
    'address',
    'Address',
    'address',
    'medium',
    stage1Results.map((r) => ({
      doc: { documentId: r.documentId, documentName: r.documentName },
      displayValues: r.extractedEntities.addresses,
      compareKeys: r.extractedEntities.addresses.map(normalizeCompareValue),
    })),
    allDocRefs,
    comparisonRows,
    matchingInfo,
    discrepancies,
    missingInfo
  );

  // 3. Registration Numbers
  evaluateDimension(
    'registration-number',
    'Registration Number',
    'registration_number',
    'high',
    stage1Results.map((r) => ({
      doc: { documentId: r.documentId, documentName: r.documentName },
      displayValues: r.extractedEntities.registrationNumbers,
      compareKeys: r.extractedEntities.registrationNumbers.map(normalizeRegistration),
    })),
    allDocRefs,
    comparisonRows,
    matchingInfo,
    discrepancies,
    missingInfo
  );

  // 4. License Details
  evaluateDimension(
    'license',
    'License Details',
    'license',
    'medium',
    stage1Results.map((r) => ({
      doc: { documentId: r.documentId, documentName: r.documentName },
      displayValues: r.extractedEntities.licenseDetails,
      compareKeys: r.extractedEntities.licenseDetails.map(normalizeCompareValue),
    })),
    allDocRefs,
    comparisonRows,
    matchingInfo,
    discrepancies,
    missingInfo
  );

  // 5. Financial Values (grouped by label when labels repeat, plus overall financial summary)
  const financialLabelCounts = new Map<string, number>();
  for (const r of stage1Results) {
    const seen = new Set<string>();
    for (const fv of r.extractedEntities.financialValues) {
      const k = fv.label.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        financialLabelCounts.set(k, (financialLabelCounts.get(k) ?? 0) + 1);
      }
    }
  }

  const sharedFinancialLabels = Array.from(financialLabelCounts.entries())
    .filter(([, count]) => count >= 2)
    .map(([label]) => label);

  if (sharedFinancialLabels.length > 0) {
    for (const normLabel of sharedFinancialLabels.slice(0, 5)) {
      let displayLabel = normLabel;
      const entries: DimensionEntry[] = stage1Results.map((r) => {
        const matches = r.extractedEntities.financialValues.filter(
          (fv) => fv.label.toLowerCase() === normLabel
        );
        if (matches[0]) displayLabel = matches[0].label;
        return {
          doc: { documentId: r.documentId, documentName: r.documentName },
          displayValues: matches.map((m) => m.rawValue),
          compareKeys: matches.map((m) =>
            m.numericValue !== null
              ? `${m.currency ?? ''}:${m.numericValue}`
              : normalizeCompareValue(m.rawValue)
          ),
          numericValues: matches
            .map((m) => m.numericValue)
            .filter((n): n is number => n !== null),
        };
      });

      evaluateDimension(
        `financial-${normLabel.replace(/[^a-z0-9]/g, '-')}`,
        displayLabel,
        'financial',
        'high',
        entries,
        allDocRefs,
        comparisonRows,
        matchingInfo,
        discrepancies,
        missingInfo
      );
    }
  } else {
    evaluateDimension(
      'financial-values',
      'Financial Values',
      'financial',
      'high',
      stage1Results.map((r) => ({
        doc: { documentId: r.documentId, documentName: r.documentName },
        displayValues: r.extractedEntities.financialValues.map(
          (f) => `${f.label}: ${f.rawValue}`
        ),
        compareKeys: r.extractedEntities.financialValues.map((f) =>
          f.numericValue !== null
            ? `${f.currency ?? ''}:${f.numericValue}`
            : normalizeCompareValue(f.rawValue)
        ),
        numericValues: r.extractedEntities.financialValues
          .map((f) => f.numericValue)
          .filter((n): n is number => n !== null),
      })),
      allDocRefs,
      comparisonRows,
      matchingInfo,
      discrepancies,
      missingInfo
    );
  }

  // 6. Important Dates (grouped by shared label when present, else overall dates)
  const dateLabelCounts = new Map<string, number>();
  for (const r of stage1Results) {
    const seen = new Set<string>();
    for (const d of r.extractedEntities.importantDates) {
      const k = d.label.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        dateLabelCounts.set(k, (dateLabelCounts.get(k) ?? 0) + 1);
      }
    }
  }

  const sharedDateLabels = Array.from(dateLabelCounts.entries())
    .filter(([, count]) => count >= 2)
    .map(([label]) => label);

  if (sharedDateLabels.length > 0) {
    for (const normLabel of sharedDateLabels.slice(0, 4)) {
      let displayLabel = normLabel;
      const entries: DimensionEntry[] = stage1Results.map((r) => {
        const matches = r.extractedEntities.importantDates.filter(
          (d) => d.label.toLowerCase() === normLabel
        );
        if (matches[0]) displayLabel = matches[0].label;
        return {
          doc: { documentId: r.documentId, documentName: r.documentName },
          displayValues: matches.map((m) => m.value),
          compareKeys: matches.map((m) => normalizeCompareValue(m.value)),
        };
      });

      evaluateDimension(
        `date-${normLabel.replace(/[^a-z0-9]/g, '-')}`,
        displayLabel,
        'date',
        'medium',
        entries,
        allDocRefs,
        comparisonRows,
        matchingInfo,
        discrepancies,
        missingInfo
      );
    }
  } else {
    evaluateDimension(
      'important-dates',
      'Important Dates & Timelines',
      'date',
      'medium',
      stage1Results.map((r) => ({
        doc: { documentId: r.documentId, documentName: r.documentName },
        displayValues: r.extractedEntities.importantDates.map(
          (d) => `${d.label}: ${d.value}`
        ),
        compareKeys: r.extractedEntities.importantDates.map((d) =>
          normalizeCompareValue(d.value)
        ),
      })),
      allDocRefs,
      comparisonRows,
      matchingInfo,
      discrepancies,
      missingInfo
    );
  }

  // 7. Shared custom attributes across documents
  const attrKeyCounts = new Map<string, number>();
  for (const r of stage1Results) {
    const seen = new Set<string>();
    for (const attr of r.extractedEntities.customAttributes) {
      const k = attr.key.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        attrKeyCounts.set(k, (attrKeyCounts.get(k) ?? 0) + 1);
      }
    }
  }

  const sharedAttrKeys = Array.from(attrKeyCounts.entries())
    .filter(([, count]) => count >= 2)
    .slice(0, 5)
    .map(([k]) => k);

  for (const normKey of sharedAttrKeys) {
    let displayLabel = normKey;
    const entries: DimensionEntry[] = stage1Results.map((r) => {
      const matches = r.extractedEntities.customAttributes.filter(
        (a) => a.key.toLowerCase() === normKey
      );
      if (matches[0]) displayLabel = matches[0].key;
      return {
        doc: { documentId: r.documentId, documentName: r.documentName },
        displayValues: matches.map((m) => m.value),
        compareKeys: matches.map((m) => normalizeCompareValue(m.value)),
      };
    });

    evaluateDimension(
      `attr-${normKey.replace(/[^a-z0-9]/g, '-')}`,
      displayLabel,
      'other',
      'medium',
      entries,
      allDocRefs,
      comparisonRows,
      matchingInfo,
      discrepancies,
      missingInfo
    );
  }

  // 8. Check instruction-requested entity categories absent across ALL documents
  const instructionLower = instruction.toLowerCase();
  const requestedChecks: Array<{
    regex: RegExp;
    area: string;
    category: string;
    hasAny: boolean;
  }> = [
    {
      regex: /company|vendor|entity|organization/,
      area: 'Company Name',
      category: 'company_name',
      hasAny: stage1Results.some((r) => r.extractedEntities.companyNames.length > 0),
    },
    {
      regex: /address|location|office/,
      area: 'Address',
      category: 'address',
      hasAny: stage1Results.some((r) => r.extractedEntities.addresses.length > 0),
    },
    {
      regex: /registration|reg\s*no|tax|ein|gstin|cin|vat/,
      area: 'Registration Number',
      category: 'registration_number',
      hasAny: stage1Results.some(
        (r) => r.extractedEntities.registrationNumbers.length > 0
      ),
    },
    {
      regex: /licen[sc]e|permit|certif/,
      area: 'License Details',
      category: 'license',
      hasAny: stage1Results.some((r) => r.extractedEntities.licenseDetails.length > 0),
    },
    {
      regex: /revenue|financ|cost|price|budget|amount|fee/,
      area: 'Financial Values',
      category: 'financial',
      hasAny: stage1Results.some((r) => r.extractedEntities.financialValues.length > 0),
    },
    {
      regex: /date|deadline|timeline|expir/,
      area: 'Important Dates',
      category: 'date',
      hasAny: stage1Results.some((r) => r.extractedEntities.importantDates.length > 0),
    },
  ];

  for (const check of requestedChecks) {
    if (check.regex.test(instructionLower) && !check.hasAny) {
      missingInfo.push({
        id: `miss-req-${check.category}`,
        area: check.area,
        category: check.category,
        description: `Your instruction referenced ${check.area}, but no ${check.area.toLowerCase()} values were found in any uploaded document.`,
        presentInDocuments: [],
        missingFromDocuments: allDocRefs,
        affectedDocuments: columns,
      });
    }
  }

  // 9. Build Key Findings clearly distinguishing DIRECT_FACT vs AI_INTERPRETATION
  const keyFindings: Stage2Output['keyFindings'] = [];

  for (const docResult of stage1Results) {
    const topFact =
      docResult.extractedFacts.find((f) => f.category !== 'excerpt') ??
      docResult.extractedFacts[0];
    if (topFact) {
      keyFindings.push({
        id: `kf-fact-${docResult.documentId}`,
        title: `${topFact.field}: ${topFact.value}`,
        detail: `Directly extracted from "${docResult.documentName}" (Evidence: "${topFact.evidence}").`,
        category: topFact.category,
        origin: 'DIRECT_FACT',
        supportingDocuments: [
          {
            documentId: docResult.documentId,
            documentName: docResult.documentName,
            evidence: topFact.evidence,
          },
        ],
      });
    }
  }

  for (const disc of discrepancies) {
    keyFindings.push({
      id: `kf-interp-${disc.id}`,
      title: `${disc.topic} (${disc.severity.toUpperCase()})`,
      detail: disc.description,
      category: disc.category,
      origin: 'AI_INTERPRETATION',
      supportingDocuments: disc.sources.map((s) => ({
        documentId: s.documentId,
        documentName: s.documentName,
        evidence: s.claim,
      })),
    });
  }

  for (const match of matchingInfo.slice(0, 3)) {
    keyFindings.push({
      id: `kf-match-${match.id}`,
      title: `Aligned ${match.field}: ${match.value}`,
      detail: `Verified consistent across ${match.supportingDocuments
        .map((d) => d.documentName)
        .join(', ')}.`,
      category: match.category,
      origin: 'DIRECT_FACT',
      supportingDocuments: match.supportingDocuments.map((d) => ({
        documentId: d.documentId,
        documentName: d.documentName,
      })),
    });
  }

  const totalFacts = stage1Results.reduce(
    (sum, r) => sum + r.extractedFacts.length,
    0
  );

  const executiveSummary = [
    `Completed two-stage analysis across ${stage1Results.length} document${
      stage1Results.length === 1 ? '' : 's'
    } (${columns.join(', ')}), extracting ${totalFacts} grounded direct facts in Stage 1.`,
    matchingInfo.length > 0
      ? `Stage 2 cross-document comparison confirmed ${matchingInfo.length} aligned attribute${
          matchingInfo.length === 1 ? '' : 's'
        } (${matchingInfo.map((m) => m.field).join(', ')}).`
      : `No identical multi-document attributes were shared across all files.`,
    discrepancies.length > 0
      ? `Identified ${discrepancies.length} discrepanc${
          discrepancies.length === 1 ? 'y' : 'ies'
        } (${discrepancies.map((d) => d.topic).join(', ')}).`
      : `Detected 0 value conflicts across compared documents.`,
    missingInfo.length > 0
      ? `Flagged ${missingInfo.length} missing-information gap${
          missingInfo.length === 1 ? '' : 's'
        } across the document set.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  console.log(
    `[STAGE 2][local] Comparison complete: matches=${matchingInfo.length}, discrepancies=${discrepancies.length}, missing=${missingInfo.length}, findings=${keyFindings.length}`
  );

  return Stage2OutputSchema.parse({
    executiveSummary,
    comparisonResult: {
      summary: `Cross-document comparison of ${columns.length} Stage 1 document extractions covering ${comparisonRows.length} dimension${
        comparisonRows.length === 1 ? '' : 's'
      }.`,
      columns,
      documentRefs: allDocRefs,
      matchingInfo,
      rows: comparisonRows,
    },
    discrepancies,
    missingInfo,
    keyFindings,
  });
}

function resolveDocRef(
  candidate: unknown,
  byId: Map<string, DocumentRef>,
  byName: Map<string, DocumentRef>,
  fallbackRefs: DocumentRef[]
): DocumentRef | null {
  if (candidate && typeof candidate === 'object') {
    const obj = candidate as Record<string, unknown>;
    const id = typeof obj.documentId === 'string' ? obj.documentId.trim() : '';
    const name = typeof obj.documentName === 'string' ? obj.documentName.trim() : '';
    if (id && byId.has(id)) return byId.get(id)!;
    if (name && byName.has(name.toLowerCase())) return byName.get(name.toLowerCase())!;
  } else if (typeof candidate === 'string') {
    const val = candidate.trim();
    if (byId.has(val)) return byId.get(val)!;
    if (byName.has(val.toLowerCase())) return byName.get(val.toLowerCase())!;
  }
  return fallbackRefs.length === 1 ? fallbackRefs[0] : null;
}

function normalizeStage2Payload(
  raw: Record<string, unknown>,
  stage1Results: Stage1DocumentAnalysis[]
): Record<string, unknown> {
  const columns = stage1Results.map((r) => r.documentName);
  const documentRefs: DocumentRef[] = stage1Results.map((r) => ({
    documentId: r.documentId,
    documentName: r.documentName,
  }));
  const byId = new Map(documentRefs.map((d) => [d.documentId, d]));
  const byName = new Map(documentRefs.map((d) => [d.documentName.toLowerCase(), d]));

  const normalizeRefArray = (arr: unknown, fallbackToAll = false): DocumentRef[] => {
    if (!Array.isArray(arr)) return fallbackToAll ? documentRefs : [];
    const mapped = arr
      .map((item) => resolveDocRef(item, byId, byName, documentRefs))
      .filter((item): item is DocumentRef => item !== null);
    if (mapped.length === 0 && fallbackToAll) return documentRefs;
    return mapped;
  };

  const rawComp =
    raw.comparisonResult && typeof raw.comparisonResult === 'object'
      ? (raw.comparisonResult as Record<string, unknown>)
      : {};

  const rawRows = Array.isArray(rawComp.rows) ? rawComp.rows : [];
  const validRowStatuses = new Set(['aligned', 'differs', 'partial', 'missing']);
  const rows = rawRows.map((row: unknown, idx: number) => {
    const r = typeof row === 'object' && row ? (row as Record<string, unknown>) : {};
    const statusStr = typeof r.status === 'string' ? r.status.toLowerCase() : 'partial';
    const valuesObj =
      r.values && typeof r.values === 'object'
        ? Object.fromEntries(
            Object.entries(r.values as Record<string, unknown>).map(([k, v]) => [
              k,
              typeof v === 'string' ? v : String(v ?? '—'),
            ])
          )
        : {};
    return {
      dimension:
        typeof r.dimension === 'string' && r.dimension.trim()
          ? r.dimension
          : `Attribute ${idx + 1}`,
      category:
        typeof r.category === 'string' && r.category.trim() ? r.category : 'other',
      status: validRowStatuses.has(statusStr) ? statusStr : 'partial',
      values: valuesObj,
      supportingDocuments: normalizeRefArray(r.supportingDocuments, true),
    };
  });

  const rawMatching = Array.isArray(rawComp.matchingInfo) ? rawComp.matchingInfo : [];
  const matchingInfo = rawMatching
    .map((m: unknown, idx: number) => {
      const item = typeof m === 'object' && m ? (m as Record<string, unknown>) : {};
      const refs = normalizeRefArray(item.supportingDocuments, true);
      if (!item.field || !item.value || refs.length === 0) return null;
      return {
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id
            : `match-${idx + 1}`,
        field: String(item.field),
        category:
          typeof item.category === 'string' && item.category.trim()
            ? item.category
            : 'other',
        value: String(item.value),
        supportingDocuments: refs,
        origin: 'DIRECT_FACT' as const,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const validDiscCategories = new Set([
    'company_name',
    'address',
    'registration_number',
    'license',
    'financial',
    'date',
    'other',
  ]);
  const validSeverities = new Set(['high', 'medium', 'low']);

  const rawDiscrepancies = Array.isArray(raw.discrepancies) ? raw.discrepancies : [];
  const discrepancies = rawDiscrepancies
    .map((d: unknown, idx: number) => {
      const item = typeof d === 'object' && d ? (d as Record<string, unknown>) : {};
      const rawSources = Array.isArray(item.sources) ? item.sources : [];
      const sources = rawSources
        .map((s: unknown) => {
          const srcObj =
            typeof s === 'object' && s ? (s as Record<string, unknown>) : {};
          const resolved = resolveDocRef(srcObj, byId, byName, documentRefs);
          if (!resolved) return null;
          return {
            documentId: resolved.documentId,
            documentName: resolved.documentName,
            claim:
              typeof srcObj.claim === 'string' && srcObj.claim.trim()
                ? srcObj.claim
                : 'Referenced in document.',
            origin: 'DIRECT_FACT' as const,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const safeSources =
        sources.length > 0
          ? sources
          : documentRefs.map((ref) => ({
              documentId: ref.documentId,
              documentName: ref.documentName,
              claim:
                typeof item.description === 'string' && item.description.trim()
                  ? item.description
                  : 'See analyzed document.',
              origin: 'DIRECT_FACT' as const,
            }));

      const cat = typeof item.category === 'string' ? item.category.toLowerCase() : 'other';
      const sev = typeof item.severity === 'string' ? item.severity.toLowerCase() : 'medium';

      return {
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id
            : `disc-${idx + 1}`,
        category: validDiscCategories.has(cat) ? cat : 'other',
        topic:
          typeof item.topic === 'string' && item.topic.trim()
            ? item.topic
            : `Discrepancy ${idx + 1}`,
        severity: validSeverities.has(sev) ? sev : 'medium',
        description:
          typeof item.description === 'string' && item.description.trim()
            ? item.description
            : 'Conflict detected across documents.',
        origin: 'AI_INTERPRETATION' as const,
        sources: safeSources,
      };
    });

  const rawMissing = Array.isArray(raw.missingInfo) ? raw.missingInfo : [];
  const missingInfo = rawMissing.map((m: unknown, idx: number) => {
    const item = typeof m === 'object' && m ? (m as Record<string, unknown>) : {};
    const presentIn = normalizeRefArray(item.presentInDocuments, false);
    const missingFrom = normalizeRefArray(item.missingFromDocuments, false);
    const affectedDocs = Array.isArray(item.affectedDocuments)
      ? item.affectedDocuments.map((x) => String(x))
      : missingFrom.map((d) => d.documentName);
    return {
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id
          : `miss-${idx + 1}`,
      area:
        typeof item.area === 'string' && item.area.trim()
          ? item.area
          : `Missing Attribute ${idx + 1}`,
      category:
        typeof item.category === 'string' && item.category.trim()
          ? item.category
          : 'other',
      description:
        typeof item.description === 'string' && item.description.trim()
          ? item.description
          : 'Attribute not present in one or more documents.',
      presentInDocuments: presentIn,
      missingFromDocuments: missingFrom,
      affectedDocuments: affectedDocs,
    };
  });

  const rawFindings = Array.isArray(raw.keyFindings) ? raw.keyFindings : [];
  const keyFindings = rawFindings.map((f: unknown, idx: number) => {
    const item = typeof f === 'object' && f ? (f as Record<string, unknown>) : {};
    const rawSup = Array.isArray(item.supportingDocuments)
      ? item.supportingDocuments
      : [];
    const supportingDocuments = rawSup
      .map((s: unknown) => {
        const sObj = typeof s === 'object' && s ? (s as Record<string, unknown>) : {};
        const resolved = resolveDocRef(sObj, byId, byName, documentRefs);
        if (!resolved) return null;
        return {
          documentId: resolved.documentId,
          documentName: resolved.documentName,
          ...(typeof sObj.evidence === 'string' && sObj.evidence.trim()
            ? { evidence: sObj.evidence }
            : {}),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const origin =
      item.origin === 'DIRECT_FACT' || item.origin === 'AI_INTERPRETATION'
        ? item.origin
        : 'AI_INTERPRETATION';

    return {
      id:
        typeof item.id === 'string' && item.id.trim() ? item.id : `kf-${idx + 1}`,
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title
          : `Finding ${idx + 1}`,
      detail:
        typeof item.detail === 'string' && item.detail.trim()
          ? item.detail
          : 'Extracted from analyzed document.',
      category:
        typeof item.category === 'string' && item.category.trim()
          ? item.category
          : 'general',
      origin,
      supportingDocuments:
        supportingDocuments.length > 0 ? supportingDocuments : documentRefs,
    };
  });

  return {
    executiveSummary:
      typeof raw.executiveSummary === 'string' && raw.executiveSummary.trim()
        ? raw.executiveSummary
        : `Completed two-stage analysis of ${columns.join(', ')}.`,
    comparisonResult: {
      summary:
        typeof rawComp.summary === 'string' && rawComp.summary.trim()
          ? rawComp.summary
          : `Comparison across ${columns.length} document(s).`,
      columns,
      documentRefs,
      matchingInfo,
      rows,
    },
    discrepancies,
    missingInfo,
    keyFindings,
  };
}

export async function compareStage1WithLlm(
  provider: Exclude<ActiveAiProvider, 'mock'>,
  instruction: string,
  stage1Results: Stage1DocumentAnalysis[]
): Promise<{
  comparison: Stage2Output;
  provider: Exclude<ActiveAiProvider, 'mock'>;
  model: string;
}> {
  console.log(
    `[STAGE 2][${provider}] Comparing ${stage1Results.length} Stage 1 document extraction(s)`
  );
  const columns = stage1Results.map((r) => r.documentName);
  const documentRefs = stage1Results.map((r) => ({
    documentId: r.documentId,
    documentName: r.documentName,
  }));

  const systemPrompt = [
    'You are Stage 2 of a Two-Stage Multi-Document Intelligence pipeline.',
    'You receive ONLY the Stage 1 structured per-document extractions (never raw unattributed blobs).',
    'Compare the Stage 1 results across all documents to identify:',
    '- Matching information across documents',
    '- Conflicting values (company name differences, address mismatches, registration number mismatches, license differences, financial discrepancies, date inconsistencies)',
    '- Missing information present in some documents (or requested by the instruction) and absent in others',
    'STRICT GROUNDING RULES:',
    '1. NEVER invent values not present in the Stage 1 inputs.',
    '2. Every finding, discrepancy source, and comparison row MUST cite valid documentId and documentName from the Stage 1 inputs.',
    '3. Clearly separate direct extracted facts (origin="DIRECT_FACT") from AI-synthesized interpretations (origin="AI_INTERPRETATION").',
    '4. Respond ONLY with valid JSON matching this schema:',
    '{',
    '  "executiveSummary": string,',
    '  "comparisonResult": {',
    '    "summary": string,',
    `    "columns": ${JSON.stringify(columns)},`,
    `    "documentRefs": ${JSON.stringify(documentRefs)},`,
    '    "matchingInfo": [{ "id": string, "field": string, "category": string, "value": string, "supportingDocuments": [{ "documentId": string, "documentName": string }], "origin": "DIRECT_FACT" }],',
    '    "rows": [{ "dimension": string, "category": string, "status": "aligned" | "differs" | "partial" | "missing", "values": { "<documentName>": string }, "supportingDocuments": [{ "documentId": string, "documentName": string }] }]',
    '  },',
    '  "discrepancies": [{ "id": string, "category": "company_name" | "address" | "registration_number" | "license" | "financial" | "date" | "other", "topic": string, "severity": "high" | "medium" | "low", "description": string, "origin": "AI_INTERPRETATION", "sources": [{ "documentId": string, "documentName": string, "claim": string, "origin": "DIRECT_FACT" }] }],',
    '  "missingInfo": [{ "id": string, "area": string, "category": string, "description": string, "presentInDocuments": [{ "documentId": string, "documentName": string }], "missingFromDocuments": [{ "documentId": string, "documentName": string }], "affectedDocuments": string[] }],',
    '  "keyFindings": [{ "id": string, "title": string, "detail": string, "category": string, "origin": "DIRECT_FACT" | "AI_INTERPRETATION", "supportingDocuments": [{ "documentId": string, "documentName": string, "evidence": string }] }]',
    '}',
  ].join('\n');

  const userPrompt = [
    `USER INSTRUCTION:\n${instruction}`,
    `STAGE 1 INDIVIDUAL DOCUMENT ANALYSES (${stage1Results.length}):\n${JSON.stringify(
      stage1Results
    )}`,
  ].join('\n\n');

  const llmResponse = await callStructuredLlm(provider, systemPrompt, userPrompt);
  const raw =
    llmResponse.parsedJson && typeof llmResponse.parsedJson === 'object'
      ? (llmResponse.parsedJson as Record<string, unknown>)
      : {};

  const normalized = normalizeStage2Payload(raw, stage1Results);
  const validated = Stage2OutputSchema.safeParse(normalized);

  if (!validated.success) {
    console.error(
      `[STAGE 2][${provider}] Schema validation failed:`,
      JSON.stringify(validated.error.issues)
    );
    throw new AppError(
      502,
      `Stage 2 LLM output failed schema validation: ${validated.error.issues[0]?.message ?? 'Invalid JSON'}`
    );
  }

  console.log(
    `[STAGE 2][${provider}] Comparison complete: matches=${validated.data.comparisonResult.matchingInfo.length}, discrepancies=${validated.data.discrepancies.length}, missing=${validated.data.missingInfo.length}, findings=${validated.data.keyFindings.length}`
  );

  return {
    comparison: validated.data,
    provider: llmResponse.provider,
    model: llmResponse.model,
  };
}
