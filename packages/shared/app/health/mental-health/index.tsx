import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { healthService } from "@/services/healthService";
import { LoadFailed } from "@/components/common/LoadFailed";
import { callNumber } from "@/utils/callNumber";
import { CRISIS_HELPLINES } from "@/constants/crisisHelplines";
import { DoctorDto } from "@/types/health";

const isMentalHealthDoctor = (d: DoctorDto) => /psych|mental|therap|counsel/i.test(d.specialty) && !/physio/i.test(d.specialty);

export default function MentalHealthScreen() {
  const router = useRouter();
  const [specialists, setSpecialists] = useState<DoctorDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setSpecialists((await healthService.getDoctors()).filter(isMentalHealthDoctor));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.crisisCard}>
        <Text style={styles.crisisTitle}>Need to talk to someone now?</Text>
        <Text style={styles.crisisText}>If you are in crisis or thinking about hurting yourself, call one of these numbers. If you are in danger, call 112.</Text>
        {CRISIS_HELPLINES.map(h => (
          <TouchableOpacity key={h.number} style={styles.helplineRow} onPress={() => callNumber(h.number)} accessibilityRole="button" accessibilityLabel={`Call ${h.name}, ${h.number}`}>
            <View style={styles.flex}>
              <Text style={styles.helplineName}>{h.name}</Text>
              <Text style={styles.helplineHours}>{h.hours}</Text>
            </View>
            <Ionicons name="call" size={16} color="#B91C1C" />
            <Text style={styles.helplineNumber}>{h.number}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Mental health doctors</Text>
      {loading ? (
        <ActivityIndicator size="large" color="#7C3AED" />
      ) : failed ? (
        <LoadFailed onRetry={loadDoctors} message="Could not load mental health doctors." />
      ) : specialists.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.name}>No mental health doctors listed yet</Text>
          <Text style={styles.detail}>You can still see every doctor listed for your society.</Text>
          <TouchableOpacity style={styles.button} onPress={() => router.push("/health/doctors" as any)} accessibilityRole="button">
            <Text style={styles.buttonText}>See all doctors</Text>
          </TouchableOpacity>
        </View>
      ) : specialists.map(d => (
        <View key={d.id} style={styles.card}>
          <Text style={styles.name}>{d.name}</Text>
          <Text style={styles.detail}>{d.specialty} · {d.experienceYears} years</Text>
          <Text style={styles.detail}>₹{d.consultationFee} per visit · {d.nextAvailableSlot}</Text>
          <TouchableOpacity style={styles.button} onPress={() => router.push(`/health/doctors/${d.id}` as any)} accessibilityRole="button">
            <Text style={styles.buttonText}>See times</Text>
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  flex: { flex: 1 },
  crisisCard: { backgroundColor: "#FEF2F2", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#FECACA", gap: 10 },
  crisisTitle: { fontSize: 17, fontWeight: "800", color: "#991B1B" },
  crisisText: { fontSize: 13, color: "#7F1D1D", lineHeight: 19 },
  helplineRow: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#FFFFFF", borderRadius: 12, padding: 12, minHeight: 52 },
  helplineName: { fontSize: 14, fontWeight: "700", color: "#111827" },
  helplineHours: { fontSize: 12, color: "#4B5563", marginTop: 2 },
  helplineNumber: { fontSize: 15, fontWeight: "800", color: "#B91C1C" },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#111827", marginTop: 8 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#E5E7EB", gap: 4 },
  name: { fontSize: 15, fontWeight: "700", color: "#111827" },
  detail: { fontSize: 13, color: "#4B5563" },
  button: { backgroundColor: "#7C3AED", borderRadius: 10, paddingVertical: 11, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
});
