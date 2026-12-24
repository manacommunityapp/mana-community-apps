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

const RESTORED = ['gold', 'abha', 'surgery', 'hospitals', 'ipd', 'cancer', 'radiology', 'pharmacy', 'ai-assistant'];
const COMING_SOON = ['gold', 'abha', 'surgery'];
const screenFile = (name) => (name === 'ai-assistant' ? 'app/health/ai-assistant.tsx' : `app/health/${name}/index.tsx`);

describe('Health and insurance screens do not invent data', () => {
  const files = [...screens('app/health'), ...screens('app/healthcare'), ...screens('app/insurance')];

  it('keeps every health service on the Health Hub', () => {
    const hub = read('app/health/index.tsx');
    for (const name of RESTORED) {
      assert.ok(fs.existsSync(path.join(root, screenFile(name))), `${name} screen is missing`);
      assert.ok(hub.includes(`"/health/${name}"`), `the hub does not link to ${name}`);
    }
  });

  it('shows no invented price, discount or promise on the restored screens', () => {
    for (const name of RESTORED) {
      const found = read(screenFile(name)).match(/₹\s?\d|\d+% off|No-Cost|now active|Consent Granted|OTP Resent|within \d|will call you|Mana AI|1800-180-4104|trained in this/i);
      assert.equal(found, null, `${name} contains "${found}"`);
    }
  });

  it('says "coming soon" and asks for nothing where nothing is behind the screen', () => {
    for (const name of COMING_SOON) {
      const screen = read(screenFile(name));
      assert.match(screen, /<ComingSoon/);
      assert.doesNotMatch(screen, /TextInput|Alert\.alert/, `${name} must not collect details or claim success`);
    }
    assert.match(read('components/health/ComingSoon.tsx'), /Coming soon/);
  });

  it('says a request was sent only after the server has taken it', () => {
    assert.match(read('app/health/ipd/index.tsx'), /setAdmission\(await healthService\.requestAdmission\(/);
    assert.match(read('app/health/pharmacy/index.tsx'), /await healthService\.requestMedicines\([\s\S]*?setSent\(true\)/);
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
