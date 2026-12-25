import React, { useEffect, useState } from "react";
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { CRISIS_HELPLINES } from "@/constants/crisisHelplines";
import { callNumber } from "@/utils/callNumber";
import { symptomGuidance, type SymptomGuidance } from "@/utils/symptomGuide";
import { healthIntelligenceService } from "@/services/healthIntelligenceService";
import type { HealthAiMessageDto, HealthOverviewDto } from "@/types/health";

type Mode = "records_ai" | "symptom_guide";

/** Grounded AI Health Assistant (consented & source-cited) + offline symptom safety guide. */
export default function SymptomGuideScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("records_ai");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<SymptomGuidance | null>(null);
  const urgent = result?.kind === "emergency" || result?.kind === "crisis";

  const [aiConsent, setAiConsent] = useState(false);
  const [overview, setOverview] = useState<HealthOverviewDto | null>(null);
  const [sessionUuid, setSessionUuid] = useState<string>("");
  const [messages, setMessages] = useState<HealthAiMessageDto[]>([]);
  const [aiInput, setAiInput] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    healthIntelligenceService.getOverview().then(setOverview).catch(() => {});
  }, []);

  const handleStartSession = async () => {
    if (!aiConsent || !overview?.patientId) return;
    setSending(true);
    try {
      const session = await healthIntelligenceService.createAiSession({
        patientId: overview.patientId,
        aiConsentAcked: true,
      });
      setSessionUuid(session.sessionUuid);
      setMessages([]);
    } catch (err) {
      Alert.alert("Could not start session", err instanceof Error ? err.message : "Try again.");
    } finally {
      setSending(false);
    }
  };

  const handleAskAi = async () => {
    if (!sessionUuid || !aiInput.trim()) return;
    setSending(true);
    try {
      await healthIntelligenceService.askAiAssistant(sessionUuid, aiInput.trim());
      setAiInput("");
      const updated = await healthIntelligenceService.getAiMessages(sessionUuid);
      setMessages(updated);
    } catch (err) {
      Alert.alert("Assistant unavailable", err instanceof Error ? err.message : "Could not answer right now.");
    } finally {
      setSending(false);
    }
  };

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

      <View style={styles.modeRow}>
        <TouchableOpacity style={[styles.modeBtn, mode === "records_ai" && styles.modeBtnActive]} onPress={() => setMode("records_ai")}>
          <Text style={[styles.modeText, mode === "records_ai" && styles.modeTextActive]}>AI Health Assistant</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.modeBtn, mode === "symptom_guide" && styles.modeBtnActive]} onPress={() => setMode("symptom_guide")}>
          <Text style={[styles.modeText, mode === "symptom_guide" && styles.modeTextActive]}>Offline Symptom Guide</Text>
        </TouchableOpacity>
      </View>

      {mode === "records_ai" ? (
        <View style={styles.card}>
          <Text style={styles.label}>Health Assistant (Grounded &amp; Source-Cited)</Text>
          <Text style={styles.note}>
            Reads only your authorized Mana Health records when you grant permission. Never diagnoses or prescribes.
          </Text>

          {!sessionUuid ? (
            <>
              <TouchableOpacity
                style={[styles.consentRow, aiConsent && styles.consentRowOn]}
                onPress={() => setAiConsent((v) => !v)}
                accessibilityRole="checkbox"
              >
                <Ionicons name={aiConsent ? "checkbox" : "square-outline"} size={18} color="#0D9488" />
                <Text style={styles.consentText}>
                  I allow the Health Assistant to inspect {overview?.patientName ?? "my"} authorized records and biomarkers to explain them.
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, (!aiConsent || !overview?.patientId || sending) && styles.btnOff]}
                onPress={handleStartSession}
                disabled={!aiConsent || !overview?.patientId || sending}
              >
                <Text style={styles.btnText}>Start Consented AI Session</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {messages.map((m) => (
                <View key={m.id} style={[styles.msgBox, m.role === "USER" ? styles.userMsg : styles.botMsg]}>
                  <Text style={[styles.msgText, m.role === "USER" && { color: "#FFFFFF" }]}>{m.content}</Text>
                  {m.sources && m.sources.length > 0 && (
                    <Text style={styles.metaText}>Sources: {m.sources.map((s) => `${s.title}${s.date ? ` (${s.date})` : ""}`).join(", ")}</Text>
                  )}
                  {m.missingDataNotes ? <Text style={styles.warnText}>Missing: {m.missingDataNotes}</Text> : null}
                </View>
              ))}
              <TextInput
                style={styles.input}
                placeholder="Ask e.g. Explain my Vitamin D change or Prepare for my doctor visit"
                placeholderTextColor="#6B7280"
                multiline
                value={aiInput}
                onChangeText={setAiInput}
              />
              <TouchableOpacity style={[styles.btn, (!aiInput.trim() || sending) && styles.btnOff]} onPress={handleAskAi} disabled={!aiInput.trim() || sending}>
                {sending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Ask Health Assistant</Text>}
              </TouchableOpacity>
            </>
          )}
        </View>
      ) : (
        <>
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
        </>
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
  modeRow: { flexDirection: "row", gap: 8 },
  modeBtn: { flex: 1, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  modeBtnActive: { backgroundColor: "#0F766E", borderColor: "#0F766E" },
  modeText: { fontSize: 13, fontWeight: "700", color: "#334155" },
  modeTextActive: { color: "#FFFFFF" },
  card: { backgroundColor: "#FFFFFF", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#E5E7EB", gap: 10 },
  urgentCard: { borderColor: "#FCA5A5", backgroundColor: "#FEF2F2" },
  label: { fontSize: 15, fontWeight: "700", color: "#111827" },
  input: { borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 12, padding: 12, minHeight: 80, textAlignVertical: "top", fontSize: 14, color: "#111827" },
  btn: { backgroundColor: "#0D9488", minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btnOff: { opacity: 0.5 },
  btnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  note: { fontSize: 12, color: "#4B5563", lineHeight: 17 },
  consentRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: "#CBD5E1", backgroundColor: "#F8FAFC" },
  consentRowOn: { borderColor: "#0D9488", backgroundColor: "#F0FDFA" },
  consentText: { flex: 1, fontSize: 12, color: "#1E293B" },
  msgBox: { padding: 10, borderRadius: 10, gap: 4 },
  userMsg: { backgroundColor: "#0F766E", alignSelf: "flex-end", maxWidth: "88%" },
  botMsg: { backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#E2E8F0" },
  msgText: { fontSize: 13, color: "#0F172A", lineHeight: 19 },
  metaText: { fontSize: 11, color: "#64748B", marginTop: 4 },
  warnText: { fontSize: 11, color: "#B45309" },
  resultTitle: { fontSize: 17, fontWeight: "800", color: "#0F766E" },
  urgentTitle: { color: "#991B1B" },
  resultText: { fontSize: 14, color: "#374151", lineHeight: 20 },
});
