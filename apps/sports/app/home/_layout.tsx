import React from 'react';
import { ManaAppTabs, type ManaTabScreenConfig } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';

export default function SportsHomeTabsLayout() {
  const tabs: ManaTabScreenConfig[] = [
    { name: 'index',    title: 'Home',     icon: 'home' },
    { name: 'play',     title: 'Play',     icon: 'tennisball' },
    { name: 'events',   title: 'Events',   icon: 'trophy' },
    { name: 'payments', title: 'Payments', icon: 'card' },
    { name: 'profile',  title: 'Profile',  icon: 'person' },
  ];

  return <ManaAppTabs tabs={tabs} accentColor={APP_ACCENTS.sports.accent} />;
}
