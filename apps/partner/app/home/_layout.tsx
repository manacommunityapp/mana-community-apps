import React from 'react';
import { ManaAppTabs, type ManaTabScreenConfig } from '@/components/ui';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { APP_ACCENTS } from '@/constants/theme';

export default function PartnerHomeTabsLayout() {
  const { canViewFinance } = useVendorAccess();

  const tabs: ManaTabScreenConfig[] = [
    { name: 'index',    title: 'Dashboard', icon: 'grid' },
    { name: 'orders',   title: 'Work',      icon: 'receipt' },
    { name: 'catalog',  title: 'Catalog',   icon: 'pricetags' },
    { name: 'earnings', title: 'Earnings',  icon: 'wallet', hidden: !canViewFinance },
    { name: 'team',     title: 'Profile',   icon: 'person' },
  ];

  return <ManaAppTabs tabs={tabs} accentColor={APP_ACCENTS.partner.accent} />;
}
