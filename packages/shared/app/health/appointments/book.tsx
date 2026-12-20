import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LoadFailed } from "@/components/common/LoadFailed";
import { consultationModeLabel, dayLabel, healthService, timeLabel } from "@/services/healthService";
import type { ConsultationMode, DoctorDto, DoctorSlot, FamilyMemberDto } from "@/types/health";

export default function AppointmentBookScreen() {
  const { doctorId } = useLocalSearchParams<{ doctorId: string }>();
  const router = useRouter();
  const [doctor, setDoctor] = useState<DoctorDto | null>(null);
  const [family, setFamily] = useState<FamilyMemberDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  /** Null means the person booking. */
  const [patientId, setPatientId] = useState<string | null>(null);
  const [mode, setMode] = useState<ConsultationMode | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<DoctorSlot | null>(null);
  const [note, setNote] = useState("");
  const [booking, setBooking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [found, members] = await Promise.all([
        healthService.getDoctorById(doctorId),
        healthService.getFamilyMembers(),
      ]);
      setDoctor(found ?? null);
      setFamily(members.filter(m => m.relationship !== "SELF"));
      setMode(found?.consultationModes[0] ?? null);
      setDay(found?.slots[0]?.date ?? null);
      setSlot(null);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [doctorId]);

  useEffect(() => { void load(); }, [load]);

  const days = useMemo(() => [...new Set(doctor?.slots.map(s => s.date))], [doctor]);

  const book = async () => {
    if (!doctor || !slot || !mode) return;
    setBooking(true);
    try {
      const booked = await healthService.bookAppointment({ doctorId: doctor.id, patientId, slot, mode, note });
      router.replace(`/health/appointments/${booked.id}`);
    } catch (err) {
      Alert.alert("Not booked", (err as Error).message);
      await load(); // someone else may have taken the slot
    } finally {
      setBooking(false);
    }
  };

  const chip = (key: string, label: string, on: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={key}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && styles.chipOn]}
      onPress={onPress}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </TouchableOpacity>
  );

  if (loading && !doctor) return <ActivityIndicator style={styles.center} size="large" color="#0D9488" />;
  if (failed && !doctor) return <LoadFailed onRetry={load} message="Could not load this doctor." />;
  if (!doctor) return <Text style={styles.empty}>This doctor is not taking bookings.</Text>;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.doctor}>{doctor.name}</Text>
          <Text style={styles.meta}>{doctor.specialty}</Text>
          <Text style={styles.meta}>{[doctor.clinicName, doctor.clinicAddress].filter(Boolean).join(", ")}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Who is it for?</Text>
          <View style={styles.chips}>
            {chip("me", "Me", patientId === null, () => setPatientId(null))}
            {family.map(m => chip(m.id, m.fullName, patientId === m.id, () => setPatientId(m.id)))}
          </View>
        </View>

        {doctor.consultationModes.length > 1 && (
          <View style={styles.card}>
            <Text style={styles.heading}>Kind of visit</Text>
            <View style={styles.chips}>
              {doctor.consultationModes.map(m => chip(m, consultationModeLabel(m), mode === m, () => setMode(m)))}
            </View>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.heading}>Day and time</Text>
          {days.length === 0 ? (
            <Text style={styles.meta}>No free times in the next 7 days.{doctor.phone ? ` Call the clinic on ${doctor.phone}.` : ""}</Text>
          ) : (
            <>
              <View style={styles.chips}>{days.map(d => chip(d, dayLabel(d), day === d, () => { setDay(d); setSlot(null); }))}</View>
              <View style={[styles.chips, styles.times]}>
                {doctor.slots.filter(s => s.date === day).map(s => chip(s.startTime, timeLabel(s.startTime), slot === s, () => setSlot(s)))}
              </View>
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Note for the doctor (optional)</Text>
          <TextInput
            accessibilityLabel="Note for the doctor"
            style={styles.input}
            value={note}
            onChangeText={setNote}
            placeholder="What is the visit about?"
            placeholderTextColor="#6B7280"
            multiline
            maxLength={1000}
          />
        </View>
      </ScrollView>

      <View style={styles.bottom}>
        <View>
          <Text style={styles.fee}>₹{doctor.consultationFee}</Text>
          <Text style={styles.meta}>Pay the doctor</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.primary, (!slot || booking) && styles.disabled]}
          disabled={!slot || booking}
          onPress={book}
        >
          <Text style={styles.primaryText}>{booking ? "Requesting…" : "Request appointment"}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  center: { flex: 1 },
  empty: { textAlign: "center", color: "#6B7280", fontSize: 14, marginTop: 48, paddingHorizontal: 24 },
  content: { padding: 16, gap: 12 },
  card: { backgroundColor: "#FFFFFF", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#E5E7EB" },
  heading: { fontSize: 15, fontWeight: "700", color: "#111827", marginBottom: 10 },
  doctor: { fontSize: 18, fontWeight: "700", color: "#111827" },
  meta: { fontSize: 13, color: "#6B7280", marginTop: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  times: { marginTop: 12 },
  chip: { minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: "#99F6E4", backgroundColor: "#F0FDFA" },
  chipOn: { backgroundColor: "#0F766E", borderColor: "#0F766E" },
  chipText: { fontSize: 13, fontWeight: "600", color: "#0F766E" },
  chipTextOn: { color: "#FFFFFF" },
  input: { minHeight: 72, borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 10, padding: 12, fontSize: 14, color: "#111827", textAlignVertical: "top" },
  bottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E5E7EB" },
  fee: { fontSize: 18, fontWeight: "700", color: "#111827" },
  primary: { minHeight: 48, justifyContent: "center", paddingHorizontal: 20, borderRadius: 12, backgroundColor: "#0F766E" },
  primaryText: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
  disabled: { opacity: 0.5 },
});
