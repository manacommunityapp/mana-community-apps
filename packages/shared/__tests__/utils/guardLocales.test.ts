import en from '@/locales/en.json';
import hi from '@/locales/hi.json';
import mr from '@/locales/mr.json';
import kn from '@/locales/kn.json';
import ta from '@/locales/ta.json';
import te from '@/locales/te.json';

const locales: Record<string, Record<string, unknown>> = { hi, mr, kn, ta, te };

function keys(node: unknown, prefix = ''): string[] {
  if (node === null || typeof node !== 'object') return [prefix];
  return Object.entries(node as Record<string, unknown>).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe('guard-facing translations', () => {
  for (const section of ['guard', 'guardVisitors', 'guardIncidents', 'guardVehicles', 'guardParcels', 'guardPatrol', 'guardSos', 'guardAttendance', 'guardWalkIn', 'guardLog', 'guardHandover', 'guardProfile', 'guardScan', 'guardCctv', 'guardCrew', 'guardOffline', 'gate', 'childExit']) {
    it(`${section} has the same keys in every language, none empty`, () => {
      const wanted = keys((en as Record<string, unknown>)[section]).sort();
      expect(wanted.length).toBeGreaterThan(5);
      for (const [name, locale] of Object.entries(locales)) {
        const node = locale[section];
        expect({ name, keys: keys(node).sort() }).toEqual({ name, keys: wanted });
        const empty = wanted.filter((k) => {
          const value = k.split('.').reduce<unknown>((o, part) => (o as Record<string, unknown>)?.[part], node);
          return typeof value !== 'string' || value.trim() === '';
        });
        expect({ name, empty }).toEqual({ name, empty: [] });
      }
    });
  }
});
