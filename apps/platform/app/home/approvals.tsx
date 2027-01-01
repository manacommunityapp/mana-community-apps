import React from 'react';
import { ManaAppScreen, ManaTopBar } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';
import PlatformApprovalsScreen from '@/app/platform/approvals';

export default function ControlApprovalsTabScreen() {
  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Change Approvals"
        subtitle="Two-person governance queue"
        icon="checkmark-done"
        accentColor={APP_ACCENTS.platform.accent}
      />
      <PlatformApprovalsScreen />
    </ManaAppScreen>
  );
}
