import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { healthService } from "@/services/healthService";
import { ProviderList } from "@/components/health/ProviderList";
import { LoadFailed } from "@/components/common/LoadFailed";
import type { MedicalRecordDto } from "@/types/health";

type ScanType = "xray" | "ultrasound" | "ct" | "mri" | "pet" | "mammogram";
type TabType = "guide" | "centers" | "my";

interface ScanCategory {
  id: ScanType;
  label: string;
  icon: string;
  color: string;
  bg: string;
  duration: string;
  preparation: string;
  contrast?: boolean;
}

interface BodyPart {
  id: string;
  label: string;
  scanTypes: ScanType[];
}

const SCAN_CATEGORIES: ScanCategory[] = [
  { id: "xray", label: "X-Ray", icon: "scan", color: "#0891B2", bg: "#ECFEFF", duration: "10–15 min", preparation: "Take off jewellery and metal objects. Tell the staff if you could be pregnant." },
  { id: "ultrasound", label: "Ultrasound", icon: "radio-button-on", color: "#2563EB", bg: "#EFF6FF", duration: "20–30 min", preparation: "For the abdomen you are often asked to come on an empty stomach. For the pelvis, with a full bladder." },
  { id: "ct", label: "CT Scan", icon: "aperture", color: "#7C3AED", bg: "#F5F3FF", duration: "15–30 min", preparation: "Wear loose clothing. Tell the staff if you could be pregnant. If a contrast dye is used, you may be asked not to eat for some hours before.", contrast: true },
  { id: "mri", label: "MRI", icon: "magnet", color: "#059669", bg: "#ECFDF5", duration: "30–60 min", preparation: "Take off all metal. Tell the staff about any implant or pacemaker, if you are pregnant, or if closed spaces trouble you." },
  { id: "pet", label: "PET-CT", icon: "nuclear", color: "#DC2626", bg: "#FEF2F2", duration: "3–4 hrs", preparation: "You will be asked not to eat for some hours and to avoid hard exercise the day before. If you have diabetes, ask the center about your medicine." },
  { id: "mammogram", label: "Mammography", icon: "woman", color: "#DB2777", bg: "#FDF2F8", duration: "20–30 min", preparation: "Often easiest in the week after a period. Do not use deodorant or powder on the day." },
];

const BODY_PARTS: BodyPart[] = [
  { id: "chest", label: "Chest / Lungs", scanTypes: ["xray", "ct", "pet"] },
  { id: "abdomen", label: "Abdomen", scanTypes: ["ultrasound", "ct", "mri"] },
  { id: "brain", label: "Brain / Head", scanTypes: ["ct", "mri", "pet"] },
  { id: "spine", label: "Spine / Back", scanTypes: ["xray", "mri", "ct"] },
  { id: "knee", label: "Knee / Joint", scanTypes: ["xray", "mri"] },
  { id: "pelvis", label: "Pelvis / Gynaec", scanTypes: ["ultrasound", "mri", "mammogram"] },
  { id: "cardiac", label: "Heart / Cardiac", scanTypes: ["ct", "mri", "pet"] },
  { id: "thyroid", label: "Thyroid / Neck", scanTypes: ["ultrasound", "ct"] },
];

// The vault has no record type for scans: they are saved as lab reports, so the title tells them apart.
const isScan = (r: MedicalRecordDto) =>
  r.type === "LAB_REPORT" && /x-?ray|scan|\b(mri|ct|usg|pet)\b|ultrasound|sonogra|mammo|radiolog|imaging|echo\b/i.test(r.title);

