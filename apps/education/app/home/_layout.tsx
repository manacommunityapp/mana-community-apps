import React from 'react';
import { ManaAppTabs, type ManaTabScreenConfig } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';

export default function EducationHomeTabsLayout() {
  const tabs: ManaTabScreenConfig[] = [
    { name: 'index',    title: 'Home',     icon: 'home' },
    { name: 'learning', title: 'Learning', icon: 'book' },
    { name: 'bus',      title: 'Bus',      icon: 'bus' },
    { name: 'updates',  title: 'Updates',  icon: 'megaphone' },
    { name: 'profile',  title: 'Profile',  icon: 'person' },
  ];

  return <ManaAppTabs tabs={tabs} accentColor={APP_ACCENTS.education.accent} />;
}
