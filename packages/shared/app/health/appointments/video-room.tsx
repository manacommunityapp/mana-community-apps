import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { healthService } from "@/services/healthService";
import { HealthAppointmentDto } from "@/types/health";

export default function VideoRoomScreen() {
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();
  const router = useRouter();
  const [appointment, setAppointment] = useState<HealthAppointmentDto | null>(null);

  useEffect(() => {
    if (!appointmentId) return;
    healthService.getAppointments()
      .then((appts) => {
        const found = appts.find((a) => a.id === appointmentId);
        if (found) setAppointment(found);
      })
      .catch(() => {});
  }, [appointmentId]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          <Ionicons name="videocam-off-outline" size={40} color="#0D9488" />
        </View>
        <Text style={styles.title}>Video Consultations Unavailable</Text>
        <Text style={styles.subtitle}>
          {appointment?.doctorName
            ? `Live video rooms are not enabled yet for your appointment with ${appointment.doctorName}. Please use clinic or phone consultation details in your appointment.`
            : "Live video rooms are not enabled yet. Please use clinic or phone consultation details in your appointment."}
        </Text>

        {appointmentId ? (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.replace(`/health/appointments/${appointmentId}` as any)}
          >
            <Text style={styles.primaryBtnText}>View Appointment Details</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.replace("/health")}>
          <Text style={styles.secondaryBtnText}>Back to Health Hub</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    gap: 12,
  },
  iconWrap: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#F0FDFA",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: { fontSize: 19, fontWeight: "800", color: "#0F172A", textAlign: "center" },
  subtitle: { fontSize: 13, color: "#475569", textAlign: "center", lineHeight: 19 },
  primaryBtn: {
    width: "100%",
    backgroundColor: "#0D9488",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  secondaryBtn: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  secondaryBtnText: { color: "#0F172A", fontWeight: "700", fontSize: 14 },
});
