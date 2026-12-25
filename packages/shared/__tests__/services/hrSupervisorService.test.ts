jest.mock('@/services/apiClient', () => ({ __esModule: true, default: {} }));
import { anomalyLabel, eligibleFor, sortAlerts, type TimeGuardAnomaly } from '@/services/hrSupervisorService';

const a = (id: string, severity: string, status: string, at: string): TimeGuardAnomaly =>
  ({ id, anomalyType: 'GEO_JUMP', severity, status, eventTimestamp: at } as TimeGuardAnomaly);

it('lists open critical alerts first, newest first', () => {
  const sorted = sortAlerts([
    a('closed', 'CRITICAL', 'DISMISSED', '2026-12-23T10:00:00'),
    a('warn', 'WARNING', 'FLAGGED', '2026-12-23T11:00:00'),
    a('old-crit', 'CRITICAL', 'FLAGGED', '2026-12-22T09:00:00'),
    a('new-crit', 'CRITICAL', 'INVESTIGATING', '2026-12-23T09:00:00'),
  ]);
  expect(sorted.map((x) => x.id)).toEqual(['new-crit', 'old-crit', 'warn', 'closed']);
});

it('names alert types in plain words', () => {
  expect(anomalyLabel('GEO_JUMP')).toBe('Impossible travel between punches');
  expect(anomalyLabel('SOMETHING_NEW')).toBe('Something new');
});

it('offers only workers who can take the chosen punch', () => {
  const m = (status: 'NOT_IN' | 'IN' | 'OUT') => ({ employeeId: 1, name: 'R', status });
  expect(eligibleFor('IN', m('NOT_IN'))).toBe(true);
  expect(eligibleFor('IN', m('IN'))).toBe(false);
  expect(eligibleFor('OUT', m('IN'))).toBe(true);
  expect(eligibleFor('OUT', m('OUT'))).toBe(false);
});
