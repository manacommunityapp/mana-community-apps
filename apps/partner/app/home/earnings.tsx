import { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SPACING } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function PartnerEarningsScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { canViewFinance, isLoading } = useVendorAccess();

  useEffect(() => {
    if (!isLoading && !canViewFinance) {
      router.replace('/home');
    }
  }, [isLoading, canViewFinance, router]);

  if (isLoading || !canViewFinance) {
    return (
      <SafeAreaView style={[s.screen, s.center, { backgroundColor: palette.appBg }]}>
        <ActivityIndicator color={VENDOR_COLORS.accent} size="large" />
      </SafeAreaView>
    );
  }

  const tools: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'Settlements & Payouts', sub: 'Escrow holds, completed batches & payout requests', icon: 'cash-outline', route: '/vendor/settlements' },
    { title: 'Invoices & Payments', sub: 'Send invoices and track receivables', icon: 'wallet-outline', route: '/vendor/tabs/payments' },
    { title: 'Vendor Khata Ledger', sub: 'Customer and supplier credit balances', icon: 'book-outline', route: '/vendor-finance' },
    { title: 'Financial Reports', sub: 'Tax & settlement summaries', icon: 'document-text-outline', route: '/vendor-finance/reports' },
    { title: 'Commerce Analytics', sub: 'Revenue trends and top SKUs', icon: 'bar-chart-outline', route: '/vendor/analytics' },
  ];

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <Text style={[s.title, { color: palette.text }]}>Earnings &amp; Finance</Text>
        <Text style={[s.sub, { color: palette.textSecondary }]}>Available to business owners, managers &amp; accountants</Text>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {tools.map((item) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[s.iconBox, { backgroundColor: '#D1FAE5' }]}>
              <Ionicons name={item.icon} size={20} color="#059669" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.meta, { color: palette.textSecondary }]}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: SPACING.md, paddingVertical: 12 },
  title: { fontSize: 20, fontFamily: FONTS.bold },
  sub: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  content: { padding: SPACING.md, paddingTop: 4, gap: 10, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
  iconBox: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold },
  meta: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
});
