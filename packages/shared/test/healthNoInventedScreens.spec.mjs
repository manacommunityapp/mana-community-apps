import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf-8');
const screens = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
  const file = `${dir}/${entry.name}`;
  return entry.isDirectory() ? screens(file) : file.endsWith('.tsx') ? [file] : [];
});

// The server answers "not available yet" for all of these. A screen may come back only with a real service behind it.
const NOT_BUILT = ['gold', 'abha', 'surgery', 'hospitals', 'ipd', 'cancer', 'radiology', 'pharmacy', 'ai-assistant'];

describe('Health and insurance screens do not invent data', () => {
  const files = [...screens('app/health'), ...screens('app/healthcare'), ...screens('app/insurance')];

  it('has no screen or link for services that do not exist', () => {
    for (const file of files) {
      for (const name of NOT_BUILT) {
        assert.ok(!file.startsWith(`app/health/${name}`), `${file} has no service behind it`);
        assert.ok(!read(file).includes(`/health/${name}`), `${file} links to /health/${name}`);
      }
    }
  });

  it('shows no sample people, policies, blood stock or shared helpline', () => {
    for (const file of files) {
      const found = read(file).match(/Rahul Sharma|ROHAN SHARMA|P\/211122|18002666400|1800-419-9999|BLOOD_AVAILABILITY|Police verified/);
      assert.equal(found, null, `${file} contains "${found}"`);
    }
  });

  it('dials the crisis lines instead of only saying so', () => {
    assert.match(read('app/health/mental-health/index.tsx'), /onPress=\{\(\) => callNumber\(h\.number\)\}/);
    assert.match(read('utils/callNumber.ts'), /Linking\.openURL\(`tel:/);
    assert.match(read('constants/crisisHelplines.ts'), /"14416"/);
  });

  it('shows the home care charge the server bills', () => {
    assert.match(read('app/health/homecare/index.tsx'), /shift === "visit" \? p\.hourlyRate : p\.dailyRate/);
  });
});
