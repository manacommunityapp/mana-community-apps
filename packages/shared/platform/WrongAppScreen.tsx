import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS } from '@/constants/config';
import { currentApp } from './currentApp';

/** For accounts without any role this app serves. */
export function WrongAppScreen({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const { palette } = useAppTheme();
  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]}>
      <View style={s.body}>
        <Text style={[s.title, { color: palette.text }]}>This account can&apos;t use {currentApp.name}</Text>
        <Text style={[s.text, { color: palette.textSecondary }]}>
          Ask your community admin to add the right role, or sign in with a different account.
        </Text>
        <TouchableOpacity accessibilityRole="button" style={[s.button, { backgroundColor: palette.primary }]} onPress={() => void onSignOut()}>
          <Text style={s.buttonText}>Sign out</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  title: { fontSize: 20, fontFamily: FONTS.bold, textAlign: 'center' },
  text: { fontSize: 14, lineHeight: 20, fontFamily: FONTS.regular, textAlign: 'center' },
  button: { marginTop: 12, paddingHorizontal: 24, minHeight: 48, justifyContent: 'center', borderRadius: 12 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontFamily: FONTS.bold },
});
