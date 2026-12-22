import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS } from '@/constants/config';
import { currentApp } from './currentApp';

/** Home for apps that bring together several work areas. Tiles come from apps.json. */
export default function HubScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { user, roles, workforceCapabilities, logout } = useAuth();
  // Capabilities count too: drivers, delivery staff and HR employees often hold no platform role.
  const held = [...roles, ...workforceCapabilities];
  const items = currentApp.hub.filter((i) => !i.roles || i.roles.some((r) => held.includes(r)));
  const go = (route: string) => router.push(route as never);

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <View style={s.headerText}>
          <Text accessibilityRole="header" style={[s.title, { color: palette.text }]}>{currentApp.name}</Text>
          <Text style={[s.subtitle, { color: palette.textSecondary }]} numberOfLines={1}>
            {user?.communityName || currentApp.tagline}
          </Text>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Notifications" style={s.iconButton} onPress={() => go('/notifications')}>
          <Ionicons name="notifications-outline" size={22} color={palette.text} />
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Settings" style={s.iconButton} onPress={() => go('/settings')}>
          <Ionicons name="settings-outline" size={22} color={palette.text} />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={s.list}>
        {items.map((item) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[s.tile, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => go(item.route)}
          >
            <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={26} color={palette.primary} />
            <View style={s.headerText}>
              <Text style={[s.tileTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.subtitle, { color: palette.textSecondary }]}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        ))}
        <TouchableOpacity accessibilityRole="button" style={s.signOut} onPress={() => void logout()}>
          <Text style={[s.signOutText, { color: palette.primary }]}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 },
  headerText: { flex: 1 },
  title: { fontSize: 22, fontFamily: FONTS.bold },
  subtitle: { fontSize: 13, fontFamily: FONTS.regular, marginTop: 2 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 20, paddingTop: 6, gap: 12 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 14, borderWidth: 1 },
  tileTitle: { fontSize: 16, fontFamily: FONTS.bold },
  signOut: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  signOutText: { fontSize: 14, fontFamily: FONTS.semiBold },
});
