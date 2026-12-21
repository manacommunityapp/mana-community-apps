// A visitor's OTP can be checked offline from the signed list the server sends with the roster.
jest.mock('@/services/storageAdapter', () => ({
  durableStorageAdapter: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined), isMmkvActive: () => false },
}));
jest.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));
jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { post: jest.fn(), get: jest.fn() } }));

import { hmacSha256Hex, offlineGateEngine, sha256Hex, type SignedGateRosterBundle } from '@/services/offlineGateEngine';

const secret = 'k'.repeat(64);
const otpOf5 = sha256Hex('482913');
const otpOf7 = sha256Hex('100200');

function bundle(): SignedGateRosterBundle {
  const b: SignedGateRosterBundle = {
    communityId: 1, deviceId: 'tab', gateName: 'North Gate', signingSecret: secret, rosterVersion: 3, serverEpochMs: 1000,
    expiresAtEpochMs: 2000, bundleSignature: 'x', signatureVersion: 2,
    entries: [
      { entityType: 'VISITOR_PASS', entityId: 5, passCode: 'MANA-5', subjectName: 'Ravi', status: 'APPROVED', singleUse: true },
      { entityType: 'VISITOR_PASS', entityId: 7, passCode: 'MANA-7', subjectName: 'Meera', status: 'APPROVED', singleUse: true },
    ],
    revokedPassCodes: [],
    otpCodes: [{ entityId: 7, otpHash: otpOf7 }, { entityId: 5, otpHash: otpOf5 }],
  };
  // The same text the server signs (GateOfflineSecurityService.buildOtpCanonical): sorted by pass.
  b.otpSignature = hmacSha256Hex(secret, `1|tab|3|1000|otp|5~${otpOf5};7~${otpOf7}`);
  return b;
}

describe('offline OTP', () => {
  it('finds the approved visitor an OTP belongs to', () => {
    expect(offlineGateEngine.findEntryByOtp(bundle(), '482913')?.passCode).toBe('MANA-5');
    expect(offlineGateEngine.findEntryByOtp(bundle(), ' 100200 ')?.passCode).toBe('MANA-7');
  });

  it('finds nothing for a wrong code, a non-code, or a list changed on the tablet', () => {
    expect(offlineGateEngine.findEntryByOtp(bundle(), '000000')).toBeNull();
    expect(offlineGateEngine.findEntryByOtp(bundle(), 'MANA-5')).toBeNull();
    const tampered = bundle();
    tampered.otpCodes = [...tampered.otpCodes!, { entityId: 9, otpHash: sha256Hex('111111') }];
    expect(offlineGateEngine.findEntryByOtp(tampered, '482913')).toBeNull();
    const older = bundle();
    delete older.otpCodes;
    expect(offlineGateEngine.findEntryByOtp(older, '482913')).toBeNull();
  });
});
