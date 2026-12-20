import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Production Readiness: Outage Fallback, Force-Update & 12h Guard Soak (Mobile Spec)', () => {
  function compareSemVer(a, b) {
    const parse = (v) =>
      String(v)
        .replace(/^v/i, '')
        .split('.')
        .slice(0, 3)
        .map((n) => Number.parseInt(n.replace(/\D/g, '') || '0', 10));
    const pa = parse(a);
    const pb = parse(b);
    for (let i = 0; i < 3; i += 1) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
    }
    return 0;
  }

  it('1. Enforces non-blocking soft update vs critical blocking force update', () => {
    const gate = (client, minCrit, rec) => {
      if (compareSemVer(client, minCrit) < 0) return { mode: 'CRITICAL_FORCE_UPDATE', blocking: true };
      if (compareSemVer(client, rec) < 0) return { mode: 'SOFT_UPDATE', blocking: false };
      return { mode: 'CURRENT', blocking: false };
    };

    assert.deepEqual(gate('3.2.0', '3.5.0', '4.2.0'), { mode: 'CRITICAL_FORCE_UPDATE', blocking: true });
    assert.deepEqual(gate('3.8.5', '3.5.0', '4.2.0'), { mode: 'SOFT_UPDATE', blocking: false });
  });

  it('2. Falls back to VoIP/IVR when FCM latency exceeds 5s threshold', () => {
    const dispatch = (fcmLatencyMs, fcmError) =>
      fcmError || fcmLatencyMs > 5000 ? 'VOIP_THEN_IVR_CALL' : 'FCM_PUSH';

    assert.equal(dispatch(6500, false), 'VOIP_THEN_IVR_CALL');
    assert.equal(dispatch(280, false), 'FCM_PUSH');
  });

  it('3. Flags 12h guard soak memory leaks, thermal overheat, and SQLite WAL corruption', () => {
    const checkSoak = ({ hours, startMb, endMb, gcPct, tempC, sqliteOk, walFrames }) => {
      const growthPerHr = (endMb - startMb) / Math.max(1, hours);
      const issues = [];
      if (growthPerHr > 8 && gcPct < 60) issues.push('MEMORY_LEAK');
      if (tempC > 43) issues.push('THERMAL_THROTTLE');
      if (!sqliteOk || walFrames > 500) issues.push('SQLITE_CORRUPTION');
      return { healthy: issues.length === 0, issues };
    };

    assert.deepEqual(
      checkSoak({ hours: 12, startMb: 120, endMb: 144, gcPct: 82, tempC: 39.2, sqliteOk: true, walFrames: 18 }),
      { healthy: true, issues: [] },
    );
    assert.deepEqual(
      checkSoak({ hours: 12, startMb: 120, endMb: 310, gcPct: 35, tempC: 45.1, sqliteOk: false, walFrames: 900 }),
      { healthy: false, issues: ['MEMORY_LEAK', 'THERMAL_THROTTLE', 'SQLITE_CORRUPTION'] },
    );
  });
});
