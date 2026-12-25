import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { healthIntelligenceService } from "@/services/healthIntelligenceService";
import { healthService } from "@/services/healthService";
import type {
  BiomarkerObservationDto,
  BiomarkerTrendDto,
  CompareReportsResponseDto,
  ExtractedMeasurementDto,
  FamilyMemberDto,
  HealthConsentGrantDto,
  HealthOverviewDto,
  MedicationSupplementDto,
  ReportExtractionDto,
} from "@/types/health";

type TabId = "overview" | "biomarkers" | "ingest" | "meds" | "privacy";

const CONSENT_SCOPES = ["LAB_REPORTS", "BIOMARKERS", "PRESCRIPTIONS", "MEDICATIONS"] as const;

export default function HealthIntelligenceScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [family, setFamily] = useState<FamilyMemberDto[]>([]);
  const [patientId, setPatientId] = useState<string>("");
  const [overview, setOverview] = useState<HealthOverviewDto | null>(null);
  const [observations, setObservations] = useState<BiomarkerObservationDto[]>([]);
  const [selectedTrend, setSelectedTrend] = useState<BiomarkerTrendDto | null>(null);
  const [medications, setMedications] = useState<MedicationSupplementDto[]>([]);
  const [consents, setConsents] = useState<HealthConsentGrantDto[]>([]);

  // Report ingestion state
  const [labName, setLabName] = useState("");
  const [rawText, setRawText] = useState("");
  const [extraction, setExtraction] = useState<ReportExtractionDto | null>(null);
  const [measurements, setMeasurements] = useState<ExtractedMeasurementDto[]>([]);
  const [baselineDate, setBaselineDate] = useState("");
  const [comparisonDate, setComparisonDate] = useState("");
  const [comparison, setComparison] = useState<CompareReportsResponseDto | null>(null);

  // Medication form
  const [medType, setMedType] = useState<"MEDICATION" | "SUPPLEMENT">("SUPPLEMENT");
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medFrequency, setMedFrequency] = useState("");

  // Consent form
  const [granteeName, setGranteeName] = useState("");
  const [granteeRole, setGranteeRole] = useState("DOCTOR");
  const [grantPurpose, setGrantPurpose] = useState("Consultation and follow-up");
  const [grantScopes, setGrantScopes] = useState<string[]>(["LAB_REPORTS", "BIOMARKERS"]);

  const loadAll = useCallback(async (targetPid?: string) => {
    setLoading(true);
    try {
      const ov = await healthIntelligenceService.getOverview(targetPid || undefined);
      setOverview(ov);
      const pid = targetPid || ov.patientId;
      setPatientId(pid);
      const [fam, obs, meds, grants] = await Promise.all([
        healthService.getFamilyMembers().catch(() => [] as FamilyMemberDto[]),
        healthIntelligenceService.getObservations(pid).catch(() => [] as BiomarkerObservationDto[]),
        healthIntelligenceService.listMedications(pid).catch(() => [] as MedicationSupplementDto[]),
        healthIntelligenceService.listConsents(pid).catch(() => [] as HealthConsentGrantDto[]),
      ]);
      setFamily(fam);
      setObservations(obs);
      setMedications(meds);
      setConsents(grants);
      if (obs.length > 0) {
        healthIntelligenceService
          .getBiomarkerTrend(pid, obs[0].biomarkerCode)
          .then(setSelectedTrend)
          .catch(() => {});
      }
    } catch (err) {
      Alert.alert("Could not load Health Intelligence", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleExtract = async () => {
    if (!patientId || !rawText.trim()) return;
    setBusy(true);
    try {
      const res = await healthIntelligenceService.extractReportText({
        patientId,
        labName: labName.trim() || undefined,
        rawText: rawText.trim(),
      });
      setExtraction(res);
      setMeasurements(res.extractedMeasurements);
    } catch (err) {
      Alert.alert("Extraction failed", err instanceof Error ? err.message : "Could not parse report.");
    } finally {
      setBusy(false);
    }
  };

  const handlePickDocument = async () => {
    if (!patientId) return;
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "text/csv", "text/plain", "image/*"],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      setBusy(true);
      const res = await healthIntelligenceService.uploadAndExtractReport({
        patientId,
        uri: asset.uri,
        name: asset.name || "lab-report.pdf",
        mimeType: asset.mimeType || undefined,
        labName: labName.trim() || undefined,
      });
      setExtraction(res);
      setMeasurements(res.extractedMeasurements);
    } catch (err) {
      Alert.alert("File upload failed", err instanceof Error ? err.message : "Could not extract file.");
    } finally {
      setBusy(false);
    }
  };

  const handleCompareReports = async () => {
    if (!patientId || !baselineDate || !comparisonDate) return;
    setBusy(true);
    try {
      const res = await healthIntelligenceService.compareReports(patientId, baselineDate, comparisonDate);
      setComparison(res);
    } catch (err) {
      Alert.alert("Comparison failed", err instanceof Error ? err.message : "Unable to compare selected dates.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyExtraction = async () => {
    if (!extraction) return;
    setBusy(true);
    try {
      await healthIntelligenceService.verifyExtraction(extraction.extractionUuid, {
        labName: extraction.labName ?? (labName.trim() || undefined),
        reportDate: extraction.reportDate ?? undefined,
        createMedicalRecordIfAbsent: true,
        measurements,
      });
      setExtraction(null);
      setMeasurements([]);
      setRawText("");
      await loadAll(patientId);
      setTab("biomarkers");
      Alert.alert("Saved", "Verified biomarker measurements saved.");
    } catch (err) {
      Alert.alert("Save failed", err instanceof Error ? err.message : "Could not verify measurements.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddMedication = async () => {
    if (!patientId || !medName.trim()) return;
    setBusy(true);
    try {
      await healthIntelligenceService.addMedication({
        patientId,
        itemType: medType,
        name: medName.trim(),
        dosage: medDosage.trim() || undefined,
        frequency: medFrequency.trim() || undefined,
      });
      setMedName("");
      setMedDosage("");
      setMedFrequency("");
      await loadAll(patientId);
    } catch (err) {
      Alert.alert("Failed", err instanceof Error ? err.message : "Could not add item.");
    } finally {
      setBusy(false);
    }
  };

  const handleGrantConsent = async () => {
    if (!patientId || !granteeName.trim() || grantScopes.length === 0) return;
    setBusy(true);
    try {
      await healthIntelligenceService.grantConsent({
        patientId,
        granteeName: granteeName.trim(),
        granteeRole,
        allowedScopes: grantScopes,
        purpose: grantPurpose.trim(),
        durationDays: 30,
      });
      setGranteeName("");
      await loadAll(patientId);
      Alert.alert("Consent granted", "Time-bound record sharing enabled.");
    } catch (err) {
      Alert.alert("Failed", err instanceof Error ? err.message : "Could not grant consent.");
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    if (!patientId) return;
    setBusy(true);
    try {
      const bundle = await healthIntelligenceService.exportSummary(patientId);
      await Share.share({
        title: `Mana Health Summary (${bundle.patientName})`,
        message: JSON.stringify(bundle, null, 2),
      });
    } catch (err) {
      Alert.alert("Export failed", err instanceof Error ? err.message : "Unable to export summary.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Health Intelligence</Text>
        <View style={styles.topActions}>
          <TouchableOpacity style={styles.pillBtn} onPress={handleExport} disabled={busy || !patientId}>
            <Ionicons name="download-outline" size={14} color="#0F766E" />
            <Text style={styles.pillBtnText}>Export</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.pillBtn} onPress={() => router.push("/health/ai-assistant")}>
            <Ionicons name="sparkles" size={14} color="#0F766E" />
            <Text style={styles.pillBtnText}>AI Assistant</Text>
          </TouchableOpacity>
        </View>
      </View>

      {family.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.profileScroll} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
          {family.map((f) => (
            <TouchableOpacity
              key={f.id}
              style={[styles.chip, patientId === f.id && styles.chipActive]}
              onPress={() => loadAll(f.id)}
            >
              <Text style={[styles.chipText, patientId === f.id && styles.chipTextActive]}>{f.fullName}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
        {([
          ["overview", "Overview"],
          ["biomarkers", "Biomarkers"],
          ["ingest", "Report Extract"],
          ["meds", "Meds & Supps"],
          ["privacy", "Sharing"],
        ] as Array<[TabId, string]>).map(([id, label]) => (
          <TouchableOpacity key={id} style={[styles.tabBtn, tab === id && styles.tabBtnActive]} onPress={() => setTab(id)}>
            <Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#0D9488" /></View>
      ) : (
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          {tab === "overview" && overview && (
            <>
              <View style={styles.statsGrid}>
                <View style={styles.statBox}><Text style={styles.statNum}>{overview.recordsCount}</Text><Text style={styles.statLbl}>Records</Text></View>
                <View style={styles.statBox}><Text style={styles.statNum}>{overview.biomarkersTrackedCount}</Text><Text style={styles.statLbl}>Biomarkers</Text></View>
                <View style={styles.statBox}><Text style={styles.statNum}>{overview.activeMedicationsCount}</Text><Text style={styles.statLbl}>Meds/Supps</Text></View>
                <View style={styles.statBox}><Text style={styles.statNum}>{overview.activeConsentsCount}</Text><Text style={styles.statLbl}>Shares</Text></View>
              </View>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Recent Verified Measurements</Text>
                {overview.recentMeasurements.length === 0 ? (
                  <Text style={styles.muted}>No biomarker readings yet. Extract a lab report to get started.</Text>
                ) : (
                  overview.recentMeasurements.map((m) => (
                    <TouchableOpacity
                      key={m.observationUuid}
                      style={styles.row}
                      onPress={() => {
                        healthIntelligenceService.getBiomarkerTrend(patientId, m.biomarkerCode).then(setSelectedTrend).catch(() => {});
                        setTab("biomarkers");
                      }}
                    >
                      <View>
                        <Text style={styles.rowTitle}>{m.biomarkerName}</Text>
                        <Text style={styles.muted}>{m.observedDate} · {m.statusFlag}</Text>
                      </View>
                      <Text style={styles.rowVal}>{m.numericValue} {m.unit}</Text>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </>
          )}

          {tab === "biomarkers" && (
            <>
              {selectedTrend && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{selectedTrend.definition.name} ({selectedTrend.trendDirection})</Text>
                  <Text style={styles.bodyText}>{selectedTrend.trendExplanation}</Text>
                  {selectedTrend.points.length >= 2 && (
                    <View style={{ gap: 4 }}>
                      {selectedTrend.points.slice(-5).map((pt) => {
                        const maxVal = Math.max(...selectedTrend.points.map((x) => Math.abs(x.numericValue)), 1);
                        const pct = Math.max(8, Math.round((Math.abs(pt.numericValue) / maxVal) * 100));
                        return (
                          <View key={pt.observationUuid} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <Text style={[styles.muted, { width: 78 }]}>{pt.observedDate}</Text>
                            <View style={{ flex: 1, height: 8, backgroundColor: "#E2E8F0", borderRadius: 4 }}>
                              <View style={{ width: `${pct}%`, height: 8, backgroundColor: "#0D9488", borderRadius: 4 }} />
                            </View>
                            <Text style={[styles.muted, { width: 72, textAlign: "right" }]}>{pt.numericValue} {pt.unit}</Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                  {selectedTrend.definition.referenceRanges.map((r, i) => (
                    <Text key={i} style={styles.muted}>Ref ({r.rangeTier}): {r.lowValue ?? "–"}–{r.highValue ?? "–"} {r.unit} · {r.sourceName}</Text>
                  ))}
                </View>
              )}
              {observations.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Compare Two Report Dates</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {Array.from(new Set(observations.map((o) => o.observedDate))).sort().reverse().map((d) => (
                      <TouchableOpacity
                        key={`b-${d}`}
                        style={[styles.chip, baselineDate === d && styles.chipActive]}
                        onPress={() => setBaselineDate(d)}
                      >
                        <Text style={[styles.chipText, baselineDate === d && styles.chipTextActive]}>Base: {d}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {Array.from(new Set(observations.map((o) => o.observedDate))).sort().reverse().map((d) => (
                      <TouchableOpacity
                        key={`c-${d}`}
                        style={[styles.chip, comparisonDate === d && styles.chipActive]}
                        onPress={() => setComparisonDate(d)}
                      >
                        <Text style={[styles.chipText, comparisonDate === d && styles.chipTextActive]}>New: {d}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <TouchableOpacity style={styles.primaryBtn} onPress={handleCompareReports} disabled={busy || !baselineDate || !comparisonDate}>
                    <Text style={styles.primaryBtnText}>Compare Reports</Text>
                  </TouchableOpacity>
                  {comparison && comparison.rows.map((r) => (
                    <View key={r.biomarkerCode} style={styles.row}>
                      <Text style={styles.rowTitle}>{r.biomarkerName}</Text>
                      <Text style={styles.muted}>{r.baselineValue ?? "—"} → {r.comparisonValue ?? "—"} {r.unit}</Text>
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>All Verified Measurements ({observations.length})</Text>
                {observations.map((o) => (
                  <TouchableOpacity
                    key={o.observationUuid}
                    style={styles.row}
                    onPress={() => healthIntelligenceService.getBiomarkerTrend(patientId, o.biomarkerCode).then(setSelectedTrend).catch(() => {})}
                  >
                    <View>
                      <Text style={styles.rowTitle}>{o.biomarkerName}</Text>
                      <Text style={styles.muted}>{o.observedDate} · {o.statusFlag}</Text>
                    </View>
                    <Text style={styles.rowVal}>{o.numericValue} {o.unit}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {tab === "ingest" && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Extract & Verify Lab Report</Text>
              <TextInput style={styles.input} placeholder="Lab name (optional)" value={labName} onChangeText={setLabName} />
              <TouchableOpacity style={[styles.pillBtn, { justifyContent: "center", paddingVertical: 10 }]} onPress={handlePickDocument} disabled={busy}>
                <Ionicons name="document-attach-outline" size={16} color="#0F766E" />
                <Text style={styles.pillBtnText}>Pick PDF / CSV / Report File</Text>
              </TouchableOpacity>
              <TextInput
                style={[styles.input, { minHeight: 90, textAlignVertical: "top" }]}
                multiline
                placeholder="Paste lab text or CSV (e.g. HbA1c: 5.6 % (4.0 - 5.6))"
                value={rawText}
                onChangeText={setRawText}
              />
              <TouchableOpacity style={styles.primaryBtn} onPress={handleExtract} disabled={busy || !rawText.trim()}>
                <Text style={styles.primaryBtnText}>Extract Measurements</Text>
              </TouchableOpacity>

              {extraction && (
                <View style={{ marginTop: 12, gap: 8 }}>
                  <Text style={styles.cardTitle}>Review Extracted Values ({measurements.length})</Text>
                  {measurements.map((m, idx) => (
                    <View key={idx} style={styles.row}>
                      <Text style={styles.rowTitle}>{m.biomarkerName}</Text>
                      <Text style={styles.rowVal}>{m.numericValue} {m.unit} ({m.confidence})</Text>
                    </View>
                  ))}
                  <TouchableOpacity style={styles.primaryBtn} onPress={handleVerifyExtraction} disabled={busy || measurements.length === 0}>
                    <Text style={styles.primaryBtnText}>Confirm & Save Biomarkers</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {tab === "meds" && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Medicines & Supplements ({medications.length})</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(["SUPPLEMENT", "MEDICATION"] as const).map((t) => (
                  <TouchableOpacity key={t} style={[styles.chip, medType === t && styles.chipActive]} onPress={() => setMedType(t)}>
                    <Text style={[styles.chipText, medType === t && styles.chipTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput style={styles.input} placeholder="Name (e.g. Vitamin D3)" value={medName} onChangeText={setMedName} />
              <TextInput style={styles.input} placeholder="Dosage (e.g. 2000 IU)" value={medDosage} onChangeText={setMedDosage} />
              <TextInput style={styles.input} placeholder="Frequency (e.g. Daily)" value={medFrequency} onChangeText={setMedFrequency} />
              <TouchableOpacity style={styles.primaryBtn} onPress={handleAddMedication} disabled={busy || !medName.trim()}>
                <Text style={styles.primaryBtnText}>Add Item</Text>
              </TouchableOpacity>
              {medications.map((m) => (
                <View key={m.itemUuid} style={styles.row}>
                  <View>
                    <Text style={styles.rowTitle}>{m.name} ({m.itemType})</Text>
                    <Text style={styles.muted}>{[m.dosage, m.frequency].filter(Boolean).join(" · ") || m.startDate}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => healthIntelligenceService.setMedicationActive(m.itemUuid, !m.isActive).then(() => loadAll(patientId))}
                  >
                    <Text style={styles.linkText}>{m.isActive ? "Pause" : "Resume"}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {tab === "privacy" && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Consent & Sharing ({consents.length})</Text>
              <TextInput style={styles.input} placeholder="Recipient name (e.g. Dr. Mehta)" value={granteeName} onChangeText={setGranteeName} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {(["DOCTOR", "HOSPITAL", "LAB", "CAREGIVER"] as const).map((r) => (
                  <TouchableOpacity key={r} style={[styles.chip, granteeRole === r && styles.chipActive]} onPress={() => setGranteeRole(r)}>
                    <Text style={[styles.chipText, granteeRole === r && styles.chipTextActive]}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput style={styles.input} placeholder="Purpose" value={grantPurpose} onChangeText={setGrantPurpose} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {CONSENT_SCOPES.map((s) => {
                  const on = grantScopes.includes(s);
                  return (
                    <TouchableOpacity
                      key={s}
                      style={[styles.chip, on && styles.chipActive]}
                      onPress={() => setGrantScopes((prev) => (on ? prev.filter((x) => x !== s) : [...prev, s]))}
                    >
                      <Text style={[styles.chipText, on && styles.chipTextActive]}>{s}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleGrantConsent} disabled={busy || !granteeName.trim()}>
                <Text style={styles.primaryBtnText}>Grant 30-Day Consent</Text>
              </TouchableOpacity>
              {consents.map((c) => (
                <View key={c.grantUuid} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{c.granteeName} ({c.granteeRole})</Text>
                    <Text style={styles.muted}>{c.allowedScopes.join(", ")} · {c.purpose}</Text>
                  </View>
                  {!c.revoked && (
                    <TouchableOpacity onPress={() => healthIntelligenceService.revokeConsent(c.grantUuid).then(() => loadAll(patientId))}>
                      <Text style={{ color: "#DC2626", fontWeight: "700", fontSize: 12 }}>Revoke</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E2E8F0" },
  title: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  topActions: { flexDirection: "row", gap: 8 },
  pillBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#F0FDFA", borderWidth: 1, borderColor: "#99F6E4", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  pillBtnText: { fontSize: 12, fontWeight: "700", color: "#0F766E" },
  profileScroll: { maxHeight: 46, paddingVertical: 6 },
  tabScroll: { maxHeight: 48, paddingVertical: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: "#E2E8F0" },
  chipActive: { backgroundColor: "#0D9488" },
  chipText: { fontSize: 11, fontWeight: "600", color: "#334155" },
  chipTextActive: { color: "#FFFFFF" },
  tabBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#CBD5E1" },
  tabBtnActive: { backgroundColor: "#0F766E", borderColor: "#0F766E" },
  tabText: { fontSize: 12, fontWeight: "700", color: "#475569" },
  tabTextActive: { color: "#FFFFFF" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  body: { flex: 1 },
  bodyContent: { padding: 14, gap: 12, paddingBottom: 32 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statBox: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#E2E8F0" },
  statNum: { fontSize: 20, fontWeight: "800", color: "#0F766E" },
  statLbl: { fontSize: 12, color: "#64748B", marginTop: 2 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#E2E8F0", gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  bodyText: { fontSize: 13, color: "#334155", lineHeight: 19 },
  muted: { fontSize: 12, color: "#64748B" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#F1F5F9" },
  rowTitle: { fontSize: 13, fontWeight: "700", color: "#0F172A" },
  rowVal: { fontSize: 13, fontWeight: "800", color: "#0F766E" },
  input: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, backgroundColor: "#F8FAFC" },
  primaryBtn: { backgroundColor: "#0D9488", borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  primaryBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  linkText: { color: "#0D9488", fontSize: 12, fontWeight: "700" },
});
