#!/usr/bin/env node
/**
 * For each app, follows imports from its routes and reports:
 *  - links to screens the app doesn't ship (they open the "This is in ..." page)
 *  - npm packages the app uses but doesn't list in its package.json (fails)
 *  - with --packages, npm packages it lists but never imports
 *
 *   node tools/audit-links.mjs [appId] [--packages]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shared = path.join(root, 'packages/shared');
const apps = require('../packages/shared/platform/apps.json');
const { ownsRoute } = require('../packages/shared/platform/routeRules.js');
const only = process.argv.slice(2).find((a) => !a.startsWith('--'));

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const manifest = require('../packages/shared/package.json');
const known = { ...manifest.devDependencies, ...manifest.dependencies };
const cache = new Map();
const IMPORT = /(?:from\s+|import\s+|import\(\s*|require\(\s*)['"]([^'"]+)['"]/g;
const LINK = /(?:router\.(?:push|replace|navigate)\(\s*|href=\{?\s*|pathname:\s*|route:\s*)(['"`])(\/[^'"`]*)\1/g;

function resolve(spec, from) {
  const base = spec.startsWith('@/') ? path.join(shared, spec.slice(2)) : path.resolve(path.dirname(from), spec);
  return ['', '.ts', '.tsx', '.js', '.json', '/index.ts', '/index.tsx']
    .map((ext) => base + ext).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
}
function read(file) {
  if (!cache.has(file)) {
    const text = /\.[jt]sx?$/.test(file) ? fs.readFileSync(file, 'utf8') : '';
    cache.set(file, {
      imports: [...text.matchAll(IMPORT)].map((m) => m[1]),
      links: [...text.matchAll(LINK)].map((m) => m[2].split(/[?#]/)[0].replace(/\$\{[^}]*\}/g, '_')),
    });
  }
  return cache.get(file);
}

for (const [id, app] of Object.entries(apps)) {
  if (only && only !== id) continue;
  const queue = walk(path.join(root, 'apps', id, 'app'));
  const seen = new Set(queue);
  const packages = new Set();
  const missing = new Map();
  const shipsFeed = ['tabs/feed', 'onboarding', 'onboarding/tour', ''];
  while (queue.length) {
    const file = queue.pop();
    const { imports, links } = read(file);
    for (const spec of imports) {
      if (spec.startsWith('.') || spec.startsWith('@/')) {
        const next = resolve(spec, file);
        if (next && !seen.has(next)) { seen.add(next); queue.push(next); }
      } else packages.add(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
    }
    if (file.includes(`${path.sep}platform${path.sep}`)) continue;
    for (const link of links) {
      const route = link.replace(/^\/+|\/+$/g, '');
      if (ownsRoute(app, route) || shipsFeed.includes(route) || (route === 'home' && app.hub.length)) continue;
      if (!missing.has(link)) missing.set(link, new Set());
      missing.get(link).add(path.relative(shared, file).replace(/\\/g, '/'));
    }
  }
  console.log(`\n${app.name}: ${seen.size} files, ${missing.size} links to screens in other apps`);
  for (const [link, files] of [...missing].sort()) console.log(`  ${link}  <- ${[...files].slice(0, 3).join(', ')}`);
  const declared = require(`../apps/${id}/package.json`).dependencies;
  const undeclared = [...packages].filter((p) => known[p] && !declared[p]);
  if (undeclared.length) {
    console.error(`  MISSING from apps/${id}/package.json: ${undeclared.join(', ')}`);
    process.exitCode = 1;
  }
  if (process.argv.includes('--packages')) {
    console.log(`  listed but not imported: ${Object.keys(declared).filter((d) => d !== '@mana/shared' && !packages.has(d)).join(', ')}`);
  }
}
