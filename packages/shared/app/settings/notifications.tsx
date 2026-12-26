import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Switch, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '@/components/common/Header';
import { notificationPreferencesService } from '@/services/notificationPreferencesService';
import { COLORS, SHADOWS, RADIUS } from '@/constants/config';
import type { NotificationPreferenceCategory, NotificationPreferenceChannel } from '@/types/api';

interface CategoryConfig {
  id: NotificationPreferenceCategory;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
  description: string;
}

// The categories the server checks before it sends, except emergencies, which nobody can switch off.
const CATEGORIES: CategoryConfig[] = [
  {
    id: 'GATE_ACCESS',
    title: 'Gate & Visitors',
    icon: 'shield-checkmark-outline',
    color: '#059669',
    bg: '#D1FAE5',
    description: 'Visitor arrivals, deliveries, parcels & gate passes',
  },
  {
    id: 'COMMUNITY_NOTICE',
    title: 'Notices & Events',
    icon: 'megaphone-outline',
    color: '#2563EB',
    bg: '#DBEAFE',
    description: 'Society announcements, circulars & event messages',
  },
  {
    id: 'FINANCIAL_BILLING',
    title: 'Maintenance & Billing',
    icon: 'card-outline',
    color: '#D97706',
    bg: '#FEF3C7',
    description: 'Invoices, payment receipts & overdue reminders',
  },
  {
    id: 'HELPDESK_TICKET',
    title: 'Helpdesk & Complaints',
    icon: 'construct-outline',
    color: '#0891B2',
    bg: '#CFFAFE',
    description: 'Updates on the tickets you raise',
  },
  {
    id: 'AMENITY_BOOKING',
    title: 'Amenity Bookings',
    icon: 'calendar-outline',
    color: '#7C3AED',
    bg: '#EDE9FE',
    description: 'Slot confirmations & booking changes',
  },
  {
    id: 'CHAT_MESSAGE',
    title: 'Chat',
    icon: 'chatbubbles-outline',
    color: '#DB2777',
    bg: '#FCE7F3',
    description: 'New messages from neighbours & groups',
  },
];

interface ChannelConfig {
  id: NotificationPreferenceChannel;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const CHANNELS: ChannelConfig[] = [
  { id: 'PUSH', title: 'Push Notifications', icon: 'phone-portrait-outline' },
  { id: 'SMS', title: 'SMS Text Alerts', icon: 'chatbubble-ellipses-outline' },
  { id: 'WHATSAPP', title: 'WhatsApp Updates', icon: 'logo-whatsapp' },
];

const ALL_CHOICES = CATEGORIES.flatMap((category) =>
  CHANNELS.map((channel) => ({ category: category.id, channel: channel.id })),
);

const keyOf = (category: string, channel: string) => `${category}:${channel}`;

export default function NotificationPreferencesScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  // On or off by category and channel. Nothing saved means on, as on the server.
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [choices, setChoices] = useState<Record<string, boolean>>({});

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const prefs = await notificationPreferencesService.getPreferences();
      const state = Object.fromEntries(prefs.map((p) => [keyOf(p.category, p.channel), p.isEnabled]));
      setSaved(state);
      setChoices(state);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const changes = ALL_CHOICES
    .map((c) => ({ ...c, isEnabled: choices[keyOf(c.category, c.channel)] ?? true }))
    .filter((c) => c.isEnabled !== (saved[keyOf(c.category, c.channel)] ?? true));

