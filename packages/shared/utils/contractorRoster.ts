/** Small, testable rules behind the contractor screens. */

export type QuotaState = 'NO_LIMIT' | 'UNDER' | 'AT' | 'OVER';

/** How the agency's on-duty count compares with its headcount limit (0 or empty = no limit). */
export function quotaState(onDuty: number, quota?: number | null): QuotaState {
  if (!quota || quota <= 0) return 'NO_LIMIT';
  if (onDuty > quota) return 'OVER';
  if (onDuty === quota) return 'AT';
  return 'UNDER';
}

/** yyyy-MM, moved by `delta` months. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function rupees(value?: number | null): string {
  return `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

/** A number typed into a form: blank is undefined, anything else must be a non-negative number. */
export function parseAmount(text: string): { value?: number; error?: string } {
  const t = text.trim();
  if (!t) return {};
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return { error: 'Enter a number of 0 or more.' };
  return { value: n };
}

export interface AgencyForm {
  agencyName: string;
  contactPerson: string;
  phone: string;
  rate: string;
  quota: string;
}

/** What is wrong with a new agency, or null. Mirrors the server's required fields. */
export function agencyFormError(f: AgencyForm): string | null {
  if (!f.agencyName.trim()) return 'Enter the agency name.';
  if (!f.contactPerson.trim()) return 'Enter the contact person.';
  if (!f.phone.trim()) return 'Enter the contact phone.';
  if (parseAmount(f.rate).error) return 'Hourly rate: enter a number of 0 or more.';
  const q = parseAmount(f.quota);
  if (q.error || (q.value !== undefined && !Number.isInteger(q.value))) return 'Headcount limit: enter a whole number.';
  return null;
}

/** Readiness gaps a supervisor should close before the worker is deployed. */
export function workerGaps(w: { kycVerified: boolean; safetyTrainingPassed: boolean; dpdpConsentSigned: boolean }): string[] {
  const gaps: string[] = [];
  if (!w.kycVerified) gaps.push('KYC');
  if (!w.safetyTrainingPassed) gaps.push('Safety training');
  if (!w.dpdpConsentSigned) gaps.push('Consent');
  return gaps;
}
