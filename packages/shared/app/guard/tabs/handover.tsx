import { useState, useCallback, useEffect } from 'react';
import { LoadFailed } from '@/components/common/LoadFailed';
import { t } from '@/utils/i18n';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, ActivityIndicator, Switch, KeyboardAvoidingView,
  Platform, Modal, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { COLORS, SHADOWS, RADIUS, SPACING } from '@/constants/config';
import { GUARD_COLORS } from '@/constants/guardTheme';
import { useAuth } from '@/hooks/useAuth';
import {
  openHandoverItems,
  shiftHandoverService,
  type ShiftHandover,
  type ShiftType,
  type HandoverItem,
  type CreateHandoverRequest,
} from '@/services/shiftHandoverService';

type IoniconsName = keyof typeof Ionicons.glyphMap;
type ItemCategory = HandoverItem['category'];
type ItemPriority = HandoverItem['priority'];
type NewItem = Omit<HandoverItem, 'id'>;

// ─────────────── Metadata ───────────────

const SHIFT_META: Record<ShiftType, {
  label: string; icon: IoniconsName; color: string; bg: string; time: string;
}> = {
  MORNING:   { label: 'guardHandover.morning',   icon: 'sunny-outline',         color: '#D97706', bg: '#FEF3C7', time: '06:00 – 14:00' },
  AFTERNOON: { label: 'guardHandover.afternoon', icon: 'partly-sunny-outline',  color: '#2563EB', bg: '#DBEAFE', time: '14:00 – 22:00' },
  NIGHT:     { label: 'guardHandover.night',     icon: 'moon-outline',          color: '#7C3AED', bg: '#EDE9FE', time: '22:00 – 06:00' },
};

const CATEGORY_META: Record<ItemCategory, { icon: IoniconsName; label: string }> = {
  VISITOR:     { icon: 'person-outline',              label: 'guardHandover.catVisitor'     },
  VEHICLE:     { icon: 'car-outline',                 label: 'guardHandover.catVehicle'     },
  INCIDENT:    { icon: 'warning-outline',             label: 'guardHandover.catIncident'    },
  MAINTENANCE: { icon: 'construct-outline',           label: 'guardHandover.catMaintenance' },
  OTHER:       { icon: 'ellipsis-horizontal-outline', label: 'guardHandover.catOther'       },
  OPEN_VISITOR:       { icon: 'person-outline',        label: 'guardHandover.catVisitor'     },
  UNCOLLECTED_PARCEL: { icon: 'cube-outline',          label: 'guardHandover.catParcel'      },
  OFFLINE_HARDWARE:   { icon: 'construct-outline',     label: 'guardHandover.catMaintenance' },
};

/** What a guard can pick when writing a log; the portal's own names are display-only. */
const PICKABLE_CATEGORIES: ItemCategory[] = ['VISITOR', 'VEHICLE', 'INCIDENT', 'MAINTENANCE', 'OTHER'];

const PRIORITY_META: Record<ItemPriority, { color: string; bg: string; label: string; border: string }> = {
  HIGH:   { color: '#DC2626', bg: '#FEE2E2', label: 'guardHandover.high',   border: '#FCA5A5' },
  MEDIUM: { color: '#D97706', bg: '#FEF3C7', label: 'guardHandover.medium', border: '#FCD34D' },
  LOW:    { color: '#059669', bg: '#D1FAE5', label: 'guardHandover.low',    border: '#6EE7B7' },
};

const BLANK_ITEM: NewItem = { category: 'OTHER', description: '', resolvedBefore: false, priority: 'MEDIUM' };

// ─────────────── Helpers ───────────────

const TODAY = new Date().toISOString().split('T')[0];

function fmtDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    weekday: 'short', day: '2-digit', month: 'short',
  });
}

