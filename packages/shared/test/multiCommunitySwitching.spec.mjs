import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Multi-Community Context Switching & Scoped Persona Isolation (Mobile Spec)', () => {
  function resolveContextSwitch(memberships, currentCommunityId, targetCommunityId) {
    const target = memberships.find((m) => m.communityId === targetCommunityId);
    if (!target) {
      return { allowed: false, status: 403, activeCommunityId: currentCommunityId, roles: [] };
    }
    return {
      allowed: true,
      status: 200,
      activeCommunityId: target.communityId,
      roles: target.roles,
    };
  }

  const karthikMemberships = [
    { communityId: 101, name: 'Palm Meadows (A)', roles: ['OWNER', 'RESIDENT'] },
    { communityId: 202, name: 'Cyber Heights (B)', roles: ['TENANT', 'RESIDENT'] },
    { communityId: 303, name: 'Lakeview (C)', roles: ['VENDOR', 'SERVICE_PROVIDER', 'MARKETPLACE_SELLER'] },
  ];

  it('1. Allows one user to switch seamlessly across Owner A, Tenant B, and Vendor C with scoped roles', () => {
    const stepB = resolveContextSwitch(karthikMemberships, 101, 202);
    assert.equal(stepB.allowed, true);
    assert.deepEqual(stepB.roles, ['TENANT', 'RESIDENT']);
    assert.equal(stepB.roles.includes('OWNER'), false);

    const stepC = resolveContextSwitch(karthikMemberships, 202, 303);
    assert.equal(stepC.allowed, true);
    assert.deepEqual(stepC.roles, ['VENDOR', 'SERVICE_PROVIDER', 'MARKETPLACE_SELLER']);
    assert.equal(stepC.roles.includes('OWNER'), false);
    assert.equal(stepC.roles.includes('TENANT'), false);
  });

  it('2. Rejects unauthorized Community D switch with 403 and preserves active community', () => {
    const denied = resolveContextSwitch(karthikMemberships, 101, 999);
    assert.equal(denied.allowed, false);
    assert.equal(denied.status, 403);
    assert.equal(denied.activeCommunityId, 101);
  });
});
