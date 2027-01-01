import { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function PartnerEarningsScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { canViewFinance, isLoading } = useVendorAccess();

  useEffect(() => {
    if (!isLoading && !canViewFinance) {
      router.replace('/home');
    }
  }, [isLoading, canViewFinance, router]);

  if (isLoading || !canViewFinance) {
    return (
      <SafeAreaView style={[s.center, { backgroundColor: palette.appBg }]}>
        <ActivityIndicator color={APP_ACCENTS.partner.accent} size="large" />
      </SafeAreaView>
    );
  }

  const tools: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'Invoices & Payments', sub: 'Send invoices and track receivables', icon: 'wallet-outline', route: '/vendor/tabs/payments' },
    { title: 'Vendor Khata Ledger', sub: 'Customer and supplier credit balances', icon: 'book-outline', route: '/vendor-finance' },
    { title: 'GST Invoices', sub: 'Bill customers with GST and export PDF', icon: 'receipt-outline', route: '/vendor-finance/gst' },
    { title: 'Financial Reports', sub: 'Tax & settlement summaries', icon: 'document-text-outline', route: '/vendor-finance/reports' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Earnings & Finance"
        subtitle="Business owners, managers & accountants"
        accentColor={APP_ACCENTS.partner.accent}
        icon="wallet"
      />

      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {tools.map((item) => (
          <ManaCard key={item.route} onPress={() => router.push(item.route as never)} style={s.card}>
            <View style={[s.iconBox, { backgroundColor: palette.successLight }]}>
              <Ionicons name={item.icon} size={20} color={palette.onSuccessContainer} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </ManaCard>
        ))}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  meta: { ...DESIGN_TYPOGRAPHY.bodySm, marginTop: 2 },
});
