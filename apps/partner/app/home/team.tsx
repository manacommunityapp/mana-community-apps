import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaButton, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

export default function PartnerTeamScreen() {
  const router = useRouter();
  const { palette, isDark, toggleTheme } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { user, logout } = useAuth();
  const { memberships, canAccessPortal } = useVendorAccess();

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Team & Profile"
        subtitle={user?.email || user?.phone || 'Partner account'}
        accentColor={APP_ACCENTS.partner.accent}
        icon="person"
        rightSlot={
          <ManaButton
            label={isDark ? 'Light' : 'Dark'}
            variant="secondary"
            icon={isDark ? 'sunny-outline' : 'moon-outline'}
            onPress={toggleTheme}
            style={{ minHeight: 40, paddingHorizontal: 10 }}
          />
        }
      />

      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>Assigned Storefronts</Text>
        {memberships.length === 0 ? (
          <ManaCard style={s.card}>
            <Text style={[s.cardTitle, { color: palette.text }]}>{user?.fullName || 'Partner Account'}</Text>
            <Text style={[s.meta, { color: palette.textMuted }]}>Role: {user?.role || 'PARTNER'}</Text>
          </ManaCard>
        ) : (
          memberships.map((m) => (
            <ManaCard key={m.id} style={s.card}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{m.vendorBusinessName || `Vendor #${m.vendorId}`}</Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>Staff role: {m.vendorRole}</Text>
            </ManaCard>
          ))
        )}

        <Text style={[s.sectionTitle, { color: palette.text, marginTop: 4 }]}>Documents &amp; Account</Text>
        {canAccessPortal ? (
          <ManaCard onPress={() => router.push('/vendor/documents')} style={s.row}>
            <View style={[s.iconBox, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.partner.accentLight }]}>
              <Ionicons name="document-attach-outline" size={18} color={APP_ACCENTS.partner.accent} />
            </View>
            <Text style={[s.rowText, { color: palette.text }]}>Vendor Compliance Documents</Text>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </ManaCard>
        ) : null}

        <ManaCard onPress={() => router.push('/settings')} style={s.row}>
          <View style={[s.iconBox, { backgroundColor: palette.primaryLight }]}>
            <Ionicons name="settings-outline" size={18} color={palette.primary} />
          </View>
          <Text style={[s.rowText, { color: palette.text }]}>Settings &amp; Password</Text>
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        </ManaCard>

        <ManaCard onPress={() => router.push('/notifications')} style={s.row}>
          <View style={[s.iconBox, { backgroundColor: palette.primaryLight }]}>
            <Ionicons name="notifications-outline" size={18} color={palette.primary} />
          </View>
          <Text style={[s.rowText, { color: palette.text }]}>Notifications</Text>
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        </ManaCard>

        <View style={{ marginTop: 8 }}>
          <ManaButton label="Sign out" variant="destructive" onPress={() => void logout()} fullWidth />
        </View>
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  card: { gap: 4 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  meta: { ...DESIGN_TYPOGRAPHY.bodySm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 38, height: 38, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, ...DESIGN_TYPOGRAPHY.titleMd },
});
