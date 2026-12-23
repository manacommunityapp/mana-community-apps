import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, RADIUS } from '@/constants/config';
import { ADMIN_COLORS } from '@/constants/adminTheme';
import { communityDeviceService, deviceCode, type CommunityDeviceDto } from '@/services/communityDeviceService';

const QUERY_KEY = ['community-devices'];

const KIND_LABEL: Record<CommunityDeviceDto['kind'], string> = {
  CLUBHOUSE_COUNTER: 'Clubhouse counter',
  LOBBY_DISPLAY: 'Lobby display',
};

function lastSeen(value?: string | null): string {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? `Last seen ${date.toLocaleString()}` : 'Not seen yet';
}

/** Approve, rename, block or remove the society's clubhouse counters and lobby displays. */
export default function CommunityDevicesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<number | null>(null);
  const [label, setLabel] = useState('');

  const { data: devices = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: communityDeviceService.list,
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  const failed = () => Alert.alert('Not changed', 'Please check your connection and try again.');

  const approve = useMutation({ mutationFn: (id: number) => communityDeviceService.approve(id), onSuccess: refresh, onError: failed });
  const block = useMutation({
    mutationFn: ({ id, blocked }: { id: number; blocked: boolean }) => communityDeviceService.setBlocked(id, blocked),
    onSuccess: refresh,
    onError: failed,
  });
  const rename = useMutation({
    mutationFn: (id: number) => communityDeviceService.rename(id, label.trim()),
    onSuccess: () => { setEditing(null); refresh(); },
  });
  const remove = useMutation({ mutationFn: (id: number) => communityDeviceService.remove(id), onSuccess: refresh, onError: failed });

  const confirmBlock = (device: CommunityDeviceDto) => {
    Alert.alert(
      'Block this tablet?',
      device.kind === 'LOBBY_DISPLAY'
        ? 'The display goes blank within a minute and cannot be set up again until you unblock it.'
        : 'The counter stops working within a few minutes, even if someone is signed in on it.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Block', style: 'destructive', onPress: () => block.mutate({ id: device.id, blocked: true }) },
      ],
    );
  };

  const confirmRemove = (device: CommunityDeviceDto) => {
    Alert.alert('Remove this tablet?', 'It disappears from this list. Setting it up again needs a new approval.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(device.id) },
    ]);
  };

  const renderDevice = ({ item }: { item: CommunityDeviceDto }) => {
    const busy = approve.isPending || block.isPending || remove.isPending;
    return (
      <View style={s.card}>
        <View style={s.row}>
          <Ionicons
            name={item.kind === 'LOBBY_DISPLAY' ? 'tv-outline' : 'storefront-outline'}
            size={24}
            color={ADMIN_COLORS.accent}
          />
          <View style={s.grow}>
            <Text style={s.name}>{item.label}</Text>
            <Text style={s.meta}>{KIND_LABEL[item.kind] ?? item.kind} · Code {deviceCode(item.deviceId)}</Text>
            <Text style={s.meta}>{lastSeen(item.lastSeenAt)}</Text>
            {item.status === 'PENDING' && (
              <Text style={s.warn}>Waiting for approval. Check the code matches the one on the tablet.</Text>
            )}
            {item.status === 'BLOCKED' && <Text style={s.error}>Blocked</Text>}
          </View>
          {editing !== item.id && (
            <TouchableOpacity
              accessibilityRole="button"
              style={s.secondary}
              onPress={() => { rename.reset(); setLabel(item.label); setEditing(item.id); }}
            >
              <Text style={s.secondaryText}>Rename</Text>
            </TouchableOpacity>
          )}
        </View>

        {editing === item.id ? (
          <View style={s.form}>
            <TextInput
              accessibilityLabel="Tablet name"
              style={s.input}
              value={label}
              onChangeText={setLabel}
              placeholder="For example, Tower A lobby"
              placeholderTextColor={COLORS.textMuted}
              maxLength={100}
              autoFocus
            />
            {rename.isError && <Text style={s.error}>Couldn&apos;t save the name. Please try again.</Text>}
            <View style={s.row}>
              <TouchableOpacity accessibilityRole="button" style={[s.secondary, s.grow]} onPress={() => setEditing(null)}>
                <Text style={s.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={[s.primary, s.grow, (!label.trim() || rename.isPending) && s.disabled]}
                disabled={!label.trim() || rename.isPending}
                onPress={() => rename.mutate(item.id)}
              >
                <Text style={s.primaryText}>{rename.isPending ? 'Saving…' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={[s.row, s.actions]}>
            {item.status === 'PENDING' && (
              <TouchableOpacity accessibilityRole="button" style={[s.action, s.grow]} disabled={busy} onPress={() => approve.mutate(item.id)}>
                <Text style={s.secondaryText}>Approve</Text>
              </TouchableOpacity>
            )}
            {item.status === 'BLOCKED' ? (
              <TouchableOpacity accessibilityRole="button" style={[s.action, s.grow]} disabled={busy} onPress={() => block.mutate({ id: item.id, blocked: false })}>
                <Text style={s.secondaryText}>Unblock</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity accessibilityRole="button" style={[s.action, s.grow]} disabled={busy} onPress={() => confirmBlock(item)}>
                <Text style={[s.secondaryText, s.danger]}>{item.status === 'PENDING' ? 'Refuse' : 'Block'}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity accessibilityRole="button" style={[s.action, s.grow]} disabled={busy} onPress={() => confirmRemove(item)}>
              <Text style={[s.secondaryText, s.danger]}>Remove</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={s.grow}>
          <Text style={s.title}>Clubhouse and lobby tablets</Text>
          <Text style={s.meta}>Set up in Mana Gate. Approve each one before it works.</Text>
        </View>
      </View>
      {isLoading ? (
        <ActivityIndicator style={s.loading} color={ADMIN_COLORS.accent} size="large" />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load tablets." />
      ) : (
        <FlatList
          data={devices}
          keyExtractor={(d) => String(d.id)}
          renderItem={renderDevice}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListEmptyComponent={
            <Text style={s.empty}>
              No tablets yet. Open Mana Gate on a tablet, sign in, and choose Clubhouse counter or Lobby display.
            </Text>
          }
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
  actions: { marginTop: 12 },
  grow: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  warn: { fontSize: 12, color: COLORS.warning, marginTop: 4 },
  error: { fontSize: 12, color: ADMIN_COLORS.danger, marginTop: 4 },
  form: { marginTop: 14, gap: 12 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 15, color: COLORS.text },
  primary: { minHeight: 44, borderRadius: RADIUS.md, backgroundColor: ADMIN_COLORS.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  primaryText: { color: COLORS.white, fontWeight: '700' },
  secondary: { minHeight: 44, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  secondaryText: { color: ADMIN_COLORS.accent, fontWeight: '700' },
  action: { minHeight: 44, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  danger: { color: ADMIN_COLORS.danger },
  disabled: { opacity: 0.5 },
  empty: { textAlign: 'center', color: COLORS.textMuted, marginTop: 48, paddingHorizontal: 24 },
});
