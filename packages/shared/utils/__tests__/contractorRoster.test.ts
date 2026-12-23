import { agencyFormError, parseAmount, quotaState, shiftMonth, workerGaps } from '../contractorRoster';

describe('quotaState', () => {
  it('treats 0 or missing as no limit', () => {
    expect(quotaState(5, 0)).toBe('NO_LIMIT');
    expect(quotaState(5, null)).toBe('NO_LIMIT');
  });
  it('compares on-duty with the limit', () => {
    expect(quotaState(3, 5)).toBe('UNDER');
    expect(quotaState(5, 5)).toBe('AT');
    expect(quotaState(6, 5)).toBe('OVER');
  });
});

describe('shiftMonth', () => {
  it('crosses year boundaries', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
});

describe('parseAmount', () => {
  it('accepts blank and non-negative numbers only', () => {
    expect(parseAmount('  ')).toEqual({});
    expect(parseAmount('120.5')).toEqual({ value: 120.5 });
    expect(parseAmount('-1').error).toBeTruthy();
    expect(parseAmount('abc').error).toBeTruthy();
  });
});

describe('agencyFormError', () => {
  const ok = { agencyName: 'Clean Co', contactPerson: 'Ravi', phone: '98480', rate: '120', quota: '10' };
  it('passes a complete form', () => expect(agencyFormError(ok)).toBeNull());
  it('asks for the required fields the server needs', () => {
    expect(agencyFormError({ ...ok, agencyName: ' ' })).toContain('agency name');
    expect(agencyFormError({ ...ok, contactPerson: '' })).toContain('contact person');
    expect(agencyFormError({ ...ok, phone: '' })).toContain('phone');
  });
  it('refuses a fractional headcount limit and a negative rate', () => {
    expect(agencyFormError({ ...ok, quota: '2.5' })).toContain('whole number');
    expect(agencyFormError({ ...ok, rate: '-5' })).toContain('Hourly rate');
  });
});

describe('workerGaps', () => {
  it('lists what is missing before deployment', () => {
    expect(workerGaps({ kycVerified: false, safetyTrainingPassed: true, dpdpConsentSigned: false })).toEqual(['KYC', 'Consent']);
    expect(workerGaps({ kycVerified: true, safetyTrainingPassed: true, dpdpConsentSigned: true })).toEqual([]);
  });
});
