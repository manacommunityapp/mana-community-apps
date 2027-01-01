import React from 'react';
import { ManaAppTabs, type ManaTabScreenConfig } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';

export default function FieldHomeTabsLayout() {
  const tabs: ManaTabScreenConfig[] = [
    { name: 'index',    title: 'Duty',     icon: 'radio' },
    { name: 'jobs',     title: 'Jobs',     icon: 'briefcase' },
    { name: 'route',    title: 'Route',    icon: 'map' },
    { name: 'proof',    title: 'Scan',     icon: 'qr-code' },
    { name: 'earnings', title: 'Earnings', icon: 'wallet' },
  ];

  return <ManaAppTabs tabs={tabs} accentColor={APP_ACCENTS.field.accent} />;
}
