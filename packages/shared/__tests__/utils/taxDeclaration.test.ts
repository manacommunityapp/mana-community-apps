import { buildDeclaration, errorMessage, financialYearOf } from '../../utils/taxDeclaration';

describe('tax declaration helpers', () => {
  it('labels financial years from April', () => {
    expect(financialYearOf(new Date(2026, 11, 23))).toBe('2026-27');
    expect(financialYearOf(new Date(2027, 1, 10))).toBe('2026-27');
    expect(financialYearOf(new Date(2026, 3, 1))).toBe('2026-27');
    expect(financialYearOf(new Date(2026, 2, 31))).toBe('2025-26');
  });

  it('builds a declaration body, treating blanks as zero and allowing commas', () => {
    const built = buildDeclaration('2026-27', 'OLD', { section80c: '1,50,000', section80d: '25000.5', hraExemption: '' });
    expect(built).toEqual({
      body: {
        financialYear: '2026-27', taxRegime: 'OLD',
        section80c: 150000, section80d: 25000.5, hraExemption: 0, homeLoanInterest: 0, otherDeductions: 0,
      },
    });
  });

  it('refuses negative or non-numeric amounts', () => {
    expect(buildDeclaration('2026-27', 'OLD', { section80c: '-5' })).toEqual({ error: 'Section 80C must be a positive amount.' });
    expect(buildDeclaration('2026-27', 'OLD', { homeLoanInterest: 'abc' })).toEqual({ error: 'Home-loan interest must be a positive amount.' });
  });

  it('reads server messages from JSON and arraybuffer error bodies', () => {
    expect(errorMessage({ response: { data: { message: 'Payslip not published' } } }, 'x')).toBe('Payslip not published');
    const buf = new TextEncoder().encode(JSON.stringify({ message: 'You can download only your own published payslips' })).buffer;
    expect(errorMessage({ response: { data: buf } }, 'x')).toBe('You can download only your own published payslips');
    expect(errorMessage(new Error('Network Error'), 'fallback')).toBe('fallback');
  });
});