  const toggle = (category: string, channel: string, on: boolean) => {
    setChoices((prev) => ({ ...prev, [keyOf(category, channel)]: on }));
    setSaveSuccess(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    const failed = await notificationPreferencesService.save(changes);
    const stored = changes.filter((c) => !failed.includes(c));
    setSaved((prev) => ({
      ...prev,
      ...Object.fromEntries(stored.map((c) => [keyOf(c.category, c.channel), c.isEnabled])),
    }));
    setSaving(false);
    if (failed.length > 0) {
      Alert.alert('Not saved', stored.length === 0
        ? 'Your notification settings were not saved. Please try again.'
        : `${failed.length} of ${changes.length} changes were not saved. Please try again.`);
      return;
    }
    setSaveSuccess(true);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Notification Preferences"
        subtitle="Manage push, SMS & WhatsApp delivery"
        leftIcon="arrow-back"
        onLeftPress={() => router.back()}
      />

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading notification preferences...</Text>
        </View>
      ) : loadFailed ? (
        <View style={styles.loaderWrap}>
          <Text style={styles.loadingText}>Your notification settings could not be loaded.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={loadPreferences} accessibilityRole="button">
            <Text style={styles.saveBtnText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Success Banner */}
          {saveSuccess && (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={18} color="#059669" />
              <Text style={styles.successBannerText}>Preferences saved successfully!</Text>
            </View>
          )}

          {/* Intro Card */}
          <View style={styles.introCard}>
            <View style={styles.introIcon}>
              <Ionicons name="notifications" size={24} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.introTitle}>Multi-Channel Alerts</Text>
              <Text style={styles.introSubtitle}>
                Choose how you want to be notified for each society activity. SMS and WhatsApp alerts
                are delivered to your registered mobile number. Emergency alerts always reach you.
              </Text>
            </View>
          </View>

          {/* Category Preference Cards */}
          <Text style={styles.groupHeading}>Categories & Delivery Channels</Text>

          {CATEGORIES.map((cat) => (
            <View key={cat.id} style={styles.catCard}>
              <View style={styles.catCardHeader}>
                <View style={[styles.catIconWrap, { backgroundColor: cat.bg }]}>
                  <Ionicons name={cat.icon} size={20} color={cat.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.catTitle}>{cat.title}</Text>
                  <Text style={styles.catDesc}>{cat.description}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.togglesContainer}>
                {CHANNELS.map((channel) => {
                  const on = choices[keyOf(cat.id, channel.id)] ?? true;
                  return (
                    <View key={channel.id} style={styles.toggleRow}>
                      <View style={styles.toggleLabelGroup}>
                        <Ionicons name={channel.icon} size={17} color={COLORS.textSecondary} />
                        <Text style={styles.toggleTitle}>{channel.title}</Text>
                      </View>
                      <Switch
                        value={on}
                        onValueChange={(val) => toggle(cat.id, channel.id, val)}
                        disabled={saving}
                        accessibilityLabel={`${channel.title} for ${cat.title}`}
                        trackColor={{ false: '#E5E7EB', true: COLORS.primaryLight }}
                        thumbColor={on ? COLORS.primary : '#9CA3AF'}
                      />
                    </View>
                  );
                })}
              </View>
            </View>
          ))}

          {/* Save Button */}
          <TouchableOpacity
            style={[styles.saveBtn, (saving || changes.length === 0) && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving || changes.length === 0}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={20} color="#fff" />
                <Text style={styles.saveBtnText}>Save Preferences</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  loaderWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: COLORS.textMuted },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 14 },

  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DEF7EC',
    borderColor: '#31C48D',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  successBannerText: { fontSize: 13, fontWeight: '600', color: '#03543F' },

  introCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: RADIUS.lg,
    padding: 14,
  },
  introIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  introTitle: { fontSize: 15, fontWeight: '700', color: COLORS.primaryDark, marginBottom: 2 },
  introSubtitle: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },

  groupHeading: { fontSize: 14, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 6 },

  catCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 14,
    ...SHADOWS.sm,
  },
  catCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  catIconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  catTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  catDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 2, lineHeight: 16 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 12 },
  togglesContainer: { gap: 6 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  toggleLabelGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleTitle: { fontSize: 14, fontWeight: '500', color: COLORS.text },

  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    marginTop: 10,
    ...SHADOWS.md,
  },
  saveBtnDisabled: { backgroundColor: '#A5B4FC' },
  retryBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: RADIUS.md },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
