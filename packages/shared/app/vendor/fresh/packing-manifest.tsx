import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SHADOWS } from '@/constants/config';
import { freshVendorService } from '@/services/freshVendorService';
import { LoadFailed } from '@/components/common/LoadFailed';
import { shipmentService } from '@/services/shipmentService';

interface ManifestStop {
  id: string;
  tower: string;
  flat: string;
  resident: string;
  items: string[];
  packed: boolean;
}

export default function FreshPackingManifestScreen() {
  const router = useRouter();
  const [stops, setStops] = useState<ManifestStop[]>([]);
  const [communityTitle, setCommunityTitle] = useState('');
  const [routeCode, setRouteCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadManifest();
  }, []);

  const loadManifest = async () => {
    setLoading(true);
    setFailed(false);
    try {
      // The deliveries of this vendor still to go out; the server returns only vendors this login works for.
      const deliveries = await freshVendorService.getMyDeliveries();
      const toPack = deliveries.filter(d => d.status !== 'DISPATCHED' && d.status !== 'DELIVERED');
      setStops(toPack.map(d => ({
        id: String(d.groupId),
        tower: d.address || 'Address not given',
        flat: d.slot || d.orderNumber,
        resident: d.customerName || 'Customer',
        items: d.items ? d.items.split(', ') : [],
        packed: d.status === 'PACKED',
      })));
      const vendors = [...new Set(toPack.map(d => d.vendorName).filter(Boolean))];
      setCommunityTitle(vendors.length === 1 ? `${vendors[0]} packing list` : 'Packing list');
      setRouteCode(`${toPack.length} deliveries to pack`);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const togglePacked = (id: string) => {
    setStops(prev => prev.map(s => s.id === id ? { ...s, packed: !s.packed } : s));
  };

  const packedCount = stops.filter(s => s.packed).length;
  const progressPct = stops.length > 0 ? (packedCount / stops.length) * 100 : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.title}>Packing Manifest</Text>
        <TouchableOpacity
          style={styles.doneBtn}
          onPress={async () => {
            const packedIds = stops.filter((s) => s.packed).map((s) => s.id);
            if (packedIds.length === 0) {
              Alert.alert('Nothing packed', 'Check off at least one stop before proceeding to dispatch scan.');
              return;
            }
            await Promise.allSettled(
              packedIds.map((id) => shipmentService.savePackChecklist(`MN-SHP-${id}`, [id], true)),
            );
            router.push('/vendor/dispatch/dual-scan' as never);
          }}
        >
          <Text style={styles.doneBtnText}>Seal Crate</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.summaryCard}>
          <Text style={styles.communityTitle}>{communityTitle || 'Morning Delivery Manifest'}</Text>
          <Text style={styles.routeCode}>{routeCode || 'Live Dispatch Schedule'}</Text>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
          <Text style={styles.progressText}>{packedCount} of {stops.length} bags packed</Text>
        </View>

        <Text style={styles.sectionTitle}>Doorstep Drops (Sorted by Tower)</Text>

        {loading && stops.length === 0 ? (
          <ActivityIndicator size="large" color="#0284C7" style={{ marginTop: 32 }} />
        ) : failed && stops.length === 0 ? (
          <LoadFailed onRetry={loadManifest} message="Could not load packing manifest." />
        ) : stops.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 36 }}>
            <Ionicons name="cube-outline" size={40} color="#94A3B8" />
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#334155', marginTop: 10 }}>
              No stops in today's manifest
            </Text>
          </View>
        ) : stops.map(stop => (
          <TouchableOpacity
            key={stop.id}
            style={[styles.stopCard, stop.packed ? styles.stopCardDone : styles.stopCardPending]}
            onPress={() => togglePacked(stop.id)}
          >
            <View style={styles.stopHeader}>
              <View style={styles.flatBadge}>
                <Text style={styles.flatText}>{stop.tower} - {stop.flat}</Text>
              </View>
              <Ionicons
                name={stop.packed ? 'checkbox' : 'square-outline'}
                size={22}
                color={stop.packed ? '#059669' : '#94A3B8'}
              />
            </View>

            <Text style={styles.residentName}>{stop.resident}</Text>
            <View style={styles.itemsList}>
              {stop.items.map((it, idx) => (
                <Text key={idx} style={styles.itemText}>• {it}</Text>
              ))}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0'
  },
  backBtn: { padding: 8, borderRadius: 8, backgroundColor: '#F1F5F9' },
  title: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  doneBtn: { backgroundColor: '#0284C7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  doneBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  container: { flex: 1 },
  content: { padding: 16 },
  summaryCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 16, ...SHADOWS.sm
  },
  communityTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  routeCode: { fontSize: 12, color: '#0284C7', marginTop: 2, fontWeight: '600' },
  progressBar: { height: 6, backgroundColor: '#E2E8F0', borderRadius: 3, marginTop: 12, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#059669' },
  progressText: { fontSize: 11, color: '#64748B', marginTop: 6 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#475569', textTransform: 'uppercase', marginBottom: 12 },
  stopCard: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, borderWidth: 1, marginBottom: 10
  },
  stopCardDone: { borderColor: '#A7F3D0', backgroundColor: '#F0FDF4' },
  stopCardPending: { borderColor: '#E2E8F0' },
  stopHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  flatBadge: { backgroundColor: '#E0F2FE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  flatText: { fontSize: 12, fontWeight: '700', color: '#0369A1' },
  residentName: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 8 },
  itemsList: { marginTop: 4 },
  itemText: { fontSize: 12, color: '#475569', marginTop: 1 }
});