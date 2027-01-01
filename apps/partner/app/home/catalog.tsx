import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function PartnerCatalogScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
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
    <ManaAppScreen>
      <ManaTopBar
        title="Catalog & Services"
        subtitle="Slots, storefronts & specialist workspaces"
        accentColor={APP_ACCENTS.partner.accent}
        icon="pricetags"
      />

      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {items.filter((i) => i.show).map((item) => (
          <ManaCard key={item.route} onPress={() => router.push(item.route as never)} style={s.card}>
            <View style={[s.iconBox, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.partner.accentLight }]}>
              <Ionicons name={item.icon} size={20} color={isDark ? palette.primary : APP_ACCENTS.partner.accent} />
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
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  meta: { ...DESIGN_TYPOGRAPHY.bodySm, marginTop: 2 },
});
