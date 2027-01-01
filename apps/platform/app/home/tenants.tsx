import React from 'react';
import { ManaAppScreen, ManaTopBar } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';
import PlatformTenantsScreen from '@/app/platform/tenants';

export default function ControlTenantsTabScreen() {
  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Tenant Health"
        subtitle="Read-only community status lookup"
        icon="business"
        accentColor={APP_ACCENTS.platform.accent}
      />
      <PlatformTenantsScreen />
    </ManaAppScreen>
  );
}
