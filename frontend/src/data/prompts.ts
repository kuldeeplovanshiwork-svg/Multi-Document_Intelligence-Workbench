import type { AnalysisRecord, ExamplePrompt } from '../types';

export const EXAMPLE_PROMPTS: ExamplePrompt[] = [
  {
    id: 'compare-docs',
    label: 'Compare Documents',
    description: 'Side-by-side matrix of entities, timelines, and terms',
    prompt:
      'Compare all uploaded documents side-by-side across company name, address, registration number, license details, financial values, and effective dates.',
  },
  {
    id: 'find-discrepancies',
    label: 'Find Discrepancies',
    description: 'Spot conflicting numbers, dates, and entity mismatches',
    prompt:
      'Identify all discrepancies including company name differences, address mismatches, registration number mismatches, financial discrepancies, and date inconsistencies.',
  },
  {
    id: 'extract-financial',
    label: 'Extract Financial Info',
    description: 'Summarize budgets, pricing, revenue, and payment terms',
    prompt:
      'Extract all financial information including contract cost, annual revenue, onboarding fees, approved budgets, and payment terms with exact source citations.',
  },
  {
    id: 'risk-gap-audit',
    label: 'Missing Info & Risks',
    description: 'Surface gaps, unstated fields, and compliance risks',
    prompt:
      'Audit these documents for missing information, absent registration or license details, unstated assumptions, and operational risks.',
  },
];

export function createSampleUploadFiles(): File[] {
  const msaText = [
    'MASTER SERVICES AGREEMENT - ENTERPRISE CLOUD PLATFORM',
    'Company Name: Northstar Cloud Technologies Inc.',
    'Address: 350 Mission Street, Suite 1400, San Francisco, CA 94105',
    'Registration Number: REG-US-948210-DE',
    'License Details: SOC 2 Type II Certified (Cert #SOC2-2026-8841)',
    'Contract Cost: $185,000',
    'Payment Terms: Net 30',
    'SLA Uptime: 99.95%',
    'Effective Date: 2026-01-15',
    'Renewal Date: 2027-01-15',
  ].join('\n');

  const auditText = [
    'INTERNAL COMPLIANCE & LEGAL AUDIT SUMMARY',
    'Company Name: Northstar Cloud Technologies LLC',
    'Address: 225 Liberty Street, Floor 18, New York, NY 10281',
    'Registration Number: REG-US-771045-NY',
    'License Details: SOC 2 Type II Certified (Cert #SOC2-2026-8841)',
    'Annual Revenue: $42,500,000',
    'Contract Cost: $210,000',
    'Effective Date: 2026-02-01',
    'SLA Uptime: 99.95%',
  ].join('\n');

  const budgetCsv = [
    'Company Name,Department,Contract Cost,Onboarding Fee,Payment Terms,Effective Date,Approved Budget',
    '"Northstar Cloud Technologies Inc.","Cloud Infrastructure","$185,000","$15,000","Net 45","2026-01-15","$180,000"',
  ].join('\n');

  return [
    new File([msaText], '1_Vendor_MSA_Northstar.txt', { type: 'text/plain' }),
    new File([auditText], '2_Compliance_Audit_Summary.txt', { type: 'text/plain' }),
    new File([budgetCsv], '3_Q1_Procurement_Budget.csv', { type: 'text/csv' }),
  ];
}

export function formatAnalysisAsMarkdown(analysis: AnalysisRecord): string {
  const result = analysis.structuredResult;
  if (!result) {
    return `# Analysis Report\nInstruction: ${analysis.instruction}\n\n${analysis.summary}`;
  }

  const lines: string[] = [
    `# Multi-Document Intelligence Analysis`,
    `Instruction: ${analysis.instruction}`,
    `Provider: ${analysis.provider} (${analysis.model})`,
    `Generated: ${new Date(analysis.createdAt).toLocaleString()}`,
    `Documents: ${analysis.documents.map((d) => d.originalFilename).join(', ')}`,
    '',
    `## Executive Summary`,
    result.executiveSummary,
    '',
    `## Document Comparison`,
    result.comparisonResult.summary,
    '',
    `| Dimension | Status | ${result.comparisonResult.columns.join(' | ')} |`,
    `| --- | --- | ${result.comparisonResult.columns.map(() => '---').join(' | ')} |`,
    ...result.comparisonResult.rows.map(
      (row) =>
        `| ${row.dimension} | ${row.status} | ${result.comparisonResult.columns
          .map((col) => row.values[col] ?? '—')
          .join(' | ')} |`
    ),
    '',
    `## Discrepancies`,
    ...(result.discrepancies.length === 0
      ? ['No discrepancies detected.']
      : result.discrepancies.flatMap((d) => [
          `- **[${d.severity.toUpperCase()} / ${d.category}] ${d.topic}**: ${d.description}`,
          ...d.sources.map(
            (s) => `  - Direct Fact (${s.documentName}): ${s.claim}`
          ),
        ])),
    '',
    `## Missing Info`,
    ...(result.missingInfo.length === 0
      ? ['No missing information gaps detected.']
      : result.missingInfo.map(
          (m) =>
            `- **${m.area}**: ${m.description} *(Missing from: ${
              m.missingFromDocuments.map((d) => d.documentName).join(', ') || 'All'
            })*`
        )),
    '',
    `## Key Findings`,
    ...result.keyFindings.map(
      (f) =>
        `- **[${f.origin}] ${f.title}** (${f.supportingDocuments
          .map((d) => d.documentName)
          .join(', ')}): ${f.detail}`
    ),
  ];

  return lines.join('\n');
}
