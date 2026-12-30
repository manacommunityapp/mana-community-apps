import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SPACING } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function PartnerCatalogScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { canAccessPortal } = useVendorAccess();

  const items: { title: string; sub: string; icon: IoniconsName; route: string; show: boolean }[] = [
    // Legacy /api/vendors/* commerce routes return 501; keep hidden until backed by a live catalog service.
    { title: 'Products & Pricing', sub: 'Manage catalog SKUs and visibility', icon: 'pricetags-outline', route: '/vendor/products', show: false },
    { title: 'Add New Product', sub: 'Publish an item or service listing', icon: 'add-circle-outline', route: '/vendor/products/create', show: false },
    { title: 'Stock & Inventory', sub: 'Adjust available counts across batches', icon: 'layers-outline', route: '/vendor/inventory', show: false },
    { title: 'Deals & Bulk Campaigns', sub: 'Manage community group-buy offers', icon: 'megaphone-outline', route: '/vendor/deals', show: false },
    { title: 'Availability & Hours', sub: 'Operating windows and holidays', icon: 'time-outline', route: '/vendor/availability', show: canAccessPortal },
    { title: 'Interior Design Studio', sub: 'Portfolio, quotations & project leads', icon: 'color-palette-outline', route: '/interiors/designer', show: true },
    { title: 'Jewellery Storefront', sub: 'Catalogue & showroom appointments', icon: 'diamond-outline', route: '/jewellery/merchant', show: true },
    { title: 'Vehicle Care Services', sub: 'Wash packages & recurring bookings', icon: 'car-sport-outline', route: '/vehicle-care/vendor', show: true },
  ];

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <Text style={[s.title, { color: palette.text }]}>Catalog &amp; Services</Text>
        <Text style={[s.sub, { color: palette.textSecondary }]}>Products, inventory, slots &amp; specialist workspaces</Text>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {items.filter((i) => i.show).map((item) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[s.iconBox, { backgroundColor: VENDOR_COLORS.accentLight }]}>
              <Ionicons name={item.icon} size={20} color={VENDOR_COLORS.accent} />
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
  header: { paddingHorizontal: SPACING.md, paddingVertical: 12 },
  title: { fontSize: 20, fontFamily: FONTS.bold },
  sub: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  content: { padding: SPACING.md, paddingTop: 4, gap: 10, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
  iconBox: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold },
  meta: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
});
