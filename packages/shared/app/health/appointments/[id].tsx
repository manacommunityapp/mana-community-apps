import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { appointmentStatusLabel, consultationModeLabel, healthService } from "@/services/healthService";
import { LoadFailed } from "@/components/common/LoadFailed";
import { HealthAppointmentDto, CareJourneyDto } from "@/types/health";

export default function AppointmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [appointment, setAppointment] = useState<HealthAppointmentDto | null>(null);
  const [journey, setJourney] = useState<CareJourneyDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const loadData = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setFailed(false);
    try {
      const [appts, journeys] = await Promise.all([
        healthService.getAppointments(),
        healthService.getCareJourneys().catch(() => [] as CareJourneyDto[]),
      ]);
      const found = appts.find(a => a.id === id) ?? null;
      setAppointment(found);
      const matched = journeys.find(j => j.appointmentId === id || j.id === id) ?? null;
      setJourney(matched);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCancel = () => {
    Alert.alert(
      "Cancel Appointment",
      "Are you sure you want to cancel this appointment?",
      [
        { text: "No", style: "cancel" },
        {
          text: "Yes, Cancel",
          style: "destructive",
          onPress: async () => {
            if (!appointment) return;
            try {
              await healthService.cancelAppointment(appointment.id, "Cancelled by the resident");
            } catch (err) {
              Alert.alert("Not cancelled", (err as Error).message);
            }
            await loadData();
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }
  if (failed) {
    return <LoadFailed onRetry={loadData} message="Could not load appointment details." />;
  }
  if (!appointment) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center", padding: 24 }]}>
        <Text style={{ fontSize: 15, fontWeight: "700", color: "#334155" }}>Appointment not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Status Card */}
        <View style={styles.card}>
          <View style={styles.statusRow}>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>{appointmentStatusLabel(appointment.status)}</Text>
            </View>
            <Text style={styles.modeText}>{consultationModeLabel(appointment.mode)}</Text>
          </View>
          <Text style={styles.docName}>{appointment.doctorName}</Text>
          <Text style={styles.docSpec}>{appointment.doctorSpecialty}</Text>
          <View style={styles.infoRow}>
            <Text style={styles.label}>Patient:</Text>
            <Text style={styles.val}>{appointment.patientName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.label}>Slot:</Text>
            <Text style={styles.val}>{appointment.slotTime}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.label}>Fee:</Text>
            <Text style={styles.val}>₹{appointment.fee}{appointment.paid ? " paid" : ", pay the doctor"}</Text>
          </View>
          {!!appointment.note && <Text style={styles.docSpec}>{appointment.note}</Text>}
          {!!appointment.cancellationReason && <Text style={styles.docSpec}>{appointment.cancellationReason}</Text>}
        </View>

        {/* 6-Stage Care Journey Lifecycle */}
        {journey && (
          <View style={styles.card}>
            <View style={styles.journeyHeaderRow}>
              <View>
                <Text style={styles.cardTitle}>🔄 Continuous Care Journey</Text>
                <Text style={styles.journeySubtitle}>Connected 6-stage healthcare cycle</Text>
              </View>
              <View style={styles.activeTag}>
                <Text style={styles.activeTagText}>Active</Text>
              </View>
            </View>

            {/* Stepper horizontal/grid */}
            <View style={styles.stepperContainer}>
              {[
                { stage: "APPOINTMENT_BOOKED", label: "1. Booked", done: true, icon: "calendar" },
                { stage: "CONSULTATION_COMPLETED", label: "2. Consult", done: appointment.status === "COMPLETED", icon: "medkit" },
                { stage: "PRESCRIPTION_ISSUED", label: "3. Prescription", done: !!journey.prescriptionId, icon: "document-text" },
                { stage: "LAB_TEST_ORDERED", label: "4. Lab Test", done: !!journey.labPackageName, icon: "flask" },
                { stage: "RESULTS_READY", label: "5. Results", done: journey.resultsAvailable, icon: "analytics" },
                { stage: "FOLLOW_UP_SCHEDULED", label: "6. Follow-up", done: journey.clinicianRecommendedFollowUp?.status === "BOOKED", icon: "notifications" }
              ].map((step, idx) => (
                <View key={idx} style={[styles.stepChip, step.done ? styles.stepChipDone : styles.stepChipPending]}>
                  <Ionicons name={step.icon as any} size={14} color={step.done ? "#0F766E" : "#9CA3AF"} />
                  <Text style={[styles.stepText, step.done ? styles.stepTextDone : styles.stepTextPending]}>
                    {step.label}
                  </Text>
                  {step.done && <Ionicons name="checkmark-circle" size={12} color="#0D9488" />}
                </View>
              ))}
            </View>

            {/* Prescription summary if present */}
            {journey.prescriptionSummary && (
              <View style={styles.journeyDetailBox}>
                <Text style={styles.journeyDetailHeading}>💊 Active Prescription:</Text>
                <Text style={styles.journeyDetailText}>{journey.prescriptionSummary}</Text>
              </View>
            )}

            {/* Diagnostic Lab Status */}
            {journey.labPackageName && (
              <View style={[styles.journeyDetailBox, { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0" }]}>
                <Text style={[styles.journeyDetailHeading, { color: "#166534" }]}>🧪 Diagnostic Tests:</Text>
                <Text style={[styles.journeyDetailText, { color: "#14532D" }]}>
                  {journey.labPackageName} • {journey.resultsAvailable ? "Results are in Health Vault" : "Waiting for results"}
                </Text>
              </View>
            )}

            {/* Clinician-Decided Follow-up Decision Guardrail */}
            {journey.clinicianRecommendedFollowUp && (
              <View style={styles.clinicianDecisionBox}>
                <View style={styles.clinicianHeaderRow}>
                  <Ionicons name="shield-checkmark" size={16} color="#4338CA" />
                  <Text style={styles.clinicianTitle}>Clinician Follow-up Decision</Text>
                </View>
                <Text style={styles.clinicianAdvice}>
                  "{journey.clinicianRecommendedFollowUp.instructions}"
                </Text>
                <View style={styles.clinicianFooterRow}>
                  <Text style={styles.clinicianDateText}>
                    Target Review: <Text style={{ fontWeight: "700" }}>{journey.clinicianRecommendedFollowUp.dueDate}</Text>
                  </Text>
                  <View style={[
                    styles.followUpBadge,
                    journey.clinicianRecommendedFollowUp.status === "BOOKED" ? styles.followUpBooked : styles.followUpPending
                  ]}>
                    <Text style={[
                      styles.followUpBadgeText,
                      journey.clinicianRecommendedFollowUp.status === "BOOKED" ? { color: "#166534" } : { color: "#92400E" }
                    ]}>
                      {journey.clinicianRecommendedFollowUp.status}
                    </Text>
                  </View>
                </View>
                {journey.clinicianRecommendedFollowUp.status !== "BOOKED" && (
                  <TouchableOpacity
                    style={styles.scheduleFollowUpBtn}
                    onPress={() => router.push({
                      pathname: "/health/appointments/book",
                      params: { doctorId: appointment?.doctorId ?? "" }
                    } as any)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="calendar" size={14} color="#FFFFFF" />
                    <Text style={styles.scheduleFollowUpText}>Schedule Follow-up Appointment</Text>
                  </TouchableOpacity>
                )}
                <Text style={styles.clinicalGuardrailNote}>
                  🛡️ Safe Care Policy: Diagnostic tests are never auto-diagnosed. Follow-ups are directed strictly by clinician recommendations.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Second Opinion */}
        {appointment.status === "COMPLETED" && (
          <View style={styles.card}>
            <View style={styles.soHeaderRow}>
              <View style={styles.soIconWrap}>
                <Ionicons name="chatbubbles" size={18} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Get a Second Opinion</Text>
                <Text style={styles.soSubText}>Not sure about your diagnosis? Book a visit with another doctor.</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.soBtn}
              onPress={() => router.push("/health/doctors" as any)}
              activeOpacity={0.85}
            >
              <Ionicons name="people" size={16} color="#FFFFFF" />
              <Text style={styles.soBtnText}>See other doctors</Text>
            </TouchableOpacity>
          </View>
        )}

        {(appointment.status === "REQUESTED" || appointment.status === "CONFIRMED") && (
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
            <Text style={styles.cancelBtnText}>Cancel Appointment</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14 },
  card: { backgroundColor: "#FFFFFF", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#E5E7EB", gap: 10 },
  statusRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statusBadge: { backgroundColor: "#DCFCE7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { color: "#15803D", fontWeight: "bold", fontSize: 12 },
  modeText: { color: "#0D9488", fontWeight: "bold", fontSize: 12 },
  docName: { fontSize: 18, fontWeight: "bold", color: "#111827" },
  docSpec: { fontSize: 13, color: "#6B7280" },
  infoRow: { flexDirection: "row", justifyContent: "space-between" },
  label: { fontSize: 13, color: "#6B7280" },
  val: { fontSize: 13, fontWeight: "600", color: "#111827" },
  cardTitle: { fontSize: 15, fontWeight: "bold", color: "#111827" },
  cancelBtn: { backgroundColor: "#FEE2E2", padding: 12, borderRadius: 12, alignItems: "center" },
  cancelBtnText: { color: "#DC2626", fontWeight: "bold", fontSize: 13 },
  journeyHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  journeySubtitle: { fontSize: 11, color: "#6B7280", marginTop: 2 },
  activeTag: { backgroundColor: "#CCFBF1", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  activeTagText: { fontSize: 10, fontWeight: "700", color: "#0F766E" },
  stepperContainer: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 4 },
  stepChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  stepChipDone: { backgroundColor: "#F0FDFA", borderColor: "#99F6E4" },
  stepChipPending: { backgroundColor: "#F9FAFB", borderColor: "#E5E7EB" },
  stepText: { fontSize: 11, fontWeight: "600" },
  stepTextDone: { color: "#115E59" },
  stepTextPending: { color: "#9CA3AF" },
  journeyDetailBox: { backgroundColor: "#F8FAFC", padding: 10, borderRadius: 10, borderWidth: 1, borderColor: "#E2E8F0", gap: 2 },
  journeyDetailHeading: { fontSize: 11, fontWeight: "700", color: "#334155" },
  journeyDetailText: { fontSize: 12, color: "#1E293B" },
  clinicianDecisionBox: { backgroundColor: "#EEF2FF", padding: 12, borderRadius: 12, borderWidth: 1, borderColor: "#C7D2FE", gap: 6 },
  clinicianHeaderRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  clinicianTitle: { fontSize: 12, fontWeight: "700", color: "#3730A3" },
  clinicianAdvice: { fontSize: 12, color: "#312E81", fontStyle: "italic" },
  clinicianFooterRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 2 },
  clinicianDateText: { fontSize: 11, color: "#4338CA" },
  followUpBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  followUpBooked: { backgroundColor: "#DCFCE7" },
  followUpPending: { backgroundColor: "#FEF3C7" },
  followUpBadgeText: { fontSize: 10, fontWeight: "700" },
  clinicalGuardrailNote: { fontSize: 10, color: "#475569", marginTop: 2 },
  scheduleFollowUpBtn: { backgroundColor: "#4338CA", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10, marginTop: 4 },
  scheduleFollowUpText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },

  // Second Opinion
  soHeaderRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  soIconWrap: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#EDE9FE", justifyContent: "center", alignItems: "center" },
  soSubText: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  soBtn: { backgroundColor: "#7C3AED", paddingVertical: 12, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  soBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },

  // Appointment Reminders
});