import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { healthService } from "@/services/healthService";
import { LoadFailed } from "@/components/common/LoadFailed";
import { HealthCampDto } from "@/types/health";

type MainTab = "camps" | "programs" | "coaching";

export default function HealthCampsScreen() {
  const [camps, setCamps] = useState<HealthCampDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [registeredIds, setRegisteredIds] = useState<string[]>([]);
  const [tab, setTab] = useState<MainTab>("camps");

  const loadCamps = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const data = await healthService.getHealthCamps();
      setCamps(data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCamps();
  }, [loadCamps]);

  const handleRegister = async (camp: HealthCampDto) => {
    Alert.alert(
      "Reserve Private Slot",
      `Reserve for "${camp.title}" at ${camp.venue} (${camp.date})? Results go privately to your Health Vault.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm Slot",
          onPress: async () => {
            try {
              await healthService.registerForCamp(camp.id, "fam-1", camp.startTime);
              setRegisteredIds(prev => [...prev, camp.id]);
              Alert.alert("Reserved! ✓", "Slot booked. Arrive on time at the Clubhouse venue.");
            } catch (err: any) {
              Alert.alert("Reservation Failed", err?.message || "Could not reserve camp slot.");
            }
          }
        }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#0F766E", "#0D9488"]} style={styles.header}>
        <Text style={styles.headerTitle}>⛺ Health & Wellness Hub</Text>
        <Text style={styles.headerSub}>Camps · Disease programs · Coaching sessions</Text>
      </LinearGradient>

      {/* Main tabs */}
      <View style={styles.tabRow}>
        {(["camps", "programs", "coaching"] as MainTab[]).map(t => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === "camps" ? "Clubhouse Camps" : t === "programs" ? "Disease Programs" : "Health Coaching"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>

        {/* ── CAMPS TAB ── */}
        {tab === "camps" && (
          loading ? (
            <ActivityIndicator size="large" color="#0D9488" style={{ marginTop: 32 }} />
          ) : failed ? (
            <LoadFailed onRetry={loadCamps} message="Could not load clubhouse health camps." />
          ) : camps.length === 0 ? (
            <View style={styles.programsBanner}>
              <Ionicons name="calendar-outline" size={16} color="#0D9488" />
              <Text style={styles.programsBannerText}>No upcoming health camps scheduled for your community yet.</Text>
            </View>
          ) : camps.map(camp => {
            const isRegistered = registeredIds.includes(camp.id);
            return (
              <View key={camp.id} style={styles.campCard}>
                <View style={styles.campTopRow}>
                  <View style={styles.campBadge}>
                    <Text style={styles.campBadgeText}>{camp.campCategory.replace("_", " ")}</Text>
                  </View>
                  <View style={[styles.priceTag, camp.isFree ? styles.freeTag : styles.paidTag]}>
                    <Text style={[styles.priceTagText, camp.isFree ? styles.freeText : styles.paidText]}>
                      {camp.isFree ? "FREE DRIVE" : `₹${camp.feePerResident}`}
                    </Text>
                  </View>
                </View>
                <Text style={styles.campTitle}>{camp.title}</Text>
                <Text style={styles.campPartner}>Partner: <Text style={styles.campPartnerBold}>{camp.partnerProviderName}</Text></Text>
                <Text style={styles.campDesc}>{camp.description}</Text>
                <View style={styles.campInfoBox}>
                  <View style={styles.infoRow}><Ionicons name="location-outline" size={13} color="#0D9488" /><Text style={styles.infoText}>{camp.venue}</Text></View>
                  <View style={styles.infoRow}><Ionicons name="calendar-outline" size={13} color="#0D9488" /><Text style={styles.infoText}>{camp.date} • {camp.startTime}–{camp.endTime}</Text></View>
                  <View style={styles.infoRow}><Ionicons name="people-outline" size={13} color="#0D9488" /><Text style={styles.infoText}>{camp.availableSlots}/{camp.totalSlots} slots available</Text></View>
                </View>
                <View style={styles.servicesWrap}>
                  {camp.servicesIncluded.map((s, idx) => (
                    <View key={idx} style={styles.serviceChip}><Text style={styles.serviceText}>✓ {s}</Text></View>
                  ))}
                </View>
                <TouchableOpacity disabled={isRegistered} style={[styles.campBtn, isRegistered ? styles.campBtnDone : styles.campBtnActive]} onPress={() => handleRegister(camp)}>
                  <Text style={[styles.campBtnText, isRegistered && { color: "#64748B" }]}>{isRegistered ? "Slot Reserved ✓" : "Reserve Private Slot"}</Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}

        {/* ── DISEASE PROGRAMS TAB ── */}
        {tab === "programs" && (
          <View style={styles.programsBanner}>
            <Ionicons name="ribbon" size={16} color="#0D9488" />
            <Text style={styles.programsBannerText}>No chronic care programs are published for your society yet.</Text>
          </View>
        )}

        {/* ── COACHING TAB ── */}
        {tab === "coaching" && (
          <View style={styles.programsBanner}>
            <Ionicons name="school" size={15} color="#0D9488" />
            <Text style={styles.programsBannerText}>No live health coaching sessions are scheduled yet.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: { paddingHorizontal: 16, paddingTop: 52, paddingBottom: 14 },
  headerTitle: { color: "#FFFFFF", fontSize: 19, fontWeight: "800" },
  headerSub: { color: "#CCFBF1", fontSize: 11, marginTop: 2 },
  tabRow: { flexDirection: "row", backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E2E8F0" },
  tab: { flex: 1, paddingVertical: 12, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: { borderBottomColor: "#0D9488" },
  tabText: { fontSize: 12, fontWeight: "600", color: "#6B7280" },
  tabTextActive: { color: "#0D9488", fontWeight: "700" },
  scroll: { flex: 1 },
  scrollContent: { padding: 14, paddingBottom: 40, gap: 14 },
  // Camp cards
  campCard: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#E2E8F0" },
  campTopRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  campBadge: { backgroundColor: "#F0FDFA", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: "#CCFBF1" },
  campBadgeText: { fontSize: 10, fontWeight: "700", color: "#0F766E" },
  priceTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  freeTag: { backgroundColor: "#DCFCE7" }, paidTag: { backgroundColor: "#EFF6FF" },
  priceTagText: { fontSize: 10, fontWeight: "800" }, freeText: { color: "#166534" }, paidText: { color: "#1E40AF" },
  campTitle: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  campPartner: { fontSize: 11, color: "#64748B", marginTop: 2 },
  campPartnerBold: { fontWeight: "700", color: "#0D9488" },
  campDesc: { fontSize: 12, color: "#475569", marginTop: 6, lineHeight: 17 },
  campInfoBox: { backgroundColor: "#F8FAFC", borderRadius: 10, padding: 10, marginTop: 10, gap: 4 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  infoText: { fontSize: 12, color: "#334155" },
  servicesWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  serviceChip: { backgroundColor: "#F1F5F9", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  serviceText: { fontSize: 10, color: "#334155", fontWeight: "500" },
  campBtn: { marginTop: 12, paddingVertical: 11, borderRadius: 10, alignItems: "center" },
  campBtnActive: { backgroundColor: "#0D9488" }, campBtnDone: { backgroundColor: "#E2E8F0" },
  campBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  // Programs
  programsBanner: { flexDirection: "row", alignItems: "flex-start", gap: 8, backgroundColor: "#F0FDFA", padding: 12, borderRadius: 10, borderWidth: 1, borderColor: "#99F6E4" },
  programsBannerText: { fontSize: 12, color: "#0F766E", flex: 1, lineHeight: 17 },
  progCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", borderLeftWidth: 4, gap: 10 },
  progTopRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  progIcon: { width: 42, height: 42, borderRadius: 21, justifyContent: "center", alignItems: "center" },
  progName: { fontSize: 14, fontWeight: "800", color: "#111827" },
  progCondition: { fontSize: 11, marginTop: 1, fontWeight: "500" },
  progMetaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progMeta: { fontSize: 12, color: "#6B7280" },
  progPrice: { fontSize: 16, fontWeight: "800" },
  progFeatures: { gap: 4 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  featureText: { fontSize: 12, color: "#374151" },
  enrolledBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  enrolledBadgeText: { fontSize: 10, fontWeight: "800" },
  progBtn: { paddingVertical: 11, borderRadius: 10, alignItems: "center" },
  progBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  // Coaching
  coachCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", gap: 10 },
  coachTopRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  coachIcon: { width: 42, height: 42, borderRadius: 21, justifyContent: "center", alignItems: "center" },
  coachTitle: { fontSize: 14, fontWeight: "800", color: "#111827" },
  coachName: { fontSize: 11, color: "#6B7280", marginTop: 2 },
  bookedBadge: { backgroundColor: "#DCFCE7", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  bookedBadgeText: { fontSize: 10, fontWeight: "700", color: "#166534" },
  coachMeta: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  coachMetaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  coachMetaText: { fontSize: 11, color: "#6B7280" },
  coachFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: "#F3F4F6", paddingTop: 10 },
  coachPrice: { fontSize: 15, fontWeight: "800" },
  coachBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  coachBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },
});
