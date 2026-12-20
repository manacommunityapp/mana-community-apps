import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { RADIUS, SHADOWS, FONTS } from "@/constants/config";
import { healthService } from "@/services/healthService";
import { LoadFailed } from "@/components/common/LoadFailed";
import type { DoctorDto, MedicalRecordDto } from "@/types/health";

type Tab = "dentists" | "vault";

export default function DentalScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("dentists");
  const [dentists, setDentists] = useState<DoctorDto[]>([]);
  const [records, setRecords] = useState<MedicalRecordDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [docs, recs] = await Promise.all([
        healthService.getDoctors(),
        healthService.getMedicalRecords().catch(() => [] as MedicalRecordDto[]),
      ]);
      setDentists(
        docs.filter(d => `${d.specialty} ${d.about ?? ""}`.toLowerCase().includes("dent"))
      );
      setRecords(
        recs.filter(r => `${r.title} ${r.doctorOrLabName ?? ""}`.toLowerCase().includes("dent"))
      );
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient colors={["#1D4ED8", "#2563EB", "#3B82F6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dental Care</Text>
        <Text style={styles.headerSub}>Community dentists • Dental records</Text>
      </LinearGradient>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        {(["dentists", "vault"] as Tab[]).map(t => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === "dentists" ? "Find Dentist" : "Dental Vault"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Tab: Find Dentist ────────────────────────────────────────────────── */}
      {tab === "dentists" && (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionLabel}>Community Verified Dentists</Text>
          {loading ? (
            <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 24 }} />
          ) : failed ? (
            <LoadFailed onRetry={loadData} message="Could not load dentists." />
          ) : dentists.length === 0 ? (
            <View style={styles.vaultBanner}>
              <Ionicons name="medkit-outline" size={24} color="#2563EB" />
              <View style={{ flex: 1 }}>
                <Text style={styles.vaultTitle}>No dentists listed yet</Text>
                <Text style={styles.vaultSub}>Browse all doctors in the main Health Hub.</Text>
              </View>
            </View>
          ) : dentists.map(doc => (
            <View key={doc.id} style={styles.dentistCard}>
              <View style={styles.dentistHeader}>
                <View style={styles.avatarWrap}>
                  <Ionicons name="person" size={22} color="#2563EB" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.dentistName}>{doc.name}</Text>
                    {doc.verifiedBadge && <View style={styles.verifiedBadge}><Text style={styles.verifiedText}>✓</Text></View>}
                  </View>
                  <Text style={styles.dentistSpec}>{doc.specialty} · {doc.experienceYears} yrs</Text>
                </View>
                <Text style={styles.ratingBadge}>⭐ {doc.rating}</Text>
              </View>
              <View style={styles.dentistMetaRow}>
                <Text style={styles.metaText}>{doc.reviewCount ?? 0} reviews</Text>
                <Text style={styles.nextSlot}>🕐 {doc.availableSlots?.[0] || "Check slots"}</Text>
              </View>
              <View style={styles.dentistFooter}>
                <Text style={styles.feeText}>₹{doc.consultationFee} / visit</Text>
                <TouchableOpacity onPress={() => router.push(`/health/book/${doc.id}` as any)} style={styles.bookBtn}>
                  <Text style={styles.bookBtnText}>Book Now</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* ── Tab: Dental Vault ─────────────────────────────────────────────── */}
      {tab === "vault" && (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          <View style={styles.vaultBanner}>
            <Ionicons name="shield-checkmark" size={28} color="#2563EB" />
            <View style={{ flex: 1 }}>
              <Text style={styles.vaultTitle}>Your Dental History</Text>
              <Text style={styles.vaultSub}>All dental findings, treatments & follow-up reminders in one place</Text>
            </View>
          </View>
          {records.length === 0 ? (
            <Text style={styles.emptyText}>No dental records yet. Records appear after a visit.</Text>
          ) : (
            records.map(f => (
              <View key={f.id} style={styles.findingCard}>
                <View style={styles.findingHeader}>
                  <Text style={styles.findingDate}>{f.date}</Text>
                  <Text style={styles.findingDentist}>{f.doctorOrLabName}</Text>
                </View>
                <Text style={styles.findingLabel}>{f.type}</Text>
                <Text style={styles.findingText}>{f.title}</Text>
              </View>
            ))
          )}
          <TouchableOpacity style={styles.addRecordBtn} onPress={() => router.push("/health/records" as any)}>
            <Ionicons name="cloud-upload" size={18} color="#2563EB" />
            <Text style={styles.addRecordText}>Open Health Vault Records</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: { paddingHorizontal: 16, paddingTop: 52, paddingBottom: 18, gap: 4 },
  backBtn: { marginBottom: 6 },
  headerTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "800", fontFamily: FONTS.displayBold },
  headerSub: { color: "#BFDBFE", fontSize: 12, fontFamily: FONTS.regular },

  tabBar: { flexDirection: "row", backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E2E8F0" },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: "#2563EB" },
  tabText: { fontSize: 13, fontWeight: "600", color: "#64748B" },
  tabTextActive: { color: "#2563EB", fontWeight: "700" },

  scrollContent: { padding: 16, gap: 12 },
  sectionLabel: { fontSize: 14, fontWeight: "700", color: "#374151" },

  dentistCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, gap: 10, borderWidth: 1, borderColor: "#E2E8F0", ...SHADOWS.card },
  dentistHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#DBEAFE", justifyContent: "center", alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dentistName: { fontSize: 14, fontWeight: "700", color: "#0F172A" },
  verifiedBadge: { width: 18, height: 18, borderRadius: 9, backgroundColor: "#2563EB", justifyContent: "center", alignItems: "center" },
  verifiedText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  dentistSpec: { fontSize: 12, color: "#64748B", marginTop: 2 },
  ratingBadge: { fontSize: 12, fontWeight: "700", color: "#92400E", backgroundColor: "#FEF3C7", paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.sm },
  dentistMetaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  metaText: { fontSize: 11, color: "#94A3B8" },
  nextSlot: { fontSize: 12, fontWeight: "600", color: "#2563EB" },
  dentistFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: "#F1F5F9", paddingTop: 10 },
  feeText: { fontSize: 13, fontWeight: "700", color: "#334155" },
  bookBtn: { backgroundColor: "#2563EB", paddingHorizontal: 20, paddingVertical: 9, borderRadius: RADIUS.sm, alignItems: "center" },
  bookBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },

  pkgCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, borderWidth: 1, borderColor: "#E2E8F0", gap: 12, ...SHADOWS.card },
  pkgHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  pkgIcon: { width: 42, height: 42, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  pkgTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  pkgName: { fontSize: 14, fontWeight: "700", color: "#1E293B" },
  popularBadge: { backgroundColor: "#FEF3C7", paddingHorizontal: 6, paddingVertical: 2, borderRadius: RADIUS.xs },
  popularText: { fontSize: 10, fontWeight: "700", color: "#B45309" },
  pkgDesc: { fontSize: 12, color: "#64748B", marginTop: 3 },
  pkgFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: "#F1F5F9", paddingTop: 10 },
  pkgFree: { fontSize: 18, fontWeight: "900", color: "#059669" },
  pkgPrice: { fontSize: 18, fontWeight: "900", color: "#2563EB" },
  pkgOriginal: { fontSize: 12, color: "#94A3B8", textDecorationLine: "line-through" },
  pkgSeeMore: {},
  pkgSeeMoreText: { color: "#2563EB", fontSize: 13, fontWeight: "700" },

  vaultBanner: { backgroundColor: "#DBEAFE", borderRadius: RADIUS.lg, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  vaultTitle: { fontSize: 14, fontWeight: "700", color: "#1D4ED8" },
  vaultSub: { fontSize: 12, color: "#3B82F6", marginTop: 2 },
  emptyText: { color: "#94A3B8", textAlign: "center", paddingVertical: 24, fontSize: 13 },

  findingCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, borderWidth: 1, borderColor: "#E2E8F0", gap: 8, ...SHADOWS.card },
  findingHeader: { flexDirection: "row", justifyContent: "space-between" },
  findingDate: { fontSize: 12, color: "#94A3B8" },
  findingDentist: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  findingLabel: { fontSize: 11, fontWeight: "700", color: "#64748B", textTransform: "uppercase", letterSpacing: 0.5 },
  findingText: { fontSize: 13, color: "#1E293B" },
  nextVisitRow: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#EFF6FF", borderRadius: RADIUS.sm, padding: 8 },
  nextVisitText: { fontSize: 12, fontWeight: "600", color: "#1D4ED8" },

  addRecordBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#DBEAFE", borderRadius: RADIUS.lg, padding: 14, borderWidth: 1, borderColor: "#BFDBFE" },
  addRecordText: { fontSize: 14, fontWeight: "700", color: "#2563EB" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12, paddingBottom: 32 },
  modalDrag: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#E2E8F0", alignSelf: "center", marginBottom: 8 },
  modalHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: "800", color: "#0F172A", flex: 1 },
  modalDesc: { fontSize: 13, color: "#64748B" },
  modalIncludesTitle: { fontSize: 13, fontWeight: "700", color: "#374151", marginTop: 4 },
  includeRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  includeText: { fontSize: 13, color: "#1E293B", flex: 1 },
  modalPriceRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  modalFree: { fontSize: 24, fontWeight: "900", color: "#059669" },
  modalPrice: { fontSize: 24, fontWeight: "900", color: "#2563EB" },
  modalOriginal: { fontSize: 14, color: "#94A3B8", textDecorationLine: "line-through" },
});
