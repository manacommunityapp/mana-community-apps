import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SPACING } from '@/constants/config';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function FieldProofScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();

  const actions: { title: string; sub: string; icon: IoniconsName; route: string; color: string }[] = [
    {
      title: 'Load Scan & Field Delivery',
      sub: 'Scan parcels on load, verify QR/OTP, capture proof & offline queue',
      icon: 'scan-outline',
      route: '/delivery/field-run',
      color: '#0284C7',
    },
    {
      title: 'Fresh Handover OTP / QR',
      sub: 'Verify customer code or report unreachable delivery',
      icon: 'keypad-outline',
      route: '/vendor/fresh/delivery-run',
      color: '#0284C7',
    },
    {
      title: 'Doorstep Basket Scanner',
      sub: 'Scan subscription bag codes at doorstep drop-off',
      icon: 'qr-code-outline',
      route: '/daily-basket/scanner',
      color: '#059669',
    },
    {
      title: 'Service PIN & Photo Proof',
      sub: 'Capture before/after photos and resident PIN to close jobs',
      icon: 'camera-outline',
      route: '/home-services/provider-deck',
      color: '#7C3AED',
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
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <Text style={[s.title, { color: palette.text }]}>Proof &amp; Handover</Text>
        <Text style={[s.sub, { color: palette.textSecondary }]}>Server-verified OTP, QR &amp; photo completion flows</Text>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {actions.map((item) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[s.iconBox, { backgroundColor: `${item.color}18` }]}>
              <Ionicons name={item.icon} size={22} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.sub, { color: palette.textSecondary }]}>{item.sub}</Text>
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
  header: { paddingHorizontal: SPACING.md, paddingVertical: 12 },
  title: { fontSize: 20, fontFamily: FONTS.bold },
  sub: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  content: { padding: SPACING.md, paddingTop: 4, gap: 10, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
  iconBox: { width: 42, height: 42, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold },
});