export default function RadiologyScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<TabType>("guide");
  const [selectedScan, setSelectedScan] = useState<ScanType | null>(null);
  const [selectedBodyPart, setSelectedBodyPart] = useState<string | null>(null);
  const [myScans, setMyScans] = useState<MedicalRecordDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const loadScans = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const records = await healthService.getMedicalRecords();
      setMyScans(records.filter(isScan));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScans();
  }, [loadScans]);

  const scanInfo = selectedScan ? SCAN_CATEGORIES.find(s => s.id === selectedScan) : null;

  const bodyPart = BODY_PARTS.find(b => b.id === selectedBodyPart);

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#0F172A", "#1E293B"]} style={styles.header}>
        <View style={styles.headerContent}>
          <Ionicons name="scan" size={22} color="#94A3B8" />
          <View>
            <Text style={styles.headerTitle}>Radiology & Imaging</Text>
            <Text style={styles.headerSub}>X-Ray · Ultrasound · CT · MRI · PET-CT · Mammography</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.tabRow}>
        {(["guide", "centers", "my"] as TabType[]).map(t => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === "guide" ? "Scan Guide" : t === "centers" ? "Centers" : "My Scans"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>

        {/* ── GUIDE TAB ── */}
        {tab === "guide" && (
          <>
            <Text style={styles.sectionTitle}>Types of scan</Text>
            <View style={styles.scanGrid}>
              {SCAN_CATEGORIES.filter(scan => !bodyPart || bodyPart.scanTypes.includes(scan.id)).map(scan => (
                <TouchableOpacity
                  key={scan.id}
                  style={[styles.scanCard, { backgroundColor: scan.bg, borderColor: selectedScan === scan.id ? scan.color : "#E5E7EB" }, selectedScan === scan.id && { borderWidth: 2 }]}
                  onPress={() => setSelectedScan(selectedScan === scan.id ? null : scan.id)}
                >
                  <Ionicons name={scan.icon as any} size={24} color={scan.color} />
                  <Text style={[styles.scanLabel, { color: scan.color }]}>{scan.label}</Text>
                  <Text style={styles.scanDuration}>{scan.duration}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {scanInfo && (
              <View style={[styles.prepCard, { borderLeftColor: scanInfo.color }]}>
                <Text style={styles.prepTitle}>Preparation — {scanInfo.label}</Text>
                <Text style={styles.prepText}>{scanInfo.preparation}</Text>
                {scanInfo.contrast && (
                  <View style={styles.contrastAlert}>
                    <Ionicons name="warning" size={13} color="#D97706" />
                    <Text style={styles.contrastText}>Some scans use a contrast dye. Tell the doctor about any kidney problem or allergy.</Text>
                  </View>
                )}
              </View>
            )}

            <Text style={styles.sectionTitle}>Scans by body part</Text>
            <View style={styles.bodyGrid}>
              {BODY_PARTS.filter(b => !selectedScan || b.scanTypes.includes(selectedScan)).map(b => (
                <TouchableOpacity
                  key={b.id}
                  style={[styles.bodyChip, selectedBodyPart === b.id && styles.bodyChipActive]}
                  onPress={() => setSelectedBodyPart(selectedBodyPart === b.id ? null : b.id)}
                >
                  <Text style={[styles.bodyChipText, selectedBodyPart === b.id && styles.bodyChipTextActive]}>{b.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.prepText}>Your doctor decides which scan you need. Follow the center&apos;s own instructions if they are different. Scans can&apos;t be booked in the app yet, so please call the center.</Text>
          </>
        )}

        {/* ── CENTERS TAB ── */}
        {tab === "centers" && (
          <ProviderList
            category="DIAGNOSTIC_CENTER"
            what="scan centers"
            emptyTitle="No scan centers added yet"
            emptyText="Your society has not added any scan centers."
          />
        )}

        {/* ── MY SCANS TAB ── */}
        {tab === "my" && (
          loading ? (
            <ActivityIndicator size="large" color="#0D9488" style={{ marginTop: 24 }} />
          ) : failed ? (
            <LoadFailed onRetry={loadScans} message="Could not load scan reports." />
          ) : myScans.length === 0 ? (
            <View style={styles.centerCard}>
              <Text style={styles.centerName}>No scan reports yet</Text>
              <Text style={styles.centerAddress}>Scan reports you add to Health Vault appear here.</Text>
            </View>
          ) : myScans.map(scan => (
            <View key={scan.id} style={styles.myScanCard}>
              <View style={styles.myScanTopRow}>
                <View style={styles.myScanTypeBox}>
                  <Text style={styles.myScanType}>Scan</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.myScanBody}>{scan.title}</Text>
                  <Text style={styles.myScanCenter}>{scan.doctorOrLabName}</Text>
                </View>
                <View style={styles.myScanReady}>
                  <Text style={styles.myScanReadyText}>In Vault</Text>
                </View>
              </View>
              <View style={styles.myScanFooter}>
                <Text style={styles.myScanDate}>{scan.date}</Text>
                <TouchableOpacity
                  style={styles.viewReportBtn}
                  onPress={() => router.push("/health/records" as any)}
                >
                  <Ionicons name="document-text" size={13} color="#0D9488" />
                  <Text style={styles.viewReportText}>Open in Health Vault</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14 },
  headerContent: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerTitle: { color: "#F1F5F9", fontSize: 18, fontWeight: "800" },
  headerSub: { color: "#94A3B8", fontSize: 11, marginTop: 2 },
  tabRow: { flexDirection: "row", backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E2E8F0" },
  tab: { flex: 1, paddingVertical: 12, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: { borderBottomColor: "#0F172A" },
  tabText: { fontSize: 12, fontWeight: "600", color: "#64748B" },
  tabTextActive: { color: "#0F172A", fontWeight: "700" },
  scroll: { flex: 1 },
  scrollContent: { padding: 14, gap: 14, paddingBottom: 40 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: "#111827" },
  scanGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  scanCard: { width: "30%", borderRadius: 12, padding: 12, borderWidth: 1, alignItems: "center", gap: 4 },
  scanLabel: { fontSize: 11, fontWeight: "700", textAlign: "center" },
  scanDuration: { fontSize: 9, color: "#9CA3AF" },
  prepCard: { backgroundColor: "#FFFFFF", borderRadius: 12, padding: 14, borderLeftWidth: 4, borderWidth: 1, borderColor: "#E5E7EB", gap: 6 },
  prepTitle: { fontSize: 13, fontWeight: "700", color: "#111827" },
  prepText: { fontSize: 12, color: "#4B5563", lineHeight: 17 },
  contrastAlert: { flexDirection: "row", alignItems: "flex-start", gap: 6, backgroundColor: "#FFFBEB", padding: 8, borderRadius: 8 },
  contrastText: { fontSize: 11, color: "#92400E", flex: 1 },
  bodyGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  bodyChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#FFFFFF" },
  bodyChipActive: { backgroundColor: "#0F172A", borderColor: "#0F172A" },
  bodyChipText: { fontSize: 12, fontWeight: "600", color: "#374151" },
  bodyChipTextActive: { color: "#FFFFFF" },
  centerCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#E5E7EB", gap: 8 },
  centerName: { fontSize: 14, fontWeight: "700", color: "#111827" },
  centerAddress: { fontSize: 11, color: "#6B7280", marginTop: 2 },
  myScanCard: { backgroundColor: "#FFFFFF", padding: 14, borderRadius: 14, borderWidth: 1, borderColor: "#E5E7EB", gap: 10 },
  myScanTopRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  myScanTypeBox: { backgroundColor: "#1E293B", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  myScanType: { color: "#FFFFFF", fontWeight: "700", fontSize: 11 },
  myScanBody: { fontSize: 14, fontWeight: "700", color: "#111827" },
  myScanCenter: { fontSize: 11, color: "#6B7280", marginTop: 2 },
  myScanReady: { backgroundColor: "#DCFCE7", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  myScanReadyText: { fontSize: 10, fontWeight: "700", color: "#166534" },
  myScanFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: "#F3F4F6", paddingTop: 8 },
  myScanDate: { fontSize: 12, color: "#6B7280" },
  viewReportBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  viewReportText: { fontSize: 12, fontWeight: "700", color: "#0D9488" },
});
