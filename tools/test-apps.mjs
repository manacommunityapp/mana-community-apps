#!/usr/bin/env node
/**
 * App-level contract, config, permission, and route tests for each of the 9 Mana Expo apps.
 *
 * Usage:
 *   node tools/test-apps.mjs                 # test all 9 apps
 *   node tools/test-apps.mjs --app=gate      # test a single app
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const appsJson = JSON.parse(fs.readFileSync(path.join(root, 'packages/shared/platform/apps.json'), 'utf8'));

const appArg = process.argv.find((arg) => arg.startsWith('--app='));
const targetIds = appArg ? [appArg.slice('--app='.length)] : Object.keys(appsJson);

function routeExists(appDir, route) {
  const clean = route.replace(/^\/+/, '').replace(/[?#].*$/, '');
  if (!clean) return fs.existsSync(path.join(appDir, 'app', 'index.tsx'));
  const base = path.join(appDir, 'app', clean);
  const candidates = [
    `${base}.tsx`,
    `${base}.ts`,
    path.join(base, 'index.tsx'),
    path.join(base, 'index.ts'),
    path.join(base, '_layout.tsx'),
  ];
  return candidates.some((c) => fs.existsSync(c));
}

function testApp(id) {
  const appDef = appsJson[id];
  assert.ok(appDef, `Unknown app "${id}" in packages/shared/platform/apps.json`);

  const appDir = path.join(root, 'apps', id);
  assert.ok(fs.existsSync(appDir), `Missing app directory apps/${id}`);

  // 1. package.json & eas.json integrity
  const pkg = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));
  assert.equal(pkg.name, `@mana/${id}`, `apps/${id}/package.json name must be @mana/${id}`);
  assert.ok(fs.existsSync(path.join(appDir, 'eas.json')), `Missing apps/${id}/eas.json`);
  const eas = JSON.parse(fs.readFileSync(path.join(appDir, 'eas.json'), 'utf8'));
  assert.ok(eas.build, `apps/${id}/eas.json missing build profiles`);

  // 2. app.config.js matches apps.json contract
  const prevProfile = process.env.EAS_BUILD_PROFILE;
  const prevGoogle = process.env.GOOGLE_SERVICES_JSON;
  delete process.env.EAS_BUILD_PROFILE;
  delete process.env.GOOGLE_SERVICES_JSON;
  let config;
  try {
    config = require(path.join(appDir, 'app.config.js'))();
  } finally {
    if (prevProfile !== undefined) process.env.EAS_BUILD_PROFILE = prevProfile;
    if (prevGoogle !== undefined) process.env.GOOGLE_SERVICES_JSON = prevGoogle;
  }

  assert.equal(config.name, appDef.name, `[${id}] config.name mismatch`);
  assert.equal(config.slug, appDef.slug, `[${id}] config.slug mismatch`);
  assert.equal(config.scheme, appDef.scheme, `[${id}] config.scheme mismatch`);
  assert.equal(config.ios.bundleIdentifier, appDef.identifier, `[${id}] ios.bundleIdentifier mismatch`);
  assert.equal(config.android.package, appDef.identifier, `[${id}] android.package mismatch`);
  assert.equal(config.extra?.manaApp, id, `[${id}] extra.manaApp mismatch`);
  assert.equal(config.extra?.eas?.projectId, appDef.easProjectId, `[${id}] extra.eas.projectId mismatch`);

  // 3. Least-privilege permission & platform capability guards
  const perms = config.android.permissions ?? [];
  const hasBgLocation = perms.includes('android.permission.ACCESS_BACKGROUND_LOCATION');
  assert.equal(
    hasBgLocation,
    Boolean(appDef.backgroundLocation),
    `[${id}] ACCESS_BACKGROUND_LOCATION must match apps.json backgroundLocation`,
  );
  assert.equal(
    perms.includes('android.permission.RECORD_AUDIO'),
    false,
    `[${id}] RECORD_AUDIO should not be requested unless explicitly enabled`,
  );
  assert.equal(
    Boolean(config.ios.supportsTablet),
    id === 'gate',
    `[${id}] ios.supportsTablet should only be enabled for gate`,
  );
  assert.equal(
    Boolean(config.ios.associatedDomains?.length),
    id === 'community',
    `[${id}] associatedDomains should only be claimed by community`,
  );
  assert.equal(
    Boolean(config.android.intentFilters?.length),
    id === 'community',
    `[${id}] universal-link intentFilters should only be claimed by community`,
  );

  // 4. Required Expo Router entry files exist
  for (const requiredFile of ['app/_layout.tsx', 'app/index.tsx', 'app/+not-found.tsx']) {
    assert.ok(fs.existsSync(path.join(appDir, requiredFile)), `[${id}] missing ${requiredFile}`);
  }

  // 5. Landing, role home, and hub routes exist as generated files inside apps/<id>/app
  const targetRoutes = [
    appDef.home,
    ...Object.values(appDef.roleHomes ?? {}),
    ...(appDef.hub ?? []).map((tile) => tile.route),
  ];
  for (const route of targetRoutes) {
    if (route === '/home') {
      assert.ok(routeExists(appDir, route), `[${id}] missing /home route`);
      continue;
    }
    assert.ok(routeExists(appDir, route), `[${id}] missing route file for ${route}`);
  }

  // 6. Production build guard: refuse builds missing Firebase push config
  const createConfig = require(path.join(root, 'tools/app-config.cjs'));
  process.env.EAS_BUILD_PROFILE = 'production';
  delete process.env.GOOGLE_SERVICES_JSON;
  const localGoogle = path.join(root, 'packages/shared/google-services.json');
  try {
    if (!fs.existsSync(localGoogle)) {
      assert.throws(() => createConfig(id), /push notifications will not work/i, `[${id}] production build must fail without Firebase config`);
    }
  } finally {
    if (prevProfile === undefined) delete process.env.EAS_BUILD_PROFILE;
    else process.env.EAS_BUILD_PROFILE = prevProfile;
    if (prevGoogle === undefined) delete process.env.GOOGLE_SERVICES_JSON;
    else process.env.GOOGLE_SERVICES_JSON = prevGoogle;
  }

  console.log(`PASS apps/${id} (${targetRoutes.length} routes verified, perms=${perms.length})`);
}

for (const id of targetIds) {
  testApp(id);
}
console.log(`All ${targetIds.length} mobile app check(s) passed.`);
