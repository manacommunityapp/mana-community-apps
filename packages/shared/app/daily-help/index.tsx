import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '@/constants/config';

/**
 * Household staff are checked in and out by the guard at the gate, against the gate's own
 * tablet. This screen used to offer residents "scan entry" buttons with a made-up "Main Gate"
 * and their own user number as the staff ID; the server only takes staff gate entries from gate
 * staff and the office, so those buttons could never work.
 */
export default function DailyHelpScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Daily Help</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Arrivals are recorded at the gate</Text>
          <Text style={styles.hint}>
            The guard checks your household staff in and out at the gate, and you are notified when they arrive.
          </Text>
          <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => router.push('/home-services/my-help' as never)}>
            <Text style={styles.buttonText}>See my household help</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  scroll: { padding: 16, gap: 16 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  card: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1e293b' },
  hint: { fontSize: 13, color: '#475569' },
  button: { backgroundColor: COLORS.primary, paddingVertical: 10, borderRadius: 8, alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#ffffff', fontWeight: '600' },
});
