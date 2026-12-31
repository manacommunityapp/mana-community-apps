import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const sdkDir = path.join(rootDir, 'node_modules', 'react-native-cashfree-pg-sdk');

if (fs.existsSync(sdkDir)) {
  // 1. Copy package.json into lib/package.json if missing
  const srcPkg = path.join(sdkDir, 'package.json');
  const libPkg = path.join(sdkDir, 'lib', 'package.json');
  if (fs.existsSync(srcPkg) && !fs.existsSync(libPkg)) {
    fs.copyFileSync(srcPkg, libPkg);
    console.log('[patch-cashfree] Copied package.json to lib/package.json');
  }

  // 2. Fix CFSubsCardComponent.js syntax corruption
  const subsFiles = [
    path.join(sdkDir, 'lib', 'module', 'Card', 'CFSubsCardComponent.js'),
    path.join(sdkDir, 'lib', 'commonjs', 'Card', 'CFSubsCardComponent.js'),
  ];
  for (const f of subsFiles) {
    if (fs.existsSync(f)) {
      let content = fs.readFileSync(f, 'utf8');
      const idx = content.indexOf('//# sourceMappingURL=CFSubsCardComponent.js.map: handleChange,');
      if (idx !== -1) {
        content = content.substring(0, idx) + '//# sourceMappingURL=CFSubsCardComponent.js.map';
        fs.writeFileSync(f, content, 'utf8');
        console.log(`[patch-cashfree] Fixed ${path.relative(rootDir, f)}`);
      }
      const idx2 = content.indexOf('//# sourceMappingURL=CFSubsCardComponent.js.map  onSubmitEditing:');
      if (idx2 !== -1) {
        content = content.substring(0, idx2) + '//# sourceMappingURL=CFSubsCardComponent.js.map';
        fs.writeFileSync(f, content, 'utf8');
        console.log(`[patch-cashfree] Fixed ${path.relative(rootDir, f)}`);
      }
    }
  }

  // 3. Fix CFCardComponent.js syntax corruption
  const cardFiles = [
    path.join(sdkDir, 'lib', 'module', 'Card', 'CFCardComponent.js'),
  ];
  for (const f of cardFiles) {
    if (fs.existsSync(f)) {
      let content = fs.readFileSync(f, 'utf8');
      const idx = content.indexOf('//# sourceMappingURL=CFCardComponent.js.mapnChangeText:');
      if (idx !== -1) {
        content = content.substring(0, idx) + '//# sourceMappingURL=CFCardComponent.js.map';
        fs.writeFileSync(f, content, 'utf8');
        console.log(`[patch-cashfree] Fixed ${path.relative(rootDir, f)}`);
      }
    }
  }

  // 4. Bump compileSdk in android/build.gradle so androidx.browser:1.10.0 metadata check passes on Expo SDK 58+
  const gradleFile = path.join(sdkDir, 'android', 'build.gradle');
  if (fs.existsSync(gradleFile)) {
    let gradle = fs.readFileSync(gradleFile, 'utf8');
    if (/\bcompileSdk\s+35\b/.test(gradle)) {
      gradle = gradle.replace(/\bcompileSdk\s+35\b/, 'compileSdk 37');
      fs.writeFileSync(gradleFile, gradle, 'utf8');
      console.log(`[patch-cashfree] Fixed ${path.relative(rootDir, gradleFile)} compileSdk -> 37`);
    }
  }
}
