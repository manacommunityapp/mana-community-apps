import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { LoadFailed } from "@/components/common/LoadFailed";
import { ProviderList } from "@/components/health/ProviderList";
import { useAuth } from "@/hooks/useAuth";
import { healthService, medicineStatusLabel } from "@/services/healthService";
import type { MedicineOrderDto } from "@/types/health";

type Tab = "request" | "mine" | "refill";
const TABS: { id: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: "request", label: "Request", icon: "medkit" },
  { id: "mine", label: "My requests", icon: "document-text" },
  { id: "refill", label: "Auto-refill", icon: "repeat" },
];
const TIMES = ["Any time", "Morning", "Afternoon", "Evening"];
const MAX_MEDICINES = 20;

interface Line { id: number; name: string; quantity: number }

export default function PharmacyScreen() {
  const router = useRouter();
  const user = useAuth(s => s.user);
  const [tab, setTab] = useState<Tab>("request");
  const [lines, setLines] = useState<Line[]>([{ id: 1, name: "", quantity: 1 }]);
  const [when, setWhen] = useState(TIMES[0]);
  // Follows the profile until the resident types, as it can load after this screen opens.
  const [typedAddress, setAddress] = useState<string | null>(null);
  const address = typedAddress ?? [user?.tower, user?.flatNumber ?? user?.flatNo].filter(Boolean).join(", ");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [orders, setOrders] = useState<MedicineOrderDto[] | null>(null);
  const [failed, setFailed] = useState(false);

  const loadOrders = useCallback(async () => {
    setFailed(false);
    try {
      setOrders(await healthService.getMyMedicineOrders());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (tab === "mine") loadOrders();
  }, [tab, loadOrders]);

  const wanted = lines.filter(l => l.name.trim());
  const ready = wanted.length > 0 && !!address.trim() && !sending;
  const change = (id: number, next: Partial<Line>) => {
    setSent(false);
    setLines(all => all.map(l => (l.id === id ? { ...l, ...next } : l)));
  };

  const send = async () => {
    if (!ready) return;
    setSending(true);
    setError("");
    setSent(false);
    try {
      await healthService.requestMedicines({
        items: wanted.map(l => ({ medicineName: l.name.trim(), quantity: l.quantity })),
        deliverySlot: when,
        deliveryAddress: address.trim(),
      });
      setLines([{ id: Date.now(), name: "", quantity: 1 }]);
      setSent(true);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Your request was not sent. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#0F766E", "#0D9488", "#14B8A6"]} style={styles.header}>
        <Text style={styles.headerTitle}>Medicines</Text>
        <Text style={styles.headerSub}>Ask your society office for help getting medicines</Text>
      </LinearGradient>

      <View style={styles.tabRow}>
        {TABS.map(t => (
          <TouchableOpacity key={t.id} style={[styles.tabBtn, tab === t.id && styles.tabBtnActive]} onPress={() => setTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.id }}>
            <Ionicons name={t.icon} size={14} color={tab === t.id ? "#FFFFFF" : "#475569"} />
            <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {tab === "request" && (
          <>
            {sent && (
              <View style={styles.sentCard} accessibilityRole="alert">
                <Text style={styles.sentTitle}>Request sent</Text>
                <Text style={styles.detail}>Your society office has your list. Nothing has been ordered or charged yet. If you need the medicine soon, call a pharmacy.</Text>
              </View>
            )}
            <View style={styles.card}>
              <Text style={styles.heading}>Medicines you need</Text>
              {lines.map((line, i) => (
                <View key={line.id} style={styles.line}>
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Name and strength"
                    placeholderTextColor="#6B7280"
                    value={line.name}
                    maxLength={200}
                    onChangeText={name => change(line.id, { name })}
                    accessibilityLabel={`Medicine ${i + 1}`}
                  />
                  <TouchableOpacity style={styles.qtyBtn} onPress={() => change(line.id, { quantity: Math.max(1, line.quantity - 1) })} accessibilityRole="button" accessibilityLabel={`Fewer of medicine ${i + 1}`}>
                    <Ionicons name="remove" size={18} color="#0D9488" />
                  </TouchableOpacity>
                  <Text style={styles.qty}>{line.quantity}</Text>
                  <TouchableOpacity style={styles.qtyBtn} onPress={() => change(line.id, { quantity: Math.min(100, line.quantity + 1) })} accessibilityRole="button" accessibilityLabel={`More of medicine ${i + 1}`}>
                    <Ionicons name="add" size={18} color="#0D9488" />
                  </TouchableOpacity>
                </View>
              ))}
              {lines.length < MAX_MEDICINES && (
                <TouchableOpacity style={styles.link} onPress={() => setLines(all => [...all, { id: Date.now(), name: "", quantity: 1 }])} accessibilityRole="button">
                  <Text style={styles.linkText}>Add another medicine</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.link} onPress={() => router.push("/health/records" as any)} accessibilityRole="button">
                <Text style={styles.linkText}>See my prescriptions in Health Vault</Text>
              </TouchableOpacity>
              <Text style={styles.heading}>When</Text>
              <View style={styles.chips}>
                {TIMES.map(t => (
                  <TouchableOpacity key={t} style={[styles.chip, when === t && styles.chipActive]} onPress={() => setWhen(t)} accessibilityRole="button" accessibilityState={{ selected: when === t }}>
                    <Text style={[styles.chipText, when === t && styles.tabTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.heading}>Deliver to</Text>
              <TextInput style={styles.input} placeholder="Tower and flat" placeholderTextColor="#6B7280" value={address} maxLength={500} onChangeText={setAddress} accessibilityLabel="Deliver to" />
              <Text style={styles.detail}>Your society admins will see your name, flat, phone number and this list. This is a request for help, not an order with a pharmacy.</Text>
              {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
              <TouchableOpacity style={[styles.button, !ready && styles.off]} onPress={send} disabled={!ready} accessibilityRole="button">
                <Text style={styles.buttonText}>{sending ? "Sending…" : "Send to society office"}</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.heading}>Pharmacies you can call</Text>
            <ProviderList category="PHARMACY" what="pharmacies" emptyTitle="No pharmacies added yet" emptyText="Your society has not added any pharmacies." />
          </>
        )}

        {tab === "mine" && (failed ? (
          <LoadFailed onRetry={loadOrders} message="Could not load your medicine requests." />
        ) : !orders ? (
          <ActivityIndicator size="large" color="#0D9488" />
        ) : orders.length === 0 ? (
          <Text style={styles.detail}>You have not asked for any medicines.</Text>
        ) : orders.map(o => (
          <View key={o.orderUuid} style={styles.card}>
            <Text style={styles.status}>{medicineStatusLabel(o.status)}</Text>
            {o.items.map((item, i) => <Text key={i} style={styles.item}>{item.medicineName} × {item.quantity}</Text>)}
            <Text style={styles.detail}>{[o.placedAt?.slice(0, 10), o.deliverySlot].filter(Boolean).join(" · ")}</Text>
          </View>
        )))}

        {tab === "refill" && (
          <View style={styles.card}>
            <Text style={styles.heading}>Auto-refill is coming soon</Text>
            <Text style={styles.detail}>Repeat medicines can&apos;t be set up yet. Please send a new request each time.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  flex: { flex: 1 },
  header: { padding: 16, gap: 4 },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#FFFFFF" },
  headerSub: { fontSize: 13, color: "#CCFBF1" },
  tabRow: { flexDirection: "row", backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E2E8F0", padding: 10, gap: 8 },
  tabBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, minHeight: 40, borderRadius: 10, backgroundColor: "#F1F5F9" },
  tabBtnActive: { backgroundColor: "#0F766E" },
  tabText: { fontSize: 12, fontWeight: "700", color: "#475569" },
  tabTextActive: { color: "#FFFFFF" },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: "#E2E8F0" },
  sentCard: { backgroundColor: "#ECFDF5", borderRadius: 16, padding: 16, gap: 6, borderWidth: 1, borderColor: "#A7F3D0" },
  sentTitle: { fontSize: 16, fontWeight: "800", color: "#065F46" },
  heading: { fontSize: 15, fontWeight: "700", color: "#1E293B" },
  detail: { fontSize: 13, color: "#475569", lineHeight: 19 },
  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  input: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 12, paddingHorizontal: 12, minHeight: 44, fontSize: 14, color: "#0F172A", backgroundColor: "#FFFFFF" },
  qtyBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: "#0D9488", alignItems: "center", justifyContent: "center" },
  qty: { minWidth: 24, textAlign: "center", fontSize: 14, fontWeight: "700", color: "#1E293B" },
  link: { minHeight: 40, justifyContent: "center" },
  linkText: { color: "#0F766E", fontWeight: "700", fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: "center", borderRadius: 20, borderWidth: 1, borderColor: "#CBD5E1", backgroundColor: "#FFFFFF" },
  chipActive: { backgroundColor: "#0F766E", borderColor: "#0F766E" },
  chipText: { fontSize: 13, fontWeight: "600", color: "#334155" },
  error: { fontSize: 13, color: "#B91C1C", fontWeight: "600" },
  button: { backgroundColor: "#0F766E", minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.5 },
  buttonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  status: { fontSize: 13, fontWeight: "700", color: "#0F766E" },
  item: { fontSize: 14, color: "#1E293B", fontWeight: "600" },
});
