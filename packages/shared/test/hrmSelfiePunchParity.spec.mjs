import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const rootDir = path.resolve(import.meta.dirname, '..');

test('Mobile HRM selfie punch captures camera image, uploads media, and submits selfieMediaId + GPS', () => {
  const punchSource = fs.readFileSync(path.join(rootDir, 'app', 'hrm', 'punch.tsx'), 'utf8');
  assert.match(punchSource, /takePictureAsync/, 'punch.tsx must capture selfie photo via camera');
  assert.match(punchSource, /mediaService\.uploadMedia/, 'punch.tsx must upload captured selfie via mediaService');
  assert.match(punchSource, /source:\s*'SELFIE'/, 'punch.tsx must set source SELFIE');
  assert.match(punchSource, /selfieMediaId:\s*media\.id/, 'punch.tsx must submit uploaded selfieMediaId');
  assert.match(punchSource, /latitude:\s*coords\.lat/, 'punch.tsx must submit real GPS latitude');
  assert.match(punchSource, /longitude:\s*coords\.lng/, 'punch.tsx must submit real GPS longitude');
});
