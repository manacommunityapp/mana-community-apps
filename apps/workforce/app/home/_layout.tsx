import React from 'react';
import { ManaAppTabs, type ManaTabScreenConfig } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';

export default function WorkforceHomeTabsLayout() {
  const tabs: ManaTabScreenConfig[] = [
    { name: 'index',    title: 'Home',     icon: 'home' },
    { name: 'punch',    title: 'Punch',    icon: 'finger-print' },
    { name: 'schedule', title: 'Schedule', icon: 'calendar' },
    { name: 'requests', title: 'Requests', icon: 'document-text' },
    { name: 'profile',  title: 'Profile',  icon: 'person' },
  ];

  return <ManaAppTabs tabs={tabs} accentColor={APP_ACCENTS.workforce.accent} />;
}
