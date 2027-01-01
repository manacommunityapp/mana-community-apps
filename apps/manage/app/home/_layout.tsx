import React from 'react';
import { ManaAppTabs, type ManaTabScreenConfig } from '@/components/ui';
import { APP_ACCENTS } from '@/constants/theme';

export default function ManageHomeTabsLayout() {
  const tabs: ManaTabScreenConfig[] = [
    { name: 'index',      title: 'Overview',   icon: 'grid' },
    { name: 'approvals',  title: 'Approvals',  icon: 'checkmark-done' },
    { name: 'operations', title: 'Operations', icon: 'construct' },
    { name: 'finance',    title: 'Finance',    icon: 'wallet' },
    { name: 'more',       title: 'More',       icon: 'ellipsis-horizontal' },
  ];

  return <ManaAppTabs tabs={tabs} accentColor={APP_ACCENTS.manage.accent} />;
}
