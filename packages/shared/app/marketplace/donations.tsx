import React from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { COLORS, SHADOWS } from '@/constants/config';
import { marketplaceService } from '@/services/marketplaceService';
import { LoadFailed } from '@/components/common/LoadFailed';
import type { MarketplaceListingDto } from '@/types/api';

export default function DonationsScreen() {
  const router = useRouter();

  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['marketplace-donations'],
    queryFn: () => marketplaceService.getListings({ freeOnly: true }),
    staleTime: 60_000,
  });

  const items: MarketplaceListingDto[] = data?.content ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.title}>Free Giveaways & Donations</Text>
        <TouchableOpacity
          style={styles.postBtn}
          onPress={() => router.push({ pathname: '/marketplace/create', params: { type: 'DONATION' } } as any)}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>Community Free Cycle</Text>
        <Text style={styles.bannerSub}>Give unused household items a second life within your society.</Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={COLORS.primary} />
        }
        renderItem={({ item }) => {
          const isClaimed = item.status === 'SOLD' || item.status === 'EXPIRED';

          return (
            <View style={[styles.card, isClaimed && { opacity: 0.6 }]}>
              <View style={styles.cardTop}>
                <View style={styles.freeBadge}>
                  <Text style={styles.freeBadgeText}>100% FREE</Text>
                </View>
                <View style={[styles.statusBadge, isClaimed ? styles.claimedBadge : styles.availBadge]}>
                  <Text style={[styles.statusBadgeText, isClaimed ? styles.claimedText : styles.availText]}>
                    {isClaimed ? 'CLAIMED' : 'AVAILABLE'}
                  </Text>
                </View>
              </View>

              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.itemCategory}>
                {item.category}{item.condition ? ` • ${item.condition}` : ''}
              </Text>
              {!!item.description && <Text style={styles.itemDesc}>{item.description}</Text>}

              <View style={styles.cardFooter}>
                <View>
                  <Text style={styles.donorText}>Donor: {item.sellerName || 'Neighbor'}</Text>
                  <Text style={styles.towerText}>
                    Pickup: {item.sellerFlat || 'Community Pickup'}
                  </Text>
                </View>

                {!isClaimed && (
                  <TouchableOpacity
                    style={styles.claimBtn}
                    onPress={() => router.push(`/marketplace/${item.id}` as any)}
                  >
                    <Ionicons name="gift-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.claimBtnText}>View & Claim</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          ) : isError ? (
            <LoadFailed onRetry={() => void refetch()} message="Could not load community giveaways." />
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No giveaways available right now</Text>
              <Text style={styles.emptySub}>Post a donation item to help a neighbor</Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  postBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#059669', justifyContent: 'center', alignItems: 'center' },
  banner: { marginHorizontal: 16, backgroundColor: '#ECFDF5', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#A7F3D0', marginBottom: 12 },
  bannerTitle: { fontSize: 14, fontWeight: '800', color: '#065F46' },
  bannerSub: { fontSize: 12, color: '#047857', marginTop: 2 },
  listContent: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0', ...SHADOWS.sm },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  freeBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  freeBadgeText: { color: '#059669', fontSize: 11, fontWeight: '800' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusBadgeText: { fontSize: 10, fontWeight: '700' },
  availBadge: { backgroundColor: '#EEF2FF' },
  availText: { color: '#4F46E5', fontSize: 10, fontWeight: '700' },
  claimedBadge: { backgroundColor: '#F1F5F9' },
  claimedText: { color: '#64748B', fontSize: 10, fontWeight: '700' },
  itemTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  itemCategory: { fontSize: 12, color: '#64748B', marginTop: 2, marginBottom: 6 },
  itemDesc: { fontSize: 12, color: '#334155', lineHeight: 17, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  donorText: { fontSize: 11, color: '#0F172A', fontWeight: '600' },
  towerText: { fontSize: 11, color: '#64748B', marginTop: 2 },
  claimBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#059669', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  claimBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', marginLeft: 4 },
  emptyBox: { padding: 40, alignItems: 'center' },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  emptySub: { fontSize: 12, color: '#64748B', marginTop: 4 },
});
