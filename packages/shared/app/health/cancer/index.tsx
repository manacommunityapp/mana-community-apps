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
import { CANCER_HELPLINES } from "@/constants/cancerHelplines";
import { callNumber } from "@/utils/callNumber";
import type { DoctorDto, CareJourneyDto } from "@/types/health";

type Tab = "specialists" | "journey" | "second_opinion" | "support";

export default function CancerCareScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("specialists");
  const [oncologists, setOncologists] = useState<DoctorDto[]>([]);
  const [journeys, setJourneys] = useState<CareJourneyDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [journeysFailed, setJourneysFailed] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [docs, careJourneys] = await Promise.allSettled([healthService.getDoctors(), healthService.getCareJourneys()]);
    setFailed(docs.status === "rejected");
    setJourneysFailed(careJourneys.status === "rejected");
    if (docs.status === "fulfilled") {
      setOncologists(docs.value.filter(d => /oncol|cancer/i.test(`${d.specialty} ${d.about ?? ""}`)));
    }
    if (careJourneys.status === "fulfilled") {
      setJourneys(careJourneys.value.filter(j => /oncol|cancer/i.test(j.doctorSpecialty)));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient colors={["#7C3AED", "#6D28D9", "#4F46E5"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cancer Care</Text>
        <Text style={styles.headerSub}>Cancer specialists · Second opinion · Helplines</Text>
      </LinearGradient>

      {/* Tab Bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabScrollContent}>
        {([
          { id: "specialists", label: "Specialists" },
          { id: "journey", label: "Care Journey" },
          { id: "second_opinion", label: "Second Opinion" },
          { id: "support", label: "Support" },
        ] as { id: Tab; label: string }[]).map(t => (
          <TouchableOpacity key={t.id} style={[styles.tab, tab === t.id && styles.tabActive]} onPress={() => setTab(t.id)}>
            <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── Tab: Specialists ────────────────────────────────────────────────── */}
      {tab === "specialists" && (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionLabel}>Cancer specialists</Text>
          {loading ? (
            <ActivityIndicator size="large" color="#7C3AED" style={{ marginTop: 24 }} />
          ) : failed ? (
            <LoadFailed onRetry={loadData} message="Could not load cancer specialists." />
          ) : oncologists.length === 0 ? (
            <View style={styles.journeyStartCard}>
              <Text style={styles.journeyStartTitle}>No cancer specialists listed yet</Text>
              <Text style={styles.journeyStartDesc}>Your society has not added one. The helplines in the Support tab can guide you.</Text>
            </View>
          ) : oncologists.map(doc => (
            <View key={doc.id} style={styles.doctorCard}>
              <View style={styles.doctorHeader}>
                <View style={styles.avatarWrap}>
                  <Ionicons name="person" size={22} color="#7C3AED" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.doctorName}>{doc.name}</Text>
                  <Text style={styles.doctorSpec}>{[doc.specialty, doc.experienceYears > 0 && `${doc.experienceYears} years`].filter(Boolean).join(" · ")}</Text>
                  {!!doc.clinicName && <Text style={styles.doctorHospital}>{doc.clinicName}</Text>}
                </View>
              </View>
              <View style={styles.doctorBadges}>
                <Text style={styles.nextSlot}>Next free time: {doc.nextAvailableSlot}</Text>
              </View>
              <View style={styles.doctorFooter}>
                <Text style={styles.feeText}>₹{doc.consultationFee} / consult</Text>
                <TouchableOpacity onPress={() => router.push(`/health/doctors/${doc.id}` as any)} style={styles.bookBtn}>
                  <Text style={styles.bookBtnText}>Book</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* ── Tab: Care Journey ───────────────────────────────────────────────── */}
      {tab === "journey" && (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          {loading ? (
            <ActivityIndicator size="large" color="#7C3AED" style={{ marginTop: 24 }} />
          ) : journeysFailed ? (
            <LoadFailed onRetry={loadData} message="Could not load your care journey." />
          ) : journeys.length === 0 ? (
            <View style={styles.journeyStartCard}>
              <Text style={styles.journeyStartTitle}>No cancer care journey yet</Text>
              <Text style={styles.journeyStartDesc}>Visits you book are under Appointments in the Health Hub.</Text>
            </View>
          ) : (
            <>
              <Text style={styles.sectionLabel}>Your care journeys</Text>
              {journeys.map((j) => (
                <View key={j.id} style={styles.journeyItem}>
                  <View style={styles.journeyContent}>
                    <Text style={styles.journeyLabel}>{j.doctorName} ({j.doctorSpecialty})</Text>
                    <Text style={styles.journeyDetail}>Stage: {j.currentStage.replace(/_/g, " ").toLowerCase()} • {j.appointmentTime}</Text>
                  </View>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}

      {/* ── Tab: Second Opinion ─────────────────────────────────────────────── */}
      {tab === "second_opinion" && (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          <View style={styles.expertPanelCard}>
            <View style={styles.expertPanelHeader}>
              <View style={styles.expertPanelIconWrap}>
                <Ionicons name="ribbon" size={22} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.expertPanelTitle}>Get a second opinion</Text>
                <Text style={styles.expertPanelSub}>Add your reports to Health Vault, then book a visit with another specialist and show them.</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.expertSubmitBtn} onPress={() => router.push("/health/records" as any)} activeOpacity={0.85}>
              <Ionicons name="cloud-upload" size={16} color="#FFFFFF" />
              <Text style={styles.expertSubmitBtnText}>Open Health Vault</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>Cancer specialists</Text>
          {loading ? (
            <ActivityIndicator size="large" color="#7C3AED" />
          ) : failed ? (
            <LoadFailed onRetry={loadData} message="Could not load cancer specialists." />
          ) : oncologists.length === 0 ? (
            <Text style={styles.journeyStartDesc}>Your society has not added a cancer specialist yet.</Text>
          ) : oncologists.map(doc => (
            <View key={doc.id} style={styles.doctorCard}>
              <View style={styles.doctorHeader}>
                <View style={styles.avatarWrap}>
                  <Ionicons name="person" size={22} color="#7C3AED" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.doctorName}>{doc.name}</Text>
                  <Text style={styles.doctorSpec}>{[doc.specialty, doc.clinicName].filter(Boolean).join(" · ")}</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.soRequestBtn} onPress={() => router.push(`/health/doctors/${doc.id}` as any)} activeOpacity={0.85}>
                <Ionicons name="chatbubble-ellipses" size={16} color="#FFFFFF" />
                <Text style={styles.soRequestBtnText}>Book Consultation</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}

      {/* ── Tab: Support ────────────────────────────────────────────────────── */}
      {tab === "support" && (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          <View style={styles.supportHeroBanner}>
            <Text style={styles.supportHeroTitle}>You Are Not Alone</Text>
            <Text style={styles.supportHeroDesc}>These helplines are for people with cancer and their families.</Text>
          </View>
          {CANCER_HELPLINES.map(line => (
            <TouchableOpacity key={line.number} style={styles.supportCard} onPress={() => callNumber(line.number)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Call ${line.name}, ${line.number}`}>
              <View style={[styles.supportIcon, { backgroundColor: "#F5F3FF" }]}>
                <Ionicons name="call" size={22} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.supportTitle}>{line.name}</Text>
                <Text style={styles.supportDesc}>{line.number} · {line.hours}</Text>
              </View>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: "#7C3AED" }]} onPress={() => router.push("/health/doctors" as any)} activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>See all doctors</Text>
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
  headerSub: { color: "#DDD6FE", fontSize: 12, fontFamily: FONTS.regular },

  tabScroll: { flexGrow: 0, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E2E8F0" },
  tabScrollContent: { paddingHorizontal: 12, gap: 0 },
  tab: { paddingHorizontal: 14, paddingVertical: 12 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: "#7C3AED" },
  tabText: { fontSize: 13, fontWeight: "600", color: "#64748B" },
  tabTextActive: { color: "#7C3AED", fontWeight: "700" },

  scrollContent: { padding: 16, gap: 12 },
  sectionLabel: { fontSize: 14, fontWeight: "700", color: "#374151" },


  doctorCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, gap: 10, borderWidth: 1, borderColor: "#E2E8F0", ...SHADOWS.card },
  doctorHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  avatarWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#EDE9FE", justifyContent: "center", alignItems: "center" },
  doctorName: { fontSize: 14, fontWeight: "700", color: "#0F172A" },
  doctorSpec: { fontSize: 12, color: "#64748B", marginTop: 2 },
  doctorHospital: { fontSize: 11, color: "#94A3B8", marginTop: 1 },
  doctorBadges: { flexDirection: "row", gap: 8, alignItems: "center" },
  nextSlot: { fontSize: 12, fontWeight: "600", color: "#7C3AED" },
  doctorFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: "#F1F5F9", paddingTop: 10 },
  feeText: { fontSize: 13, fontWeight: "700", color: "#334155" },
  bookBtn: { backgroundColor: "#7C3AED", paddingHorizontal: 20, paddingVertical: 9, borderRadius: RADIUS.sm },
  bookBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },

  journeyStartCard: { alignItems: "center", gap: 16, paddingVertical: 32, paddingHorizontal: 20 },
  journeyStartTitle: { fontSize: 20, fontWeight: "800", color: "#0F172A", textAlign: "center" },
  journeyStartDesc: { fontSize: 13, color: "#64748B", textAlign: "center", lineHeight: 20 },

  journeyItem: { flexDirection: "row", gap: 14, minHeight: 72 },
  journeyContent: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: RADIUS.md, padding: 12, borderWidth: 1, borderColor: "#E2E8F0", gap: 3, marginBottom: 4 },
  journeyLabel: { fontSize: 13, fontWeight: "700", color: "#1E293B" },
  journeyDetail: { fontSize: 12, color: "#64748B" },


  expertPanelCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, gap: 12, borderWidth: 2, borderColor: "#7C3AED" },
  expertPanelHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  expertPanelIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EDE9FE", justifyContent: "center", alignItems: "center" },
  expertPanelTitle: { fontSize: 14, fontWeight: "800", color: "#4C1D95" },
  expertPanelSub: { fontSize: 11, color: "#6D28D9", marginTop: 2, lineHeight: 16 },
  expertSubmitBtn: { backgroundColor: "#7C3AED", paddingVertical: 12, borderRadius: RADIUS.sm, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  expertSubmitBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  soRequestBtn: { backgroundColor: "#7C3AED", paddingVertical: 10, borderRadius: RADIUS.sm, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  soRequestBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },

  supportHeroBanner: { backgroundColor: "#EDE9FE", borderRadius: RADIUS.squircle, padding: 20, gap: 6, borderWidth: 1, borderColor: "#DDD6FE" },
  supportHeroTitle: { fontSize: 20, fontWeight: "800", color: "#4C1D95", textAlign: "center" },
  supportHeroDesc: { fontSize: 13, color: "#6D28D9", textAlign: "center" },
  supportCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#E2E8F0", ...SHADOWS.card },
  supportIcon: { width: 44, height: 44, borderRadius: 22, justifyContent: "center", alignItems: "center" },
  supportTitle: { fontSize: 14, fontWeight: "700", color: "#1E293B" },
  supportDesc: { fontSize: 12, color: "#64748B", marginTop: 2 },

  primaryBtn: { backgroundColor: "#7C3AED", paddingVertical: 16, borderRadius: 14, alignItems: "center", ...SHADOWS.sm },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
});
