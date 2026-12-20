import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoadFailed } from "@/components/common/LoadFailed";
import { appointmentStatusLabel, consultationModeLabel, healthService } from "@/services/healthService";
import type { HealthAppointmentDto } from "@/types/health";

const QUERY_KEY = ["doctor-appointments"];
type NextStatus = "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "CANCELLED";

/** A doctor's own appointments. The server only returns and changes those of the login's linked doctor. */
export default function ProviderOperationsScreen() {
  const queryClient = useQueryClient();
  const { data: appointments = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => healthService.getDoctorAppointments(),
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
});
