import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SPACING } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';

export default function PartnerTeamScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { user, logout } = useAuth();
  const { memberships, canAccessPortal } = useVendorAccess();

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <Text style={[s.title, { color: palette.text }]}>Team &amp; Business</Text>
        <Text style={[s.sub, { color: palette.textSecondary }]}>{user?.email || user?.phone}</Text>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>Assigned Storefronts</Text>
        {memberships.length === 0 ? (
          <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[s.cardTitle, { color: palette.text }]}>{user?.fullName || 'Partner Account'}</Text>
            <Text style={[s.meta, { color: palette.textSecondary }]}>Role: {user?.role || 'PARTNER'}</Text>
          </View>
        ) : (
          memberships.map((m) => (
            <View key={m.id} style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{m.vendorBusinessName || `Vendor #${m.vendorId}`}</Text>
              <Text style={[s.meta, { color: palette.textSecondary }]}>Staff role: {m.vendorRole}</Text>
            </View>
          ))
        )}

        <Text style={[s.sectionTitle, { color: palette.text }]}>Documents &amp; Account</Text>
        {canAccessPortal && (
          <TouchableOpacity
            style={[s.row, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push('/vendor/documents')}
          >
            <Ionicons name="document-attach-outline" size={20} color={VENDOR_COLORS.accent} />
            <Text style={[s.rowText, { color: palette.text }]}>Vendor Compliance Documents</Text>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[s.row, { backgroundColor: palette.surface, borderColor: palette.border }]}
          onPress={() => router.push('/settings')}
        >
          <Ionicons name="settings-outline" size={20} color={palette.primary} />
          <Text style={[s.rowText, { color: palette.text }]}>Settings &amp; Password</Text>
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.row, { backgroundColor: palette.surface, borderColor: palette.border }]}
          onPress={() => router.push('/notifications')}
        >
          <Ionicons name="notifications-outline" size={20} color={palette.primary} />
          <Text style={[s.rowText, { color: palette.text }]}>Notifications</Text>
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity accessibilityRole="button" style={s.signOutBtn} onPress={() => void logout()}>
          <Text style={s.signOutText}>Sign out</Text>
        </TouchableOpacity>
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
  sectionTitle: { fontSize: 15, fontFamily: FONTS.bold, marginTop: 6 },
  card: { padding: 14, borderRadius: RADIUS.lg, borderWidth: 1, gap: 4 },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold },
  meta: { fontSize: 12, fontFamily: FONTS.regular },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
  rowText: { flex: 1, fontSize: 14, fontFamily: FONTS.semiBold },
  signOutBtn: { marginTop: 12, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  signOutText: { fontSize: 14, fontFamily: FONTS.bold, color: '#DC2626' },
});
