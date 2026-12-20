import { useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS } from '@/constants/config';
import { findOwningApp } from './currentApp';

/** Shown for a route this app does not ship; points to the app that does. */
export default function MovedScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const { palette } = useAppTheme();
  const [notInstalled, setNotInstalled] = useState(false);
  const owner = findOwningApp(pathname);

  const openOwner = () => {
    if (!owner) return;
    // Opens the other app at its home: deep links stay on its own allowlist.
    Linking.openURL(`${owner.scheme}://`).catch(() => setNotInstalled(true));
  };

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]}>
      <View style={s.body}>
        <Ionicons name={owner ? 'apps-outline' : 'help-circle-outline'} size={44} color={palette.primary} />
        <Text style={[s.title, { color: palette.text }]}>
          {owner ? `This is in ${owner.name}` : 'Page not found'}
        </Text>
        <Text style={[s.text, { color: palette.textSecondary }]}>
          {notInstalled && owner
            ? `${owner.name} isn't installed on this phone.`
            : owner
              ? `Open ${owner.name} to continue. You can sign in with the same account.`
              : "This page doesn't exist or has been removed."}
        </Text>
        {owner && !notInstalled && (
          <TouchableOpacity accessibilityRole="button" style={[s.button, { backgroundColor: palette.primary }]} onPress={openOwner}>
            <Text style={s.buttonText}>Open {owner.name}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity accessibilityRole="button" style={s.link} onPress={() => (router.canGoBack() ? router.back() : router.replace('/tabs/feed' as never))}>
          <Text style={[s.linkText, { color: palette.primary }]}>Go back</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  title: { fontSize: 20, fontFamily: FONTS.bold, textAlign: 'center' },
  text: { fontSize: 14, lineHeight: 20, fontFamily: FONTS.regular, textAlign: 'center' },
  button: { marginTop: 12, paddingHorizontal: 24, minHeight: 48, justifyContent: 'center', borderRadius: 12 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontFamily: FONTS.bold },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  linkText: { fontSize: 14, fontFamily: FONTS.semiBold },
});
