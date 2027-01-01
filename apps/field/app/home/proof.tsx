import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function FieldProofScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();

  const actions: { title: string; sub: string; icon: IoniconsName; route: string; color: string }[] = [
    {
      title: 'Load Scan & Field Delivery',
      sub: 'Scan parcels on load, verify QR/OTP, capture proof & offline queue',
      icon: 'scan-outline',
      route: '/delivery/field-run',
      color: APP_ACCENTS.field.accent,
    },
    {
      title: 'Fresh Handover OTP / QR',
      sub: 'Verify customer code or report unreachable delivery',
      icon: 'keypad-outline',
      route: '/vendor/fresh/delivery-run',
      color: APP_ACCENTS.field.accent,
    },
    {
      title: 'Doorstep Basket Scanner',
      sub: 'Scan subscription bag codes at doorstep drop-off',
      icon: 'qr-code-outline',
      route: '/daily-basket/scanner',
      color: APP_ACCENTS.sports.accent,
    },
    {
      title: 'Service PIN & Photo Proof',
      sub: 'Capture before/after photos and resident PIN to close jobs',
      icon: 'camera-outline',
      route: '/home-services/provider-deck',
      color: APP_ACCENTS.partner.accent,
    },
    {
      title: 'Offline Sync & Conflicts',
      sub: 'Inspect pending or failed field sync actions',
      icon: 'sync-outline',
      route: '/sync/conflicts',
      color: '#D97706',
    },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Scan & Handover"
        subtitle="OTP, QR & photo delivery proof"
        accentColor={APP_ACCENTS.field.accent}
        icon="qr-code"
        onSosPress={() => router.push('/healthguard/sos')}
      />
      <OfflineBanner />

      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {actions.map((item) => (
          <ManaCard key={item.route} onPress={() => router.push(item.route as never)} style={s.card}>
            <View style={[s.iconBox, { backgroundColor: isDark ? `${item.color}26` : `${item.color}18` }]}>
              <Ionicons name={item.icon} size={20} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.sub, { color: palette.textMuted }]}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </ManaCard>
        ))}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 42, height: 42, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  sub: { ...DESIGN_TYPOGRAPHY.bodySm, marginTop: 2 },
});
