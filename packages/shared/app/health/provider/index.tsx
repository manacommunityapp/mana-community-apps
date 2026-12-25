import React, { useState } from "react";
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoadFailed } from "@/components/common/LoadFailed";
import { healthIntelligenceService } from "@/services/healthIntelligenceService";
import { appointmentStatusLabel, consultationModeLabel, healthService } from "@/services/healthService";
import type { HealthAppointmentDto, SharedPatientRecordsDto } from "@/types/health";

const QUERY_KEY = ["doctor-appointments"];
type NextStatus = "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "CANCELLED";

/** A doctor's own appointments and explicitly consented shared patient records. */
export default function ProviderOperationsScreen() {
  const [providerTab, setProviderTab] = useState<"appointments" | "shared">("appointments");
  const queryClient = useQueryClient();
  const { data: appointments = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => healthService.getDoctorAppointments(),
  });
  const { data: sharedRecords = [], isLoading: sharedLoading, refetch: refetchShared } = useQuery({
    queryKey: ["provider-shared-records"],
    queryFn: () => healthIntelligenceService.listSharedWithMe(),
  });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: NextStatus }) => healthService.setAppointmentStatus(id, status),
    onError: (err: Error) => Alert.alert("Not saved", err.message),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  const cancel = (item: HealthAppointmentDto) => Alert.alert(
    "Cancel this appointment?",
    `${item.patientName}, ${item.slotTime}`,
    [
      { text: "Keep it", style: "cancel" },
      { text: "Cancel appointment", style: "destructive", onPress: () => update.mutate({ id: item.id, status: "CANCELLED" }) },
    ],
  );

  const button = (label: string, onPress: () => void, main = false) => (
    <TouchableOpacity
      accessibilityRole="button"
      style={[styles.button, main && styles.main, update.isPending && styles.disabled]}
      disabled={update.isPending}
      onPress={onPress}
    >
      <Text style={[styles.buttonText, main && styles.mainText]}>{label}</Text>
    </TouchableOpacity>
  );

  const renderItem = ({ item }: { item: HealthAppointmentDto }) => {
    const started = new Date(item.startsAt).getTime() <= Date.now();
    const set = (status: NextStatus) => () => update.mutate({ id: item.id, status });
    return (
      <View style={styles.card}>
        <View style={styles.top}>
          <Text style={styles.name}>{item.patientName}</Text>
          <Text style={styles.status}>{item.status === "REQUESTED" ? "New request" : appointmentStatusLabel(item.status)}</Text>
        </View>
        <Text style={styles.meta}>{item.slotTime} · {consultationModeLabel(item.mode)} · ₹{item.fee}</Text>
        {!!item.note && <Text style={styles.note}>{item.note}</Text>}
        {item.status === "REQUESTED" && (
          <View style={styles.row}>
            {button("Decline", () => cancel(item))}
            {button("Confirm", set("CONFIRMED"), true)}
          </View>
        )}
        {item.status === "CONFIRMED" && (
          <View style={styles.row}>
            {started ? button("Did not come", set("NO_SHOW")) : button("Cancel", () => cancel(item))}
            {started && button("Complete", set("COMPLETED"), true)}
          </View>
        )}
      </View>
    );
  };

  if (isLoading) return <ActivityIndicator style={styles.center} size="large" color="#0D9488" />;
  if (isError) return <LoadFailed onRetry={() => void refetch()} message="Could not load your appointments." />;

  return (
    <View style={styles.container}>
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, providerTab === "appointments" && styles.tabBtnActive]}
          onPress={() => setProviderTab("appointments")}
        >
          <Text style={[styles.tabText, providerTab === "appointments" && styles.tabTextActive]}>
            Appointments ({appointments.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, providerTab === "shared" && styles.tabBtnActive]}
          onPress={() => { setProviderTab("shared"); void refetchShared(); }}
        >
          <Text style={[styles.tabText, providerTab === "shared" && styles.tabTextActive]}>
            Consented Records ({sharedRecords.length})
          </Text>
        </TouchableOpacity>
      </View>

      {providerTab === "appointments" ? (
        <FlatList
          style={styles.container}
          contentContainerStyle={styles.list}
          data={appointments}
          keyExtractor={a => a.id}
          renderItem={renderItem}
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListEmptyComponent={
            <Text style={styles.empty}>No appointments. If you are a doctor and expect some, ask your society admin to link your login.</Text>
          }
        />
      ) : sharedLoading ? (
        <ActivityIndicator style={styles.center} size="large" color="#0D9488" />
      ) : (
        <ScrollView style={styles.container} contentContainerStyle={styles.list}>
          {sharedRecords.length === 0 ? (
            <Text style={styles.empty}>No consented patient records. Records appear only when a resident grants explicit access to your account.</Text>
          ) : (
            sharedRecords.map((sr: SharedPatientRecordsDto) => (
              <View key={sr.grantUuid} style={styles.card}>
                <View style={styles.top}>
                  <Text style={styles.name}>{sr.patientName}</Text>
                  <Text style={styles.status}>{sr.grantedScopes.join(", ")}</Text>
                </View>
                <Text style={styles.meta}>Purpose: {sr.purpose}{sr.validUntil ? ` · Expires ${sr.validUntil.slice(0, 10)}` : ""}</Text>
                {sr.biomarkers.length > 0 && (
                  <Text style={styles.note}>
                    Biomarkers: {sr.biomarkers.map((b) => `${b.biomarkerName}: ${b.numericValue} ${b.unit}`).join(" · ")}
                  </Text>
                )}
                {sr.medicalRecords.length > 0 && (
                  <Text style={styles.note}>
                    Records: {sr.medicalRecords.map((r) => `${r.title} (${r.recordDate})`).join(", ")}
                  </Text>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  center: { flex: 1 },
  list: { padding: 16, gap: 12 },
  card: { backgroundColor: "#FFFFFF", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#E5E7EB" },
  top: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  name: { flex: 1, fontSize: 16, fontWeight: "700", color: "#111827" },
  status: { fontSize: 13, fontWeight: "700", color: "#0F766E" },
  meta: { fontSize: 13, color: "#6B7280", marginTop: 4 },
  note: { fontSize: 14, color: "#374151", marginTop: 8 },
  row: { flexDirection: "row", gap: 10, marginTop: 12 },
  button: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB" },
  main: { backgroundColor: "#0F766E", borderColor: "#0F766E" },
  buttonText: { fontSize: 14, fontWeight: "700", color: "#374151" },
  mainText: { color: "#FFFFFF" },
  disabled: { opacity: 0.5 },
  empty: { textAlign: "center", color: "#6B7280", fontSize: 14, marginTop: 48, paddingHorizontal: 24 },
  tabRow: { flexDirection: "row", gap: 8, padding: 12, paddingBottom: 4 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#FFFFFF", alignItems: "center" },
  tabBtnActive: { backgroundColor: "#0F766E", borderColor: "#0F766E" },
  tabText: { fontSize: 13, fontWeight: "700", color: "#374151" },
  tabTextActive: { color: "#FFFFFF" },
});
