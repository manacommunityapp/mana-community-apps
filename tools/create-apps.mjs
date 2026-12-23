#!/usr/bin/env node
/** Creates the project files for any app in apps.json that has no folder yet. Existing apps are left alone. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apps = require('../packages/shared/platform/apps.json');
const shared = require('../packages/shared/package.json');
const json = (v) => JSON.stringify(v, null, 2) + '\n';
const server = (host) => ({ EXPO_PUBLIC_API_URL: `https://${host}`, EXPO_PUBLIC_WS_URL: `wss://${host}/ws` });
const devServer = server('dev.manacommunityhub.com');
const liveServer = server('manacommunityhub.com');

for (const id of Object.keys(apps)) {
  const dir = path.join(root, 'apps', id);
  if (fs.existsSync(path.join(dir, 'package.json'))) continue;
  fs.mkdirSync(path.join(dir, 'app'), { recursive: true });
  const write = (file, content) => fs.writeFileSync(path.join(dir, file), content);

  write('package.json', json({
    name: `@mana/${id}`, version: '1.0.0', private: true, main: 'expo-router/entry',
    scripts: {
      start: 'node ../../tools/start.mjs', 'start:local': 'node ../../tools/start.mjs local',
      'start:cloud': 'node ../../tools/start.mjs cloud', android: 'expo run:android', ios: 'expo run:ios',
      web: 'expo start --web', typecheck: 'tsc --noEmit', 'expo:check': 'expo install --check',
      'build:check': 'expo export --platform android --output-dir dist-ci',
      'build:check:ios': 'expo export --platform ios --output-dir dist-ci-ios',
    },
    dependencies: { '@mana/shared': '*', ...shared.dependencies },
  }));
  write('app.config.js', `module.exports = () => require('../../tools/app-config.cjs')('${id}');\n`);
  write('babel.config.js', "module.exports = (api) => {\n  api.cache(true);\n  return { presets: ['babel-preset-expo'] };\n};\n");
  write('metro.config.js', "const { getDefaultConfig } = require('expo/metro-config');\n\nconst config = getDefaultConfig(__dirname);\nconfig.maxWorkers = Math.min(config.maxWorkers ?? 4, 4);\n\nmodule.exports = config;\n");
  write('tsconfig.json', json({ extends: '../../tsconfig.base.json', compilerOptions: { paths: { '@/*': ['../../packages/shared/*'] } }, include: ['app/**/*.ts', 'app/**/*.tsx'] }));
  write('eas.json', json({
    cli: { version: '>= 10.0.0', appVersionSource: 'remote' },
    build: {
      development: { developmentClient: true, distribution: 'internal', android: { buildType: 'apk' }, env: devServer },
      preview: { distribution: 'internal', android: { buildType: 'apk' }, env: devServer },
      production: { autoIncrement: true, android: { buildType: 'app-bundle' }, env: liveServer },
    },
  }));
  write('app/_layout.tsx', "export { default } from '@/platform/AppRoot';\n");
  write('app/index.tsx', "export { EntryRedirect as default } from '@/platform/redirects';\n");
  write('app/+not-found.tsx', "export { default } from '@/platform/MovedScreen';\n");
  write('app/+native-intent.ts', "export { redirectSystemPath } from '@/app/+native-intent';\n");
  if (id !== 'community' && id !== 'gate') write('app/home.tsx', "export { default } from '@/platform/HubScreen';\n");
  console.log(`created apps/${id}`);
}