function fmtTime(isoStr: string): string {
  return new Date(isoStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

// ─────────────── Handover Card ───────────────

interface HandoverCardProps {
  item: ShiftHandover;
  expanded: boolean;
  onToggle: () => void;
  ackLoading: boolean;
  ackError: string;
  confirmed: ReadonlySet<number>;
  onToggleItem: (itemId: number) => void;
  onAcknowledge: () => void;
  showAck?: boolean;
}

function HandoverCard({
  item, expanded, onToggle, ackLoading, ackError, confirmed, onToggleItem, onAcknowledge, showAck = true,
}: HandoverCardProps) {
  const sm = SHIFT_META[item.shiftType];
  const pending = item.status === 'PENDING';
  const canAck = pending && showAck;
  const openItems = openHandoverItems(item);
  const leftToConfirm = openItems.filter(it => !confirmed.has(it.id)).length;
  const isToday = item.date === TODAY;

  return (
    <View style={[c.card, pending && c.cardPending]}>
      {/* Pending banner */}
      {pending && showAck && (
        <View style={c.pendingBanner}>
          <Ionicons name="time-outline" size={13} color="#92400E" />
          <Text style={c.pendingBannerText}>{t('guardHandover.incomingBanner')}</Text>
        </View>
      )}

      {/* Tap-to-expand header */}
      <TouchableOpacity style={c.cardHeader} onPress={onToggle} activeOpacity={0.8}>
        <View style={[c.shiftPill, { backgroundColor: sm.bg }]}>
          <Ionicons name={sm.icon} size={14} color={sm.color} />
          <Text style={[c.shiftPillText, { color: sm.color }]}>{t(sm.label)}</Text>
        </View>
        <View style={c.cardMeta}>
          {!!item.outgoingGuardName && <Text style={c.guardName}>{item.outgoingGuardName}</Text>}
          <Text style={c.handoverSub}>
            {!isToday ? fmtDate(item.date) + ' · ' : ''}
            {item.handoverTime ? item.handoverTime + ' · ' : ''}{item.items.length} item{item.items.length !== 1 ? 's' : ''}
          </Text>
        </View>
        <View style={[c.statusChip, { backgroundColor: pending ? '#FEF3C7' : '#D1FAE5' }]}>
          <Text style={[c.statusChipText, { color: pending ? '#92400E' : '#065F46' }]}>
            {pending ? 'Pending' : 'Done'}
          </Text>
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={16} color={COLORS.textMuted}
          style={{ marginLeft: 4 }}
        />
      </TouchableOpacity>

      {/* Expanded detail */}
      {expanded && (
        <View style={c.itemsBody}>
          {canAck && openItems.length > 0 && (
            <Text style={c.confirmHint}>{t('guardHandover.confirmOpenItems')}</Text>
          )}

          {item.items.map((it, idx) => {
            const cat = CATEGORY_META[it.category] ?? CATEGORY_META.OTHER;
            const pri = PRIORITY_META[it.priority] ?? PRIORITY_META.MEDIUM;
            const mustConfirm = canAck && !it.resolvedBefore;
            const ticked = confirmed.has(it.id);
            return (
              <TouchableOpacity
                key={it.id ?? idx}
                style={c.itemRow}
                onPress={() => onToggleItem(it.id)}
                disabled={!mustConfirm || ackLoading}
                activeOpacity={0.7}
                accessibilityRole={mustConfirm ? 'checkbox' : undefined}
                accessibilityState={mustConfirm ? { checked: ticked, disabled: ackLoading } : undefined}
                accessibilityLabel={mustConfirm ? it.description : undefined}
              >
                <View style={c.itemIconBox}>
                  <Ionicons name={cat.icon} size={14} color={GUARD_COLORS.accent} />
                </View>
                <View style={c.itemContent}>
                  <Text style={c.itemDesc}>{it.description}</Text>
                  <View style={c.itemChips}>
                    <View style={[c.priChip, { backgroundColor: pri.bg, borderColor: pri.border }]}>
                      <Text style={[c.priChipText, { color: pri.color }]}>{t(pri.label)}</Text>
                    </View>
                    <Text style={c.catLabel}>{t(cat.label)}</Text>
                    {it.resolvedBefore && (
                      <View style={c.resolvedChip}>
                        <Ionicons name="checkmark-circle" size={9} color="#059669" />
                        <Text style={c.resolvedText}>{t('guardHandover.resolved')}</Text>
                      </View>
                    )}
                  </View>
                </View>
                {mustConfirm && (
                  <Ionicons
                    name={ticked ? 'checkbox' : 'square-outline'}
                    size={26}
                    color={ticked ? '#059669' : COLORS.textMuted}
                  />
                )}
              </TouchableOpacity>
            );
          })}

          {!!item.notes && (
            <View style={c.notesBox}>
              <Text style={c.notesLabel}>{t('guardHandover.notesFromOutgoing')}</Text>
              <Text style={c.notesText}>{item.notes}</Text>
            </View>
          )}

          {!!item.incomingGuardName && (
            <View style={c.incomingRow}>
              <Ionicons name="person-circle-outline" size={14} color={COLORS.textMuted} />
              <Text style={c.incomingText}>Incoming: {item.incomingGuardName}</Text>
              {item.acknowledgedAt && (
                <Text style={c.ackTimeText}>· Ack {fmtTime(item.acknowledgedAt)}</Text>
              )}
            </View>
          )}

          {ackError ? (
            <View style={c.ackErrorRow}>
              <Ionicons name="alert-circle-outline" size={13} color={COLORS.error} />
              <Text style={c.ackErrorText}>{ackError}</Text>
            </View>
          ) : null}

          {canAck && leftToConfirm > 0 && (
            <Text style={c.confirmLeft}>{t('guardHandover.leftToConfirm', { left: leftToConfirm })}</Text>
          )}

          {canAck && (
            <TouchableOpacity
              style={[c.ackBtn, (ackLoading || leftToConfirm > 0) && { opacity: 0.5 }]}
              onPress={onAcknowledge}
              disabled={ackLoading || leftToConfirm > 0}
              accessibilityRole="button"
              accessibilityState={{ disabled: ackLoading || leftToConfirm > 0 }}
            >
              {ackLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={16} color="#fff" />
                  <Text style={c.ackBtnText}>{t('guardHandover.acknowledge')}</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

// ─────────────── Main Screen ───────────────

export default function GuardHandoverScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<'today' | 'history'>('today');
  const [todayList, setTodayList] = useState<ShiftHandover[]>([]);
  const [historyList, setHistoryList] = useState<ShiftHandover[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [ackingId, setAckingId] = useState<number | null>(null);
  const [ackErrors, setAckErrors] = useState<Map<number, string>>(new Map());
  // Item ids are unique across handovers, so one set covers every card. A reload
  // keeps the ticks; an item added since then arrives unticked.
  const [confirmed, setConfirmed] = useState<ReadonlySet<number>>(new Set());

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [newShift, setNewShift] = useState<ShiftType>('AFTERNOON');
  const [newItems, setNewItems] = useState<NewItem[]>([{ ...BLANK_ITEM }]);
  const [newNotes, setNewNotes] = useState('');
  const [createError, setCreateError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [todayRes, historyRes] = await Promise.allSettled([
      shiftHandoverService.getTodayHandovers(),
      shiftHandoverService.getHandoverHistory(30),
    ]);
    if (todayRes.status === 'fulfilled') {
      const list = todayRes.value;
      setTodayList(list);
      // Auto-expand the latest PENDING card
      if (!silent) {
        const firstPending = list.find(h => h.status === 'PENDING');
        if (firstPending) setExpandedId(firstPending.id);
      }
    }
    if (historyRes.status === 'fulfilled') setHistoryList(historyRes.value);
    setLoadFailed(todayRes.status === 'rejected' || historyRes.status === 'rejected');
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(true);
  }, [loadData]);

  const toggleConfirmed = (itemId: number) =>
    setConfirmed(prev => {
      const next = new Set(prev);
      if (!next.delete(itemId)) next.add(itemId);
      return next;
    });

  const handleAcknowledge = async (handover: ShiftHandover) => {
    const id = handover.id;
    const ticked = openHandoverItems(handover).map(it => it.id).filter(itemId => confirmed.has(itemId));
    setAckingId(id);
    setAckErrors(prev => { const m = new Map(prev); m.delete(id); return m; });
    try {
      const updated = await shiftHandoverService.acknowledgeHandover(id, ticked);
      setTodayList(prev => prev.map(h => h.id === id ? updated : h));
      loadData(true);
    } catch (err: any) {
      setAckErrors(prev => {
        const m = new Map(prev);
        m.set(id, err?.message || 'Could not acknowledge handover.');
        return m;
      });
      // The list may have changed under us; show the current one.
      loadData(true);
    } finally {
      setAckingId(null);
    }
  };

  const updateItem = (idx: number, patch: Partial<NewItem>) =>
    setNewItems(prev => prev.map((it, i) => i === idx ? { ...it, ...patch } : it));

  const removeItem = (idx: number) =>
    setNewItems(prev => prev.filter((_, i) => i !== idx));

  const openCreate = () => {
    setNewShift('AFTERNOON');
    setNewItems([{ ...BLANK_ITEM }]);
    setNewNotes('');
    setCreateError('');
    setShowCreate(true);
  };

  const handleCreate = async () => {
    const validItems = newItems.filter(i => i.description.trim());
    if (validItems.length === 0) {
      setCreateError('Add at least one item with a description.');
      return;
    }
    setCreateError('');
    setSubmitting(true);
    try {
      const created = await shiftHandoverService.createHandover({
        shiftType: newShift,
        items: validItems,
        notes: newNotes.trim() || undefined,
      });
      setTodayList(prev => [created, ...prev]);
      setShowCreate(false);
      setTab('today');
      setExpandedId(created.id);
      loadData(true);
    } catch (err: any) {
      setCreateError(err?.message || 'Could not create handover log. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayList = tab === 'today' ? todayList : historyList;
  const pendingCount = todayList.filter(h => h.status === 'PENDING').length;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={20} color={COLORS.text} />
        </TouchableOpacity>
        <View style={s.headerCenter}>
          <Text style={s.headerTitle}>{t('guardHandover.title')}</Text>
          {pendingCount > 0 && (
            <View style={s.pendingDot}>
              <Text style={s.pendingDotText}>{pendingCount}</Text>
            </View>
          )}
        </View>
        <TouchableOpacity style={s.newBtn} onPress={openCreate}>
          <Ionicons name="add" size={16} color="#fff" />
          <Text style={s.newBtnText}>{t('guardHandover.new')}</Text>
        </TouchableOpacity>
      </View>

      {/* Tab bar */}
      <View style={s.tabBar}>
        {(['today', 'history'] as const).map(which => (
          <TouchableOpacity
            key={which}
            style={[s.tabItem, tab === which && s.tabItemActive]}
            onPress={() => setTab(which)}
          >
            <Text style={[s.tabLabel, tab === which && s.tabLabelActive]}>
              {which === 'today' ? t('guardHandover.todaysHandovers') : t('guardHandover.history')}
            </Text>
            {which === 'today' && pendingCount > 0 && (
              <View style={s.tabBadge}>
                <Text style={s.tabBadgeText}>{pendingCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* List */}
      {loading ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={GUARD_COLORS.accent} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={GUARD_COLORS.accent}
            />
          }
        >
          {loadFailed ? <LoadFailed onRetry={() => { void loadData(); }} /> : null}
          {displayList.length === 0 ? (
            loadFailed ? null :
            <View style={s.empty}>
              <Ionicons name="document-text-outline" size={52} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>{t('guardHandover.noHandovers')}</Text>
              <Text style={s.emptyDesc}>
                {tab === 'today' ? 'No handover logs for today yet.' : 'No history found.'}
              </Text>
              {tab === 'today' && (
                <TouchableOpacity style={s.emptyBtn} onPress={openCreate}>
                  <Ionicons name="add" size={16} color="#fff" />
                  <Text style={s.emptyBtnText}>{t('guardHandover.createLog')}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            displayList.map(h => (
              <HandoverCard
                key={h.id}
                item={h}
                expanded={expandedId === h.id}
                onToggle={() => setExpandedId(expandedId === h.id ? null : h.id)}
                ackLoading={ackingId === h.id}
                ackError={ackErrors.get(h.id) ?? ''}
                confirmed={confirmed}
                onToggleItem={toggleConfirmed}
                onAcknowledge={() => handleAcknowledge(h)}
                showAck={tab === 'today'}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* ── Create Handover Bottom Sheet ── */}
      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <KeyboardAvoidingView
          style={s.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity style={s.backdropTouch} onPress={() => setShowCreate(false)} />
          <View style={s.bottomSheet}>
            <View style={s.sheetHandle} />
            <View style={s.sheetHeaderRow}>
              <Text style={s.sheetTitle}>{t('guardHandover.newLogTitle')}</Text>
              <TouchableOpacity onPress={() => setShowCreate(false)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={s.sheetBody}
            >
              {/* Shift type */}
              <Text style={s.fieldLabel}>{t('guardHandover.shiftType')}</Text>
              <View style={s.shiftRow}>
                {(['MORNING', 'AFTERNOON', 'NIGHT'] as ShiftType[]).map(st => {
                  const sm = SHIFT_META[st];
                  const sel = newShift === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[s.shiftChip, sel && { backgroundColor: sm.bg, borderColor: sm.color }]}
                      onPress={() => setNewShift(st)}
                    >
                      <Ionicons name={sm.icon} size={14} color={sel ? sm.color : COLORS.textMuted} />
                      <View>
                        <Text style={[s.shiftChipLabel, sel && { color: sm.color }]}>{t(sm.label)}</Text>
                        <Text style={s.shiftChipTime}>{sm.time}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Items */}
              <Text style={[s.fieldLabel, { marginTop: 16 }]}>
                Handover Items
                <Text style={s.fieldSub}> ({newItems.length})</Text>
              </Text>
              {newItems.map((item, idx) => (
                <View key={idx} style={s.newItemCard}>
                  {newItems.length > 1 && (
                    <TouchableOpacity style={s.removeItemBtn} onPress={() => removeItem(idx)}>
                      <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                    </TouchableOpacity>
                  )}

                  <Text style={s.miniLabel}>{t('guardHandover.category')}</Text>
                  <View style={s.chipRow}>
                    {PICKABLE_CATEGORIES.map(cat => {
                      const sel = item.category === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          style={[s.miniChip, sel && s.miniChipActive]}
                          onPress={() => updateItem(idx, { category: cat })}
                        >
                          <Ionicons
                            name={CATEGORY_META[cat].icon}
                            size={10}
                            color={sel ? GUARD_COLORS.accent : COLORS.textMuted}
                          />
                          <Text style={[s.miniChipText, sel && s.miniChipTextActive]}>
                            {t(CATEGORY_META[cat].label)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TextInput
                    style={s.itemInput}
                    placeholder={t('guardHandover.describePlaceholder')}
                    placeholderTextColor={COLORS.textMuted}
                    value={item.description}
                    onChangeText={v => updateItem(idx, { description: v })}
                    multiline
                  />

                  <View style={s.itemFooterRow}>
                    <View style={s.priRow}>
                      {(['LOW', 'MEDIUM', 'HIGH'] as ItemPriority[]).map(p => {
                        const pm = PRIORITY_META[p];
                        const sel = item.priority === p;
                        return (
                          <TouchableOpacity
                            key={p}
                            style={[s.priBtn, sel && { backgroundColor: pm.bg, borderColor: pm.color }]}
                            onPress={() => updateItem(idx, { priority: p })}
                          >
                            <Text style={[s.priBtnText, sel && { color: pm.color, fontWeight: '700' }]}>
                              {t(pm.label)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <View style={s.resolvedRow}>
                      <Text style={s.resolvedLabel}>{t('guardHandover.resolved')}</Text>
                      <Switch
                        value={item.resolvedBefore}
                        onValueChange={v => updateItem(idx, { resolvedBefore: v })}
                        trackColor={{ false: COLORS.border, true: '#A7F3D0' }}
                        thumbColor={item.resolvedBefore ? '#059669' : '#94A3B8'}
                      />
                    </View>
                  </View>
                </View>
              ))}

              <TouchableOpacity
                style={s.addItemBtn}
                onPress={() => setNewItems(prev => [...prev, { ...BLANK_ITEM }])}
              >
                <Ionicons name="add-circle-outline" size={16} color={GUARD_COLORS.accent} />
                <Text style={s.addItemBtnText}>{t('guardHandover.addAnother')}</Text>
              </TouchableOpacity>

              {/* Notes */}
              <Text style={[s.fieldLabel, { marginTop: 14 }]}>{t('guardHandover.notesOptional')}</Text>
              <TextInput
                style={[s.textInput, { height: 72, textAlignVertical: 'top' }]}
                placeholder={t('guardHandover.notesPlaceholder')}
                placeholderTextColor={COLORS.textMuted}
                value={newNotes}
                onChangeText={setNewNotes}
                multiline
              />

              {/* Inline error */}
              {createError ? (
                <View style={s.errorRow}>
                  <Ionicons name="alert-circle-outline" size={14} color={COLORS.error} />
                  <Text style={s.errorText}>{createError}</Text>
                </View>
              ) : null}

              {/* Submit */}
              <TouchableOpacity
                style={[s.submitBtn, submitting && { opacity: 0.7 }]}
                onPress={handleCreate}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="send-outline" size={16} color="#fff" />
                    <Text style={s.submitBtnText}>{t('guardHandover.submit')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

// ─────────────── Card styles ───────────────

const c = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl,
    overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.sm,
  },
  cardPending: { borderColor: '#FDE68A', borderWidth: 2 },
  pendingBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FEF3C7', paddingHorizontal: 14, paddingVertical: 7,
  },
  pendingBannerText: { fontSize: 11, fontWeight: '700', color: '#92400E', flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10 },
  shiftPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
  },
  shiftPillText: { fontSize: 11, fontWeight: '700' },
  cardMeta: { flex: 1 },
  guardName: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  handoverSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  statusChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusChipText: { fontSize: 10, fontWeight: '700' },
  itemsBody: {
    paddingHorizontal: 14, paddingBottom: 14,
    borderTopWidth: 1, borderTopColor: COLORS.border,
    paddingTop: 12, gap: 10,
  },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  itemIconBox: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: GUARD_COLORS.accentLight, alignItems: 'center', justifyContent: 'center',
  },
  itemContent: { flex: 1 },
  itemDesc: { fontSize: 12, color: COLORS.text, lineHeight: 17 },
  itemChips: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  priChip: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  priChipText: { fontSize: 9, fontWeight: '700' },
  catLabel: { fontSize: 10, color: COLORS.textMuted },
  resolvedChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#D1FAE5', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
  },
  resolvedText: { fontSize: 9, fontWeight: '700', color: '#059669' },
  notesBox: {
    backgroundColor: '#FFFBEB', borderRadius: RADIUS.md, padding: 10,
    borderWidth: 1, borderColor: '#FDE68A',
  },
  notesLabel: { fontSize: 10, fontWeight: '700', color: '#92400E', marginBottom: 3 },
  notesText: { fontSize: 12, color: '#78350F', lineHeight: 17 },
  incomingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  incomingText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '500' },
  ackTimeText: { fontSize: 11, color: COLORS.textMuted },
  confirmHint: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  confirmLeft: { fontSize: 12, fontWeight: '600', color: '#92400E', textAlign: 'center' },
  ackErrorRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.errorLight, borderRadius: RADIUS.md,
    paddingHorizontal: 10, paddingVertical: 7,
  },
  ackErrorText: { flex: 1, fontSize: 12, color: COLORS.error, fontWeight: '600' },
  ackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#059669', paddingVertical: 10, borderRadius: RADIUS.md, ...SHADOWS.sm,
    marginTop: 4,
  },
  ackBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});

// ─────────────── Screen styles ───────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: SPACING.md, paddingVertical: 12,
    backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
    gap: 12,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center',
  },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, letterSpacing: -0.3 },
  pendingDot: {
    minWidth: 20, height: 20, borderRadius: 10,
    backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FDE68A',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5,
  },
  pendingDotText: { fontSize: 10, fontWeight: '800', color: '#92400E' },
  newBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: GUARD_COLORS.accent, paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: RADIUS.md, ...SHADOWS.sm,
  },
  newBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  tabBar: {
    flexDirection: 'row', backgroundColor: COLORS.surface,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  tabItem: {
    flex: 1, paddingVertical: 12, alignItems: 'center',
    flexDirection: 'row', justifyContent: 'center', gap: 6,
  },
  tabItemActive: { borderBottomWidth: 2, borderBottomColor: GUARD_COLORS.accent },
  tabLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  tabLabelActive: { color: GUARD_COLORS.accent, fontWeight: '700' },
  tabBadge: {
    minWidth: 18, height: 18, borderRadius: 9,
    backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FDE68A',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  tabBadgeText: { fontSize: 9, fontWeight: '800', color: '#92400E' },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: SPACING.sm + 4, gap: SPACING.sm + 2, paddingBottom: 40 },

  empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: COLORS.text, marginTop: 14 },
  emptyDesc: { fontSize: 13, color: COLORS.textMuted, marginTop: 4, textAlign: 'center', lineHeight: 19 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20,
    backgroundColor: GUARD_COLORS.accent, paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: RADIUS.md, ...SHADOWS.sm,
  },
  emptyBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  // Sheet
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdropTouch: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  bottomSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    maxHeight: '92%', ...SHADOWS.floating,
  },
  sheetHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: COLORS.border,
    alignSelf: 'center', marginTop: 12, marginBottom: 4,
  },
  sheetHeaderRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  sheetBody: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, paddingBottom: 36, gap: 2 },

  // Form
  fieldLabel: {
    fontSize: 11, fontWeight: '800', color: COLORS.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8,
  },
  fieldSub: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted, textTransform: 'none', letterSpacing: 0 },
  shiftRow: { flexDirection: 'row', gap: 8 },
  shiftChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 9, paddingHorizontal: 8, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surfaceAlt,
  },
  shiftChipLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  shiftChipTime: { fontSize: 9, color: COLORS.textMuted, marginTop: 1 },

  newItemCard: {
    backgroundColor: COLORS.surfaceAlt, borderRadius: RADIUS.lg,
    padding: 12, borderWidth: 1, borderColor: COLORS.border, marginBottom: 8,
    position: 'relative',
  },
  removeItemBtn: { position: 'absolute', top: 8, right: 8, zIndex: 1 },
  miniLabel: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted, marginBottom: 6 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 8 },
  miniChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface,
  },
  miniChipActive: { backgroundColor: GUARD_COLORS.accentLight, borderColor: GUARD_COLORS.accent },
  miniChipText: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted },
  miniChipTextActive: { color: GUARD_COLORS.accentDark, fontWeight: '700' },
  itemInput: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    paddingHorizontal: 10, paddingVertical: 8, fontSize: 13,
    color: COLORS.text, borderWidth: 1, borderColor: COLORS.border,
    minHeight: 52, textAlignVertical: 'top', marginBottom: 8,
  },
  itemFooterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  priRow: { flexDirection: 'row', gap: 6 },
  priBtn: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface,
  },
  priBtnText: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted },
  resolvedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resolvedLabel: { fontSize: 11, color: COLORS.textMuted },

  addItemBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderWidth: 1, borderColor: GUARD_COLORS.accent,
    borderRadius: RADIUS.md, borderStyle: 'dashed', marginBottom: 4,
  },
  addItemBtnText: { fontSize: 13, fontWeight: '700', color: GUARD_COLORS.accent },

  textInput: {
    backgroundColor: COLORS.surfaceAlt, borderRadius: RADIUS.md,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14,
    color: COLORS.text, borderWidth: 1, borderColor: COLORS.border,
  },

  errorRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.errorLight, borderRadius: RADIUS.md,
    paddingHorizontal: 12, paddingVertical: 8, marginTop: 8,
  },
  errorText: { flex: 1, fontSize: 12, color: COLORS.error, fontWeight: '600' },

  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: GUARD_COLORS.accent, paddingVertical: 14,
    borderRadius: RADIUS.md, marginTop: 14, ...SHADOWS.sm,
  },
  submitBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
