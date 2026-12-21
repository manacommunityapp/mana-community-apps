import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, RADIUS } from '@/constants/config';
import { ADMIN_COLORS } from '@/constants/adminTheme';
import { gateTabletService, type GateTabletDto } from '@/services/gateTabletService';

const QUERY_KEY = ['gate-tablets'];

function lastSeen(value?: string): string {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? `Last used ${date.toLocaleString()}` : 'Not used yet';
}

export default function GateTabletsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [gateName, setGateName] = useState('');

  const { data: tablets = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: gateTabletService.list,
  });
  const knownGates = [...new Set(tablets.flatMap((t) => (t.gateName ? [t.gateName] : [])))];

  const assign = useMutation({
    mutationFn: (deviceId: string) => gateTabletService.assignGate(deviceId, gateName.trim()),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
  });

  const block = useMutation({
    mutationFn: ({ tablet, blocked }: { tablet: GateTabletDto; blocked: boolean }) => gateTabletService.setBlocked(tablet.deviceId, blocked),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    onError: () => Alert.alert('Not changed', 'Please check your connection and try again.'),
  });

  const confirmBlock = (tablet: GateTabletDto) => {
    if (tablet.status === 'BLOCKED') {
      block.mutate({ tablet, blocked: false });
      return;
    }
    Alert.alert(
      'Block this tablet?',
      'It stops working as soon as it next connects, and loses its saved pass list. If it stays offline, it can admit visitors from that list for up to 4 hours. The guard who last used it is signed out everywhere and signs in again on a working device.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Block', style: 'destructive', onPress: () => block.mutate({ tablet, blocked: true }) },
      ],
    );
  };

  const startEditing = (tablet: GateTabletDto) => {
    assign.reset();
    setGateName(tablet.gateName ?? '');
    setEditing(tablet.deviceId);
  };

  const renderTablet = ({ item }: { item: GateTabletDto }) => (
    <View style={s.card}>
      <View style={s.row}>
        <View style={s.grow}>
          <Text style={[s.gate, !item.gateName && s.noGate]}>{item.gateName ?? 'No gate set'}</Text>
          <Text style={s.meta}>Tablet code: {item.deviceId}</Text>
          <Text style={s.meta}>{lastSeen(item.lastSeenAt)}</Text>
          {item.status === 'BLOCKED' && <Text style={s.error}>Blocked</Text>}
          {item.status === 'PENDING' && <Text style={s.error}>Waiting for approval. Check the code matches the one on the tablet.</Text>}
        </View>
        {editing !== item.deviceId && (
          <TouchableOpacity accessibilityRole="button" style={s.secondary} onPress={() => startEditing(item)}>
            <Text style={s.secondaryText}>{item.gateName ? 'Change' : 'Set gate'}</Text>
          </TouchableOpacity>
        )}
      </View>

      {editing !== item.deviceId && item.status === 'PENDING' && (
        <View style={s.row}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[s.blockButton, s.grow]}
            disabled={block.isPending}
            onPress={() => block.mutate({ tablet: item, blocked: false })}
          >
            <Text style={s.secondaryText}>Approve tablet</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            style={[s.blockButton, s.grow]}
            disabled={block.isPending}
            onPress={() => block.mutate({ tablet: item, blocked: true })}
          >
            <Text style={[s.secondaryText, s.danger]}>Refuse</Text>
          </TouchableOpacity>
        </View>
      )}

      {editing !== item.deviceId && item.status !== 'PENDING' && (
        <TouchableOpacity
          accessibilityRole="button"
          style={s.blockButton}
          disabled={block.isPending}
          onPress={() => confirmBlock(item)}
        >
          <Text style={[s.secondaryText, item.status !== 'BLOCKED' && s.danger]}>
            {item.status === 'BLOCKED' ? 'Unblock tablet' : 'Lost? Block this tablet'}
          </Text>
        </TouchableOpacity>
      )}

      {editing === item.deviceId && (
        <View style={s.form}>
          <TextInput
            accessibilityLabel="Gate name"
            style={s.input}
            value={gateName}
            onChangeText={setGateName}
            placeholder="For example, North Gate"
            placeholderTextColor={COLORS.textMuted}
            maxLength={100}
            autoFocus
          />
          <View style={s.chips}>
            {knownGates.map((gate) => (
              <TouchableOpacity key={gate} accessibilityRole="button" style={s.chip} onPress={() => setGateName(gate)}>
                <Text style={s.chipText}>{gate}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {assign.isError && <Text style={s.error}>Couldn&apos;t save the gate. Please try again.</Text>}
          <View style={s.row}>
            <TouchableOpacity accessibilityRole="button" style={[s.secondary, s.grow]} onPress={() => setEditing(null)}>
              <Text style={s.secondaryText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.primary, s.grow, (!gateName.trim() || assign.isPending) && s.disabled]}
              disabled={!gateName.trim() || assign.isPending}
              onPress={() => assign.mutate(item.deviceId)}
            >
              <Text style={s.primaryText}>{assign.isPending ? 'Saving…' : 'Save gate'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={s.grow}>
          <Text style={s.title}>Gate tablets</Text>
          <Text style={s.meta}>Entries are recorded at the gate you set here.</Text>
        </View>
      </View>
      {isLoading ? (
        <ActivityIndicator style={s.loading} color={ADMIN_COLORS.accent} size="large" />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load gate tablets." />
      ) : (
        <FlatList
          data={tablets}
          keyExtractor={(t) => t.deviceId}
          renderItem={renderTablet}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListEmptyComponent={<Text style={s.empty}>No tablets yet. A tablet appears here after a guard signs in on it.</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 12 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  loading: { marginTop: 48 },
  list: { padding: 16, gap: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  gate: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  noGate: { color: COLORS.warning },
  meta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  form: { marginTop: 14, gap: 12 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 15, color: COLORS.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, backgroundColor: ADMIN_COLORS.accentLight },
  chipText: { fontSize: 13, fontWeight: '600', color: ADMIN_COLORS.accentDark },
  primary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: ADMIN_COLORS.accent },
  primaryText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  secondary: { minHeight: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  secondaryText: { fontSize: 14, fontWeight: '700', color: ADMIN_COLORS.accent },
  disabled: { opacity: 0.5 },
  error: { fontSize: 13, color: COLORS.error },
  blockButton: { minHeight: 44, justifyContent: 'center', marginTop: 4 },
  danger: { color: COLORS.error },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, marginTop: 48, paddingHorizontal: 24 },
});
