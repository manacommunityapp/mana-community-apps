import api from './apiClient';
import { useAuth } from '@/hooks/useAuth';
import type {
  AppLifecycleState,
  FamilyResolutionRaceResult,
  OemVendor,
  OemWakeupEvaluationResult,
} from '@/types/intercomMatrix';

export const intercomMatrixService = {
  async evaluateOemWakeup(
    oemVendor: OemVendor,
    appState: AppLifecycleState,
    autostartWhitelisted: boolean,
  ): Promise<OemWakeupEvaluationResult> {
    const res = await api.post<OemWakeupEvaluationResult>('/notifications/matrix/oem-wakeup', {
      oemVendor,
      appState,
      fcmHighPriority: true,
      fcmTtlSeconds: 15,
      apnsVoipPushType: oemVendor === 'APPLE_IOS',
      oemAutostartWhitelisted: autostartWhitelisted,
      dozeExempted: autostartWhitelisted,
    });
    return res.data;
  },

  async runFamilyRace(communityId?: number): Promise<FamilyResolutionRaceResult> {
    const user = useAuth.getState().user;
    const resolved = communityId ?? Number(user?.communityId);
    if (!Number.isFinite(resolved) || resolved <= 0) {
      throw new Error('Community could not be determined for this notification.');
    }
    const flatNumber = (user?.flatNo ?? user?.flatNumber ?? '').trim();
    if (!flatNumber) {
      throw new Error('Flat number is missing from your profile.');
    }
    const res = await api.post<FamilyResolutionRaceResult>('/notifications/matrix/family-race', {
      communityId: resolved,
      flatNumber,
      visitorName: 'Test Visitor',
      // Device ids/decisions are fixtures for this diagnostic race simulation.
      firstDeviceId: 'DEV-PRIMARY',
      firstDecision: 'APPROVE',
      secondDeviceId: 'DEV-SECONDARY',
      secondDecision: 'DENY',
    });
    return res.data;
  },
};
