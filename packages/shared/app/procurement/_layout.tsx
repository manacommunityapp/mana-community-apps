import { useEffect } from 'react';
import { Stack, usePathname, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, View } from 'react-native';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { ADMIN_PORTAL_ROLES } from '@/constants/permissions';
import { currentApp } from '@/platform/currentApp';
import { COLORS } from '@/constants/config';

const RESIDENT_OPEN_PREFIXES = [
  '/procurement',
  '/procurement/bulkbuy',
  '/procurement/supplier-marketplace',
  '/procurement/supplier',
];

function isResidentOpenPath(pathname: string): boolean {
  if (pathname === '/procurement' || pathname === '/procurement/') return true;
  if (pathname.startsWith('/procurement/bulkbuy') && pathname !== '/procurement/bulkbuy/new') return true;
  if (pathname.startsWith('/procurement/supplier-marketplace')) return true;
  if (pathname.startsWith('/procurement/supplier/')) return true;
  return RESIDENT_OPEN_PREFIXES.includes(pathname);
}

export default function ProcurementLayout() {
  const { user, isLoading } = useAuth();
  const { hasAnyRole } = usePermissions();
  const pathname = usePathname();
  const router = useRouter();

  const isAdmin = hasAnyRole([...ADMIN_PORTAL_ROLES]);
  const residentAllowed = isResidentOpenPath(pathname);
  const authorized = isAdmin || residentAllowed;

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace('/auth/login');
      return;
    }
    if (!authorized) {
      Alert.alert('Access Denied', 'Only society administrators can open this procurement workflow.');
      router.replace(currentApp.home as never);
    }
  }, [isLoading, user, authorized, router]);

  if (isLoading || !user || !authorized) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1E3A5F' },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: '🏭 Procurement Hub' }} />
      <Stack.Screen name="supplier-marketplace" options={{ title: 'Supplier Marketplace' }} />
      <Stack.Screen name="rfq/new" options={{ title: 'Create RFQ', presentation: 'modal' }} />
      <Stack.Screen name="rfq/[id]" options={{ title: 'RFQ Detail' }} />
      <Stack.Screen name="purchase-orders" options={{ title: 'Purchase Orders' }} />
      <Stack.Screen name="association" options={{ title: 'Association Procurement' }} />
      <Stack.Screen name="manage-suppliers" options={{ title: 'Manage Suppliers' }} />
      <Stack.Screen name="submit-quote" options={{ title: 'Record Supplier Quote', presentation: 'modal' }} />
      <Stack.Screen name="analytics" options={{ title: 'Procurement Analytics' }} />
      <Stack.Screen name="add-product" options={{ title: 'Add Product', presentation: 'modal' }} />
      <Stack.Screen name="finance" options={{ title: 'MSME Finance Connect' }} />
      <Stack.Screen name="supplier/[id]" options={{ title: 'Supplier Profile' }} />
      <Stack.Screen name="auction/index" options={{ title: 'Reverse Auctions' }} />
      <Stack.Screen name="auction/new" options={{ title: 'New Auction', presentation: 'modal' }} />
      <Stack.Screen name="auction/[id]" options={{ title: 'Auction Detail' }} />
      <Stack.Screen name="bulkbuy/index" options={{ title: 'BulkBuy Campaigns' }} />
      <Stack.Screen name="bulkbuy/new" options={{ title: 'New Campaign', presentation: 'modal' }} />
      <Stack.Screen name="bulkbuy/[id]" options={{ title: 'Campaign Detail' }} />
      <Stack.Screen name="calendar/index" options={{ title: 'Purchase Calendar' }} />
      <Stack.Screen name="calendar/new" options={{ title: 'Schedule Item', presentation: 'modal' }} />
      <Stack.Screen name="record-delivery" options={{ title: 'Record Delivery', presentation: 'modal' }} />
      <Stack.Screen name="mana-buddy" options={{ title: '🤖 Mana Buddy' }} />
      <Stack.Screen name="reorder-suggestions" options={{ title: 'Smart Reorder' }} />
      <Stack.Screen name="savings-dashboard" options={{ title: 'Savings Dashboard' }} />
    </Stack>
  );
}
