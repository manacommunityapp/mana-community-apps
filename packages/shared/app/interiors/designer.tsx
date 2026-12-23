import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { interiorsMarketplaceService as service } from '@/services/interiorsMarketplaceService';
import type { InteriorProject, InteriorSiteVisit, InteriorWorkOrder } from '@/types/interiors';

type DesignerTab = 'leads' | 'visits' | 'work_orders';

const NEXT_STATUS_MAP: Record<string, { next: string; label: string }> = {
  CREATED: { next: 'SCHEDULED', label: 'Mark Scheduled' },
  SCHEDULED: { next: 'EN_ROUTE', label: 'Start Travel' },
  EN_ROUTE: { next: 'ARRIVED', label: 'Mark Arrived' },
  ARRIVED: { next: 'IN_PROGRESS', label: 'Start Work' },
  IN_PROGRESS: { next: 'COMPLETED', label: 'Mark Completed' },
};

const CATEGORIES = ['MODULAR', 'CIVIL', 'ELECTRICAL', 'PAINTING', 'FURNITURE', 'OTHER'] as const;

export default function InteriorDesignerWorkspace() {
  const router = useRouter();
  const [tab, setTab] = useState<DesignerTab>('leads');
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [leads, setLeads] = useState<InteriorProject[]>([]);
  const [visits, setVisits] = useState<InteriorSiteVisit[]>([]);
  const [workOrders, setWorkOrders] = useState<InteriorWorkOrder[]>([]);

  // Quote modal
  const [quoteTarget, setQuoteTarget] = useState<InteriorProject | null>(null);
  const [durationDays, setDurationDays] = useState('45');
  const [lineCat, setLineCat] = useState<string>('MODULAR');
  const [lineDesc, setLineDesc] = useState('');
  const [lineQty, setLineQty] = useState('1');
  const [lineUnit, setLineUnit] = useState('LUMPSUM');
  const [linePrice, setLinePrice] = useState('');
  const [submittingQuote, setSubmittingQuote] = useState(false);

  // Visit measurements modal
  const [visitToComplete, setVisitToComplete] = useState<InteriorSiteVisit | null>(null);
  const [measurementsText, setMeasurementsText] = useState('');

  // Progress modal
  const [woToUpdate, setWoToUpdate] = useState<InteriorWorkOrder | null>(null);
  const [woNotes, setWoNotes] = useState('');
  const [woMaterials, setWoMaterials] = useState('');
  const [woChecklistTitle, setWoChecklistTitle] = useState('');

  const load = useCallback(async () => {
    try {
      const [l, v, w] = await Promise.all([
        service.designerLeads().catch(() => [] as InteriorProject[]),
        service.providerSiteVisits().catch(() => [] as InteriorSiteVisit[]),
        service.providerWorkOrders().catch(() => [] as InteriorWorkOrder[]),
      ]);
      setLeads(l);
      setVisits(v);
      setWorkOrders(w);
    } finally {
      setBusy(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmitQuote = async () => {
    if (!quoteTarget) return;
    const price = Number(linePrice);
    const qty = Number(lineQty) || 1;
    const days = Number(durationDays) || 30;
    if (!lineDesc.trim() || isNaN(price) || price <= 0) {
      Alert.alert('Quote Required', 'Enter a BOQ description and valid unit price.');
      return;
    }
    setSubmittingQuote(true);
    try {
      await service.submitQuote(quoteTarget.id, {
        estimatedDurationDays: days,
        validityDays: 14,
        lineItems: [
          {
            category: lineCat,
            description: lineDesc.trim(),
            quantity: qty,
            unit: lineUnit.trim() || 'LUMPSUM',
            unitPrice: price,
          },
        ],
      });
      setQuoteTarget(null);
      setLineDesc('');
      setLinePrice('');
      Alert.alert('Quote Submitted', 'Your quotation has been sent to the resident.');
      await load();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Failed to submit quotation.');
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleUpdateVisitStatus = async (visit: InteriorSiteVisit, status: string, measurements?: string) => {
    try {
      await service.updateSiteVisit(visit.projectId, visit.id, {
        status,
        measurementsSummary: measurements,
      });
      setVisitToComplete(null);
      setMeasurementsText('');
      await load();
    } catch (e: any) {
      Alert.alert('Site Visit', e?.response?.data?.message || 'Could not update site visit.');
    }
  };

  const handleSaveProgress = async () => {
    if (!woToUpdate) return;
    let existingChecklist: Array<{ title: string; done: boolean }> = [];
    try {
      const parsed = woToUpdate.checklistItems ? JSON.parse(woToUpdate.checklistItems) : [];
      if (Array.isArray(parsed)) existingChecklist = parsed;
    } catch {
      existingChecklist = [];
    }
    if (woChecklistTitle.trim()) {
      existingChecklist.push({ title: woChecklistTitle.trim(), done: true });
    }
    try {
      await service.updateWorkOrderProgress(woToUpdate.id, {
        notes: woNotes.trim() || undefined,
        materialsUsed: woMaterials.trim() || undefined,
        checklistItems: JSON.stringify(existingChecklist),
      });
      setWoToUpdate(null);
      setWoChecklistTitle('');
      Alert.alert('Progress Saved', 'Resident timeline updated.');
      await load();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Could not update work order progress.');
    }
  };

  if (busy) {
    return (
      <View style={s.centerBox}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={s.loadingText}>Loading Designer Workspace...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <View style={s.header}>
        <View style={s.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Designer Workspace</Text>
            <Text style={s.headerSub}>Manage invited leads, site measurements & active execution</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Professional credentials"
            onPress={() => router.push('/interiors/credentials' as never)}
            style={s.backBtn}
          >
            <Ionicons name="ribbon-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={s.tabBar}>
        <TouchableOpacity style={[s.tabItem, tab === 'leads' && s.tabActive]} onPress={() => setTab('leads')}>
          <Text style={[s.tabText, tab === 'leads' && s.tabTextActive]}>Leads ({leads.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.tabItem, tab === 'visits' && s.tabActive]} onPress={() => setTab('visits')}>
          <Text style={[s.tabText, tab === 'visits' && s.tabTextActive]}>Visits ({visits.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.tabItem, tab === 'work_orders' && s.tabActive]} onPress={() => setTab('work_orders')}>
          <Text style={[s.tabText, tab === 'work_orders' && s.tabTextActive]}>Jobs ({workOrders.length})</Text>
        </TouchableOpacity>
      </View>

      {tab === 'leads' && (
        <View style={s.section}>
          {leads.length === 0 ? (
            <Text style={s.empty}>No designer leads right now. Ensure your Interiors verification is approved.</Text>
          ) : (
            leads.map((l) => (
              <View key={l.id} style={s.card}>
                <View style={s.rowBetween}>
                  <Text style={s.cardTitle}>{l.title}</Text>
                  <Text style={s.badge}>{l.status}</Text>
                </View>
                <Text style={s.meta}>{l.locality} • {l.homeSize} • {l.propertyType}</Text>
                <Text style={s.scope}>{l.projectScope}</Text>
                <TouchableOpacity style={s.primaryBtn} onPress={() => setQuoteTarget(l)}>
                  <Text style={s.primaryBtnText}>Submit / Revise BOQ Quote</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      )}

      {tab === 'visits' && (
        <View style={s.section}>
          {visits.length === 0 ? (
            <Text style={s.empty}>No scheduled site visits yet.</Text>
          ) : (
            visits.map((v) => (
              <View key={v.id} style={s.card}>
                <View style={s.rowBetween}>
                  <Text style={s.cardTitle}>Project #{v.projectId}</Text>
                  <Text style={s.badge}>{v.status}</Text>
                </View>
                <Text style={s.meta}>{v.scheduledDate}{v.timeSlot ? ` • ${v.timeSlot}` : ''}</Text>
                {v.visitNotes && <Text style={s.scope}>{v.visitNotes}</Text>}
                {v.measurementsSummary && <Text style={s.measure}>Measurements: {v.measurementsSummary}</Text>}
                {v.status === 'REQUESTED' && (
                  <View style={s.btnRow}>
                    <TouchableOpacity style={s.primaryBtn} onPress={() => handleUpdateVisitStatus(v, 'CONFIRMED')}>
                      <Text style={s.primaryBtnText}>Confirm</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.outlineBtn} onPress={() => handleUpdateVisitStatus(v, 'CANCELLED')}>
                      <Text style={s.outlineBtnText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                )}
                {v.status === 'CONFIRMED' && (
                  <TouchableOpacity
                    style={s.primaryBtn}
                    onPress={() => {
                      setVisitToComplete(v);
                      setMeasurementsText(v.measurementsSummary || '');
                    }}
                  >
                    <Text style={s.primaryBtnText}>Complete & Record Measurements</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </View>
      )}

      {tab === 'work_orders' && (
        <View style={s.section}>
          {workOrders.length === 0 ? (
            <Text style={s.empty}>No awarded work orders yet.</Text>
          ) : (
            workOrders.map((wo) => {
              const nextAction = NEXT_STATUS_MAP[wo.status];
              return (
                <View key={wo.id} style={s.card}>
                  <View style={s.rowBetween}>
                    <Text style={s.cardTitle}>Work Order #{wo.id}</Text>
                    <Text style={s.badge}>{wo.status}</Text>
                  </View>
                  {wo.completionNotes && <Text style={s.scope}>{wo.completionNotes}</Text>}
                  <View style={s.btnRow}>
                    {nextAction && (
                      <TouchableOpacity
                        style={s.primaryBtn}
                        onPress={async () => {
                          try {
                            await service.updateWorkOrderStatus(wo.id, nextAction.next);
                            await load();
                          } catch (e: any) {
                            Alert.alert('Work Order', e?.response?.data?.message || 'Status transition failed.');
                          }
                        }}
                      >
                        <Text style={s.primaryBtnText}>{nextAction.label}</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={s.outlineBtn}
                      onPress={() => {
                        setWoToUpdate(wo);
                        setWoNotes(wo.completionNotes || '');
                        setWoMaterials(wo.materialsUsed || '');
                      }}
                    >
                      <Text style={s.outlineBtnText}>Update Progress</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* Quote Submission Modal */}
      <Modal visible={!!quoteTarget} transparent animationType="slide" onRequestClose={() => setQuoteTarget(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.rowBetween}>
              <Text style={s.cardTitle}>Quote for {quoteTarget?.title}</Text>
              <TouchableOpacity onPress={() => setQuoteTarget(null)}>
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {CATEGORIES.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[s.chip, lineCat === c && s.chipActive]}
                    onPress={() => setLineCat(c)}
                  >
                    <Text style={[s.chipText, lineCat === c && { color: '#FFFFFF' }]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <TextInput style={s.input} placeholder="Work item description" value={lineDesc} onChangeText={setLineDesc} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[s.input, { flex: 1 }]} placeholder="Qty" keyboardType="numeric" value={lineQty} onChangeText={setLineQty} />
              <TextInput style={[s.input, { flex: 1 }]} placeholder="Unit" value={lineUnit} onChangeText={setLineUnit} />
              <TextInput style={[s.input, { flex: 1.4 }]} placeholder="Unit Price (₹)" keyboardType="numeric" value={linePrice} onChangeText={setLinePrice} />
            </View>
            <TextInput style={s.input} placeholder="Estimated Duration (Days)" keyboardType="numeric" value={durationDays} onChangeText={setDurationDays} />
            <TouchableOpacity style={s.primaryBtn} onPress={handleSubmitQuote} disabled={submittingQuote}>
              <Text style={s.primaryBtnText}>{submittingQuote ? 'Submitting...' : 'Submit Quote'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Visit Measurements Modal */}
      <Modal visible={!!visitToComplete} transparent animationType="slide" onRequestClose={() => setVisitToComplete(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.cardTitle}>Record Site Measurements</Text>
            <TextInput
              style={[s.input, { height: 90, textAlignVertical: 'top' }]}
              multiline
              placeholder="e.g. Living 18x14ft, Kitchen 11x8ft, ceiling height 9.8ft"
              value={measurementsText}
              onChangeText={setMeasurementsText}
            />
            <View style={s.btnRow}>
              <TouchableOpacity style={s.primaryBtn} onPress={() => visitToComplete && handleUpdateVisitStatus(visitToComplete, 'COMPLETED', measurementsText)}>
                <Text style={s.primaryBtnText}>Save &amp; Complete</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.outlineBtn} onPress={() => setVisitToComplete(null)}>
                <Text style={s.outlineBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Work Order Progress Modal */}
      <Modal visible={!!woToUpdate} transparent animationType="slide" onRequestClose={() => setWoToUpdate(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.cardTitle}>Update Execution Progress</Text>
            <TextInput style={s.input} placeholder="Completed milestone / task title (optional)" value={woChecklistTitle} onChangeText={setWoChecklistTitle} />
            <TextInput style={s.input} placeholder="Materials used" value={woMaterials} onChangeText={setWoMaterials} />
            <TextInput style={[s.input, { height: 70, textAlignVertical: 'top' }]} multiline placeholder="Execution notes" value={woNotes} onChangeText={setWoNotes} />
            <View style={s.btnRow}>
              <TouchableOpacity style={s.primaryBtn} onPress={handleSaveProgress}>
                <Text style={s.primaryBtnText}>Save Progress</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.outlineBtn} onPress={() => setWoToUpdate(null)}>
                <Text style={s.outlineBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: SPACING.xl * 2 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  loadingText: { fontSize: 13, color: COLORS.textMuted, marginTop: 8 },
  header: { backgroundColor: '#1E1B4B', padding: SPACING.lg, paddingTop: SPACING.xl, borderBottomLeftRadius: RADIUS.xl, borderBottomRightRadius: RADIUS.xl },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 32, height: 32, borderRadius: RADIUS.md, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  tabBar: { flexDirection: 'row', backgroundColor: COLORS.surface, marginHorizontal: SPACING.md, marginTop: -SPACING.md, borderRadius: RADIUS.lg, padding: 4, ...SHADOWS.md },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: RADIUS.md },
  tabActive: { backgroundColor: '#EEF2FF' },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  tabTextActive: { color: '#4F46E5', fontWeight: '700' },
  section: { padding: SPACING.md, gap: 12 },
  empty: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', padding: SPACING.xl },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, gap: 6, ...SHADOWS.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  badge: { fontSize: 10, fontWeight: '700', color: '#4F46E5', backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.full },
  meta: { fontSize: 11, color: COLORS.textMuted },
  scope: { fontSize: 12, color: '#334155', lineHeight: 17 },
  measure: { fontSize: 12, color: '#047857', fontWeight: '600' },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  primaryBtn: { flex: 1, backgroundColor: '#4F46E5', paddingVertical: 10, borderRadius: RADIUS.md, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  outlineBtn: { flex: 1, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingVertical: 10, borderRadius: RADIUS.md, alignItems: 'center' },
  outlineBtnText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, padding: SPACING.lg, gap: 10 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: RADIUS.md, padding: 10, fontSize: 13, color: COLORS.text },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.md, backgroundColor: '#F1F5F9' },
  chipActive: { backgroundColor: '#4F46E5' },
  chipText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
});
