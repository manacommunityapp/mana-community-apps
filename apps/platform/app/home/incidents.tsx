import React from 'react';
import { ManaAppScreen, ManaTopBar } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';
import PlatformIncidentsScreen from '@/app/platform/incidents';

export default function ControlIncidentsTabScreen() {
  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Incidents & Alerts"
        subtitle="Acknowledge SEV-1/2 probes & alerts"
        icon="warning"
        accentColor={APP_ACCENTS.platform.accent}
      />
      <PlatformIncidentsScreen />
    </ManaAppScreen>
  );
}
