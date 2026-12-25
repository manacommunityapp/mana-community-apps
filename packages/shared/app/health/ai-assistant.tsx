import React, { useState } from "react";
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { CRISIS_HELPLINES } from "@/constants/crisisHelplines";
import { callNumber } from "@/utils/callNumber";
import { symptomGuidance, type SymptomGuidance } from "@/utils/symptomGuide";

/** A word list, not AI. Nothing typed here leaves the phone. */
export default function SymptomGuideScreen() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<SymptomGuidance | null>(null);
  const urgent = result?.kind === "emergency" || result?.kind === "crisis";

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.dangerCard}>
        <Text style={styles.dangerText}>
          Chest pain, trouble breathing, signs of a stroke, fainting, a fit or heavy bleeding? Don&apos;t use this guide. Call 108.
        </Text>
        <TouchableOpacity style={styles.callBtn} onPress={() => callNumber("108")} accessibilityRole="button" accessibilityLabel="Call 108 for an ambulance">
          <Ionicons name="call" size={16} color="#FFFFFF" />
          <Text style={styles.btnText}>Call 108</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>What is bothering you?</Text>
        <TextInput
          style={styles.input}
          placeholder="For example: dry cough for 3 days"
          placeholderTextColor="#6B7280"
          multiline
          maxLength={500}
          value={input}
          onChangeText={(text) => { setInput(text); setResult(null); }}
          accessibilityLabel="What is bothering you?"
        />
        <TouchableOpacity
          style={[styles.btn, !input.trim() && styles.btnOff]}
          onPress={() => setResult(symptomGuidance(input))}
          disabled={!input.trim()}
          accessibilityRole="button"
        >
          <Text style={styles.btnText}>Which doctor should I see?</Text>
        </TouchableOpacity>
        <Text style={styles.note}>This guide looks for common words. It can miss things and does not diagnose. What you type stays on your phone.</Text>
      </View>

      {result && (
        <View style={[styles.card, urgent && styles.urgentCard]} accessibilityRole="alert">
          <Text style={[styles.resultTitle, urgent && styles.urgentTitle]}>
            {result.kind === "emergency" ? "Get help now" : result.kind === "crisis" ? "You are not alone" : `Look for: ${result.specialty}`}
          </Text>
          <Text style={styles.resultText}>{result.text}</Text>
          {result.kind === "emergency" && (
            <TouchableOpacity style={styles.callBtn} onPress={() => callNumber("108")} accessibilityRole="button">
              <Text style={styles.btnText}>Call 108</Text>
            </TouchableOpacity>
          )}
          {result.kind === "crisis" && CRISIS_HELPLINES.map(h => (
            <TouchableOpacity key={h.number} style={styles.callBtn} onPress={() => callNumber(h.number)} accessibilityRole="button">
              <Text style={styles.btnText}>{h.name}: {h.number}</Text>
            </TouchableOpacity>
          ))}
          {!urgent && (
            <TouchableOpacity
              style={styles.btn}
              onPress={() => router.push({ pathname: "/health/doctors", params: { specialty: result.specialty } } as any)}
              accessibilityRole="button"
            >
              <Text style={styles.btnText}>Search for {result.specialty}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  dangerCard: { backgroundColor: "#FEF2F2", borderWidth: 1, borderColor: "#FECACA", padding: 14, borderRadius: 16, gap: 10 },
  dangerText: { fontSize: 14, color: "#991B1B", lineHeight: 20, fontWeight: "600" },
  callBtn: { flexDirection: "row", gap: 8, backgroundColor: "#B91C1C", minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: "#FFFFFF", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#E5E7EB", gap: 10 },
  urgentCard: { borderColor: "#FCA5A5", backgroundColor: "#FEF2F2" },
  label: { fontSize: 15, fontWeight: "700", color: "#111827" },
  input: { borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 12, padding: 12, minHeight: 90, textAlignVertical: "top", fontSize: 14, color: "#111827" },
  btn: { backgroundColor: "#0D9488", minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btnOff: { opacity: 0.5 },
  btnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  note: { fontSize: 12, color: "#4B5563", lineHeight: 17 },
  resultTitle: { fontSize: 17, fontWeight: "800", color: "#0F766E" },
  urgentTitle: { color: "#991B1B" },
  resultText: { fontSize: 14, color: "#374151", lineHeight: 20 },
});
