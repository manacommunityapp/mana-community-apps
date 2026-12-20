import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Local SVG QR Pass Rendering Spec', () => {
  test('1. package.json declares react-native-qrcode-svg and react-native-svg', () => {
    const pkg = JSON.parse(read('package.json'));
    assert.ok(pkg.dependencies['react-native-qrcode-svg'], 'react-native-qrcode-svg must be installed');
    assert.ok(pkg.dependencies['react-native-svg'], 'react-native-svg must be installed');
  });

  test('2. QrCodeDisplay wraps react-native-qrcode-svg with empty-value & error fallback', () => {
    const src = read('components/common/QrCodeDisplay.tsx');
    assert.match(src, /from 'react-native-qrcode-svg'/);
    assert.match(src, /if \(!trimmed \|\| hasError\)/);
    assert.match(src, /onError=\{\(\) => setHasError\(true\)\}/);
  });

  test('3. Backend-backed pass screens and QR Studio use local QrCodeDisplay without api.qrserver.com or toqr', () => {
    const targets = [
      'components/group-buying/QRPickupPass.tsx',
      'components/common/GatePassQR.tsx',
      'components/commerce/UniversalHandoverPassModal.tsx',
      'app/ops/passes.tsx',
      'app/mkit/qr-studio.tsx',
      'app/academy/index.tsx',
      'app/academy/my-learning.tsx',
      'app/trips/index.tsx',
      'app/offers/my-claims.tsx',
    ];

    for (const rel of targets) {
      const src = read(rel);
      assert.match(src, /QrCodeDisplay/, `${rel} should render local QrCodeDisplay`);
      assert.doesNotMatch(src, /api\.qrserver\.com/, `${rel} must not send tokens to api.qrserver.com`);
      assert.doesNotMatch(src, /from 'toqr'/, `${rel} must not depend on undeclared transitive toqr`);
    }
  });

  test('4. Group buying QRPickupPass resolves qrCode, pickupQrCode, and qrToken safely', () => {
    const src = read('components/group-buying/QRPickupPass.tsx');
    assert.match(src, /order\.qrCode \|\| order\.pickupQrCode \|\| order\.qrToken/);
    assert.match(src, /<QrCodeDisplay value=\{token\}/);
  });
});
