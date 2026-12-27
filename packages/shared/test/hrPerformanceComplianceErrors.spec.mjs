import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sharedRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const perfSource = fs.readFileSync(path.join(sharedRoot, 'app/hrm/performance.tsx'), 'utf8');
const compSource = fs.readFileSync(path.join(sharedRoot, 'app/hrm/compliance.tsx'), 'utf8');
const alertsAliasSource = fs.readFileSync(path.join(sharedRoot, 'app/hrm/compliance-alerts.tsx'), 'utf8');

describe('HRM Performance & Compliance Error Visibility', () => {
  it('handles every mutation and query error on the performance screen', () => {
    assert.match(perfSource, /getErrorMessage/);
    assert.match(perfSource, /const createGoal = useMutation\([\s\S]*?onError:/);
    assert.match(perfSource, /const updateProgress = useMutation\([\s\S]*?onError:/);
    assert.match(perfSource, /const updateKr = useMutation\([\s\S]*?onError:/);
    assert.match(perfSource, /const createOkr = useMutation\([\s\S]*?onError:/);
    assert.match(perfSource, /const submitSelf = useMutation\([\s\S]*?onError:/);
    assert.match(perfSource, /Alert\.alert\(/);
    assert.match(perfSource, /isError/);
    assert.match(perfSource, /orgError/);
    assert.match(perfSource, /profileIsError/);
  });

  it('handles every mutation and query error on both compliance routes', () => {
    assert.match(compSource, /getErrorMessage/);
    assert.match(compSource, /const generate = useMutation\([\s\S]*?onError:\s*handleActionError/);
    assert.match(compSource, /const acknowledge = useMutation\([\s\S]*?onError:\s*handleActionError/);
    assert.match(compSource, /const dismiss = useMutation\([\s\S]*?onError:\s*handleActionError/);
    assert.match(compSource, /isError/);
    assert.match(compSource, /orgError/);
    assert.match(alertsAliasSource, /export \{ default \} from '\.\/compliance'/);
  });
});
