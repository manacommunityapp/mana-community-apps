import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(process.cwd(), '../..');

describe('Partner and Field shells, registration, and iOS build check', () => {
  it('ships custom 5-tab /home shells for Partner and Field', () => {
    for (const tab of ['_layout.tsx', 'index.tsx', 'orders.tsx', 'catalog.tsx', 'earnings.tsx', 'team.tsx']) {
      assert.equal(fs.existsSync(path.join(repoRoot, 'apps/partner/app/home', tab)), true);
    }
    for (const tab of ['_layout.tsx', 'index.tsx', 'jobs.tsx', 'route.tsx', 'proof.tsx', 'earnings.tsx']) {
      assert.equal(fs.existsSync(path.join(repoRoot, 'apps/field/app/home', tab)), true);
    }
  });

  it('configures build:check:ios on every workspace app and CI', () => {
    const apps = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages/shared/platform/apps.json'), 'utf8'));
    for (const id of Object.keys(apps)) {
      const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'apps', id, 'package.json'), 'utf8'));
      assert.ok(pkg.scripts['build:check:ios']?.includes('--platform ios'));
    }
    const ci = fs.readFileSync(path.join(repoRoot, '.github/workflows/validation.yml'), 'utf8');
    assert.ok(ci.includes('build:check:ios'));
  });
});
