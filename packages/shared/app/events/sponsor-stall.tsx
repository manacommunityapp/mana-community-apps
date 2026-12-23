import React from 'react';
import { ActivityIndicator, FlatList, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'react-native-qrcode-svg';
import { Header } from '@/components/common/Header';
import { LoadFailed } from '@/components/common/LoadFailed';
import { eventSponsorService, type SponsorLead } from '@/services/eventSponsorService';
import { COLORS, RADIUS } from '@/constants/config';

/** Organisers: the QR code for a sponsor's stall, and the visitors it has collected. */
export default function SponsorStallScreen() {
  const router = useRouter();
  const { sponsorId } = useLocalSearchParams<{ sponsorId: string }>();
  const id = Number(sponsorId);

  const code = useQuery({ queryKey: ['sponsor-stall', id], queryFn: () => eventSponsorService.stallCode(id), enabled: !!id });
  const leads = useQuery({ queryKey: ['sponsor-leads', id], queryFn: () => eventSponsorService.leads(id), enabled: !!id });

  const shareList = async () => {
    const rows = (leads.data ?? []).map(l => `${l.name}${l.phone ? `, ${l.phone}` : ''}`);
    await Share.share({
      title: `${code.data?.sponsorName ?? 'Sponsor'} stall visitors`,
      message: `${code.data?.sponsorName ?? 'Sponsor'} stall visitors (${rows.length})\n` + rows.join('\n'),
    });
  };

  if (code.isError) {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <Header title="Sponsor stall" leftIcon="arrow-back" onLeftPress={() => router.back()} />
        <LoadFailed onRetry={() => code.refetch()} />
      </SafeAreaView>
    );
  }

  const shared = (leads.data ?? []).filter(l => l.sharedContact).length;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title={code.data?.sponsorName ?? 'Sponsor stall'} subtitle="Stall QR and visitors" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <FlatList
        data={leads.data ?? []}
        keyExtractor={(l: SponsorLead) => String(l.id)}
        contentContainerStyle={s.content}
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            <View style={s.qrCard}>
              {code.data ? <QRCode value={code.data.qrValue} size={200} /> : <ActivityIndicator color={COLORS.primary} />}
              <Text style={s.hint}>Print or show this at the stall. Visitors scan it from Events → Sponsors → Visit a stall.</Text>
            </View>
            <View style={s.row}>
              <Text style={s.title}>{leads.data?.length ?? 0} visitors · {shared} shared their number</Text>
              {!!leads.data?.length && (
                <TouchableOpacity onPress={shareList} accessibilityLabel="Share visitor list">
                  <Ionicons name="share-outline" size={22} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={leads.isLoading ? <ActivityIndicator color={COLORS.primary} /> : <Text style={s.hint}>No visitors yet.</Text>}
        renderItem={({ item }) => (
          <View style={s.lead}>
            <Text style={s.leadName}>{item.name}</Text>
            <Text style={s.hint}>{item.phone ?? 'Number not shared'}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 8 },
  qrCard: { alignItems: 'center', gap: 12, padding: 20, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: COLORS.text, fontSize: 15, fontWeight: '600', flex: 1 },
  hint: { color: COLORS.textSecondary, fontSize: 13, textAlign: 'center' },
  lead: { padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, gap: 2 },
  leadName: { color: COLORS.text, fontSize: 15, fontWeight: '500' },
});
