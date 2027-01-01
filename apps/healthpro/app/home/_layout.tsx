import React from 'react';
import { ManaAppTabs, type ManaTabScreenConfig } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';

export default function HealthProHomeTabsLayout() {
  const tabs: ManaTabScreenConfig[] = [
    { name: 'index',     title: 'Inbox',     icon: 'mail-unread' },
    { name: 'patients',  title: 'Patients',  icon: 'people' },
    { name: 'incidents', title: 'Incidents', icon: 'alert-circle' },
    { name: 'insights',  title: 'Insights',  icon: 'stats-chart' },
    { name: 'profile',   title: 'Profile',   icon: 'person' },
  ];

  return <ManaAppTabs tabs={tabs} accentColor={APP_ACCENTS.healthpro.accent} />;
}
