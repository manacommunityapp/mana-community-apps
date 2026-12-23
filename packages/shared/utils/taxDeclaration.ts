import type { TaxDeclaration } from '../types/hrm';

/** Financial year label (e.g. "2026-27") for a date: April starts a new year. */
export function financialYearOf(date: Date = new Date()): string {
  const start = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export const DECLARATION_FIELDS: { key: 'section80c' | 'section80d' | 'hraExemption' | 'homeLoanInterest' | 'otherDeductions'; label: string; hint: string }[] = [
  { key: 'section80c', label: 'Section 80C', hint: 'PPF, ELSS, life insurance, tuition. Your PF is added automatically; capped at ₹1.5 lakh.' },
  { key: 'section80d', label: 'Section 80D', hint: 'Health insurance premiums.' },
  { key: 'hraExemption', label: 'HRA exemption', hint: 'Exempt part of your house rent allowance.' },
  { key: 'homeLoanInterest', label: 'Home-loan interest', hint: 'Self-occupied home; capped at ₹2 lakh.' },
  { key: 'otherDeductions', label: 'Other deductions', hint: 'Any other deduction HR has agreed.' },
];

/**
 * Turns the typed amounts into a declaration body. Blank means 0; commas are allowed.
 * Returns an error message instead when an amount is not a positive number.
 */
export function buildDeclaration(
  financialYear: string,
  taxRegime: TaxDeclaration['taxRegime'],
  values: Record<string, string>,
): { body: Partial<TaxDeclaration> } | { error: string } {
  const body: Partial<TaxDeclaration> = { financialYear, taxRegime };
  for (const f of DECLARATION_FIELDS) {
    const raw = (values[f.key] ?? '').replace(/,/g, '').trim();
    const n = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(n) || n < 0) return { error: `${f.label} must be a positive amount.` };
    body[f.key] = Math.round(n * 100) / 100;
  }
  return { body };
}

/** Message from a failed request, including one inside an arraybuffer response (PDF downloads). */
export function errorMessage(err: unknown, fallback: string): string {
  const e = err as { message?: string; response?: { data?: unknown } };
  const data = e?.response?.data;
  if (data instanceof ArrayBuffer) {
    try {
      const parsed = JSON.parse(new TextDecoder().decode(data));
      if (parsed?.message) return parsed.message;
    } catch { /* keep fallback */ }
  } else if (data && typeof data === 'object' && typeof (data as { message?: unknown }).message === 'string') {
    return (data as { message: string }).message;
  }
  return fallback;
}
