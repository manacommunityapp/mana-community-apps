import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sharedRoot = path.resolve(__dirname, '..');

describe('Nod by n8n mobile integration', () => {
  it('maps all 10 registered mobile apps in apps.json to MOBILE_NOD_PROFILES', () => {
    const apps = JSON.parse(fs.readFileSync(path.join(sharedRoot, 'platform/apps.json'), 'utf8'));
    const nodSrc = fs.readFileSync(path.join(sharedRoot, 'services/nodService.ts'), 'utf8');
    const appIds = Object.keys(apps);
    assert.equal(appIds.length, 10);

    for (const id of appIds) {
      assert.match(nodSrc, new RegExp(`\\b${id}:\\s*\\{`), `Missing MOBILE_NOD_PROFILES entry for '${id}'`);
    }
  });

  it('exposes EXPO_PUBLIC_NOD_BRIDGE_URL and EXPO_PUBLIC_NOD_PUBLIC_URL in CONFIG', () => {
    const cfg = fs.readFileSync(path.join(sharedRoot, 'constants/config.ts'), 'utf8');
    assert.match(cfg, /EXPO_PUBLIC_NOD_BRIDGE_URL/);
    assert.match(cfg, /EXPO_PUBLIC_NOD_PUBLIC_URL/);
  });

  it('never fakes success when the Nod MCP bridge is unconfigured or offline', () => {
    const nodSrc = fs.readFileSync(path.join(sharedRoot, 'services/nodService.ts'), 'utf8');
    assert.match(nodSrc, /status:\s*'unavailable'/);
    assert.match(nodSrc, /X-Mana-Mobile-App/);
    assert.match(nodSrc, /status === 202/);
  });

  it('matches all Nod skill IDs referenced by mobile profiles against mana-community-automation', () => {
    const nodSrc = fs.readFileSync(path.join(sharedRoot, 'services/nodService.ts'), 'utf8');
    const skillsDir = path.resolve(sharedRoot, '../../../../mana-community-automation/nod/skills');
    const skills = [...nodSrc.matchAll(/skill:\s*'([^']+)'/g)].map((m) => m[1]);
    assert.ok(skills.length >= 10);
    for (const skill of new Set(skills)) {
      const skillMd = path.join(skillsDir, skill, 'SKILL.md');
      assert.ok(fs.existsSync(skillMd), `Missing SKILL.md for '${skill}' at ${skillMd}`);
    }
  });
});
