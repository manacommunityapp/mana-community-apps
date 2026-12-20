import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert,
  TextInput, ActivityIndicator
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { healthService } from "@/services/healthService";
import { LoadFailed } from "@/components/common/LoadFailed";
import { MedicalRecordDto } from "@/types/health";

export default function PharmacyScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<"rx" | "otc" | "sub">("rx");
  const [prescriptions, setPrescriptions] = useState<MedicalRecordDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedRxId, setSelectedRxId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");

  const loadPrescriptions = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const records = await healthService.getMedicalRecords();
      setPrescriptions(records.filter(r => r.type === "PRESCRIPTION"));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPrescriptions();
  }, [loadPrescriptions]);

  const handleSelectRx = (rec: MedicalRecordDto) => {
    setSelectedRxId(rec.id);
    Alert.alert("Prescription Selected", `${rec.title} by ${rec.doctorOrLabName}`);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient colors={["#0F766E", "#0D9488", "#14B8A6"]} style={styles.header}>
        <Text style={styles.headerTitle}>💊 Medicine Delivery</Text>
        <Text style={styles.headerSub}>Prescriptions synced with your Health Vault</Text>
      </LinearGradient>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === "rx" && styles.tabBtnActive]}
          onPress={() => setTab("rx")}
        >
          <Ionicons name="document-text" size={14} color={tab === "rx" ? "#FFFFFF" : "#64748B"} />
          <Text style={[styles.tabText, tab === "rx" && { color: "#FFFFFF" }]}>By Rx</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === "otc" && styles.tabBtnActive]}
          onPress={() => setTab("otc")}
        >
          <Ionicons name="search" size={14} color={tab === "otc" ? "#FFFFFF" : "#64748B"} />
          <Text style={[styles.tabText, tab === "otc" && { color: "#FFFFFF" }]}>OTC</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === "sub" && styles.tabBtnActive]}
          onPress={() => setTab("sub")}
        >
          <Ionicons name="repeat" size={14} color={tab === "sub" ? "#FFFFFF" : "#64748B"} />
          <Text style={[styles.tabText, tab === "sub" && { color: "#FFFFFF" }]}>Auto-Refill</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* PRESCRIPTION TAB */}
        {tab === "rx" && (
          <>
            <Text style={styles.tabHeading}>Select Prescription from Vault</Text>
            {loading ? (
              <ActivityIndicator size="large" color="#0D9488" style={{ marginTop: 24 }} />
            ) : failed ? (
              <LoadFailed onRetry={loadPrescriptions} message="Could not load vault prescriptions." />
            ) : prescriptions.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="document-text-outline" size={36} color="#94A3B8" />
                <Text style={styles.emptyText}>No prescriptions found in your Health Vault.</Text>
                <Text style={styles.emptySub}>Upload a prescription or visit a doctor to get one.</Text>
              </View>
            ) : prescriptions.map(rx => (
              <TouchableOpacity
                key={rx.id}
                style={[styles.rxCard, selectedRxId === rx.id && styles.rxCardActive]}
                onPress={() => handleSelectRx(rx)}
              >
                <View style={styles.rxIcon}>
                  <Ionicons name="document-text" size={20} color="#0D9488" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rxTitle}>{rx.title}</Text>
                  <Text style={styles.rxSub}>By {rx.doctorOrLabName} • {rx.date}</Text>
                  <Text style={styles.rxPatient}>For: {rx.patientName}</Text>
                </View>
                {selectedRxId === rx.id && (
                  <Ionicons name="checkmark-circle" size={22} color="#0D9488" />
                )}
              </TouchableOpacity>
            ))}
          </>
        )}

        {/* OTC TAB */}
        {tab === "otc" && (
          <>
            <TextInput
              style={styles.searchInput}
              placeholder="Search medicines, vitamins, devices..."
              value={searchText}
              onChangeText={setSearchText}
            />
            <View style={styles.emptyCard}>
              <Ionicons name="medkit-outline" size={36} color="#94A3B8" />
              <Text style={styles.emptyText}>No pharmacy catalog connected yet.</Text>
              <Text style={styles.emptySub}>Empaneled pharmacy partner inventory will appear here once active.</Text>
            </View>
          </>
        )}

        {/* AUTO-REFILL SUBSCRIPTIONS TAB */}
        {tab === "sub" && (
          <>
            <View style={styles.emptyCard}>
              <Ionicons name="repeat-outline" size={36} color="#94A3B8" />
              <Text style={styles.emptyText}>No auto-refill subscriptions yet.</Text>
              <Text style={styles.emptySub}>Subscriptions appear once pharmacy auto-refill partner integration is enabled.</Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 18, gap: 4 },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#FFFFFF" },
  headerSub: { fontSize: 12, color: "#CCFBF1" },
  cartBadge: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#FFFFFF", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginTop: 8 },
  cartBadgeText: { fontSize: 12, fontWeight: "700", color: "#0D9488" },

  tabRow: { flexDirection: "row", backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E2E8F0", padding: 10, gap: 8 },
  tabBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, borderRadius: 10, backgroundColor: "#F1F5F9" },
  tabBtnActive: { backgroundColor: "#0D9488" },
  tabText: { fontSize: 13, fontWeight: "700", color: "#64748B" },

  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 100 },
  tabHeading: { fontSize: 14, fontWeight: "700", color: "#1E293B" },

  emptyCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 24, alignItems: "center", gap: 8, borderWidth: 1, borderColor: "#E2E8F0" },
  emptyText: { fontSize: 14, fontWeight: "600", color: "#64748B", textAlign: "center" },
  emptySub: { fontSize: 12, color: "#94A3B8", textAlign: "center" },

  rxCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1.5, borderColor: "#E2E8F0" },
  rxCardActive: { borderColor: "#0D9488", backgroundColor: "#F0FDFA" },
  rxIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#CCFBF1", justifyContent: "center", alignItems: "center" },
  rxTitle: { fontSize: 14, fontWeight: "700", color: "#1E293B" },
  rxSub: { fontSize: 11, color: "#94A3B8", marginTop: 2 },
  rxPatient: { fontSize: 11, color: "#0D9488", fontWeight: "600", marginTop: 1 },

  medCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 12, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", gap: 10 },
  medName: { fontSize: 13, fontWeight: "700", color: "#1E293B" },
  medStrip: { fontSize: 11, color: "#94A3B8", marginTop: 2 },
  medPrice: { fontSize: 14, fontWeight: "700", color: "#0D9488" },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  qtyBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: "#F0FDFA", borderWidth: 1, borderColor: "#0D9488", justifyContent: "center", alignItems: "center" },
  qtyVal: { fontSize: 13, fontWeight: "700", color: "#1E293B", minWidth: 20, textAlign: "center" },
  addBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#0D9488", justifyContent: "center", alignItems: "center" },

  searchInput: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 12, padding: 12, fontSize: 14, backgroundColor: "#FFFFFF" },

  slotCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#FFFFFF", borderRadius: 12, padding: 14, borderWidth: 1.5, borderColor: "#E2E8F0" },
  slotCardActive: { borderColor: "#0D9488", backgroundColor: "#F0FDFA" },
  slotLabel: { fontSize: 14, fontWeight: "700", color: "#1E293B" },
  slotTime: { fontSize: 12, color: "#64748B", marginTop: 2 },
  slotFee: { fontSize: 13, fontWeight: "700", color: "#0D9488" },

  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: "#FFFFFF", flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderTopWidth: 1, borderTopColor: "#E2E8F0" },
  bottomItems: { fontSize: 12, color: "#64748B" },
  bottomTotal: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  orderBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#0D9488", paddingHorizontal: 20, paddingVertical: 14, borderRadius: 12 },
  orderBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalTitle: { fontSize: 17, fontWeight: "800", color: "#0F172A" },
  cartRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
  cartItemName: { fontSize: 13, fontWeight: "600", color: "#1E293B" },
  cartItemStrip: { fontSize: 11, color: "#94A3B8", marginTop: 2 },
  cartItemPrice: { fontSize: 13, fontWeight: "700", color: "#0D9488" },
  totalSection: { backgroundColor: "#F8FAFC", borderRadius: 12, padding: 14, gap: 6 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  totalLabel: { fontSize: 13, color: "#64748B" },
  totalVal: { fontSize: 13, fontWeight: "600", color: "#1E293B" },
  deliverToRow: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#EFF6FF", padding: 10, borderRadius: 10 },
  deliverToText: { fontSize: 12, color: "#1D4ED8", fontWeight: "600", flex: 1 },
  placeOrderBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#0D9488", paddingVertical: 16, borderRadius: 14 },
  placeOrderText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },

  // Subscription tab
  subHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  subHeaderTitle: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  subHeaderSub: { fontSize: 12, color: "#64748B", marginTop: 2 },
  addSubBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#0D9488", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  addSubBtnText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  subCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1.5, borderColor: "#E2E8F0", flexDirection: "row", alignItems: "center", gap: 12 },
  subCardPaused: { borderColor: "#E2E8F0", opacity: 0.7 },
  subCardLeft: { flex: 1 },
  subCardRight: { alignItems: "flex-end", gap: 6 },
  subIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#CCFBF1", justifyContent: "center", alignItems: "center" },
  subMedName: { fontSize: 14, fontWeight: "700", color: "#0F172A" },
  subStrip: { fontSize: 11, color: "#94A3B8", marginTop: 2 },
  subNext: { fontSize: 11, color: "#0D9488", fontWeight: "600", marginTop: 3 },
  subPrice: { fontSize: 14, fontWeight: "800", color: "#0F172A" },
  subToggle: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
  subTogglePause: { borderColor: "#F59E0B", backgroundColor: "#FFFBEB" },
  subToggleResume: { borderColor: "#0D9488", backgroundColor: "#F0FDFA" },
  subToggleText: { fontSize: 11, fontWeight: "700" },
  subBadge: { backgroundColor: "#0D9488", borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2, minWidth: 18, alignItems: "center" },
  subBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  subInfoBanner: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#EFF6FF", padding: 12, borderRadius: 12, borderWidth: 1, borderColor: "#BFDBFE" },
  subInfoText: { fontSize: 12, color: "#1D4ED8", flex: 1, lineHeight: 17 },

  // Add subscription modal
  addSubLabel: { fontSize: 13, fontWeight: "700", color: "#374151", marginBottom: 6 },
  medChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: "#CBD5E1", backgroundColor: "#F8FAFC" },
  medChipActive: { backgroundColor: "#0D9488", borderColor: "#0D9488" },
  medChipText: { fontSize: 12, fontWeight: "600", color: "#374151" },
  freqChip: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: "#CBD5E1", backgroundColor: "#F8FAFC", alignItems: "center" },
  freqChipActive: { backgroundColor: "#0D9488", borderColor: "#0D9488" },
  freqChipText: { fontSize: 12, fontWeight: "700", color: "#374151" },

  // Success
  successWrap: { flex: 1, backgroundColor: "#F8FAFC" },
  successHeader: { paddingTop: 60, paddingBottom: 30, alignItems: "center", gap: 10 },
  successTitle: { fontSize: 24, fontWeight: "800", color: "#FFFFFF" },
  successSub: { fontSize: 13, color: "#CCFBF1" },
  successBody: { padding: 20, gap: 16 },
  trackCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#E2E8F0", gap: 12 },
  trackTitle: { fontSize: 15, fontWeight: "800", color: "#0F172A", marginBottom: 4 },
  trackRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  trackStep: { fontSize: 13, color: "#94A3B8" },
  vaultNote: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#ECFDF5", padding: 12, borderRadius: 12 },
  vaultNoteText: { fontSize: 12, color: "#065F46", flex: 1 },
  doneBtn: { backgroundColor: "#0D9488", paddingVertical: 16, borderRadius: 14, alignItems: "center" },
  doneBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
});
