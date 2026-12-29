import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { THEME } from "@/constants/theme";
import { maintenanceDuesService } from "@/services/maintenanceDuesService";
import { shareCsv } from "@/utils/sharePdf";

const STATUSES = ["", "PAID", "UNPAID", "OVERDUE", "PARTIAL"] as const;
const CATEGORIES = [
  ["", "All charges"],
  ["MAINTENANCE", "Maintenance"],
  ["WATER", "Water"],
  ["SINKING_FUND", "Sinking fund"],
  ["PARKING", "Parking"],
  ["PENALTY", "Penalty"],
] as const;

export default function MaintenanceStatementScreen() {
  const router = useRouter();
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [status, setStatus] = useState<string>("");
  const [category, setCategory] = useState<string>("");
  const [csv, setCsv] = useState("");
  const [loading, setLoading] = useState(false);

  const createStatement = async () => {
    if (fromDate && toDate && fromDate > toDate) {
      Alert.alert("Check dates", "Start date must be on or before end date.");
      return;
    }
    setLoading(true);
    try {
      const statement = await maintenanceDuesService.getStatementCsv({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        status: status || undefined,
        category: category || undefined,
      });
      setCsv(statement);
      if (!statement.split(/\r?\n/).slice(1).some((line) => line.trim())) {
        Alert.alert("No matching invoices", "Try a wider date range or another status.");
      }
    } catch (error) {
      Alert.alert("Statement unavailable", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const shareStatement = async () => {
    if (!csv) return;
    const suffix = [fromDate, toDate].filter(Boolean).join("_to_") || "all";
    try {
      await shareCsv(csv, `maintenance-statement-${suffix}.csv`, "Maintenance statement");
    } catch {
      Alert.alert("Share unavailable", "Your statement could not be shared.");
    }
  };

  return (
    <View style={styles.page}>
      <Stack.Screen options={{ title: "Maintenance Statement", headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={22} color={THEME.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Maintenance Statement</Text>
      </View>
      <Text style={styles.subtitle}>Choose a date range, status, and charge category. Your statement includes itemized charges, tax, total, and community.</Text>
      <View style={styles.filters}>
        <TextInput style={styles.dateInput} placeholder="From (YYYY-MM-DD)" value={fromDate} onChangeText={setFromDate} autoCapitalize="none" />
        <TextInput style={styles.dateInput} placeholder="To (YYYY-MM-DD)" value={toDate} onChangeText={setToDate} autoCapitalize="none" />
      </View>
      <Text style={styles.label}>Invoice status</Text>
      <View style={styles.statuses}>
        {STATUSES.map((item) => (
          <TouchableOpacity key={item || "ALL"} onPress={() => setStatus(item)} style={[styles.statusChip, status === item && styles.statusChipSelected]}>
            <Text style={[styles.statusText, status === item && styles.statusTextSelected]}>{item || "All"}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.label}>Charge category</Text>
      <View style={styles.statuses}>
        {CATEGORIES.map(([key, label]) => (
          <TouchableOpacity key={key || "ALL_CAT"} onPress={() => setCategory(key)} style={[styles.statusChip, category === key && styles.statusChipSelected]}>
            <Text style={[styles.statusText, category === key && styles.statusTextSelected]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity onPress={createStatement} disabled={loading} style={styles.primaryButton}>
        {loading ? <ActivityIndicator color="#fff" /> : <Ionicons name="document-text-outline" size={18} color="#fff" />}
        <Text style={styles.primaryText}>{loading ? "Preparing…" : "Prepare statement"}</Text>
      </TouchableOpacity>
      {csv ? (
        <View style={styles.result}>
          <View style={styles.resultHeader}>
            <Text style={styles.resultTitle}>Statement ready</Text>
            <TouchableOpacity onPress={shareStatement} style={styles.shareButton}>
              <Ionicons name="share-outline" size={16} color="#fff" />
              <Text style={styles.shareText}>Share</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.preview}><Text selectable style={styles.csv}>{csv}</Text></ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.background, padding: 20, paddingTop: 56, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { color: THEME.textPrimary, fontSize: 20, fontWeight: "700" },
  subtitle: { color: THEME.textSecondary, fontSize: 13, lineHeight: 19 },
  filters: { flexDirection: "row", gap: 10 },
  dateInput: { flex: 1, backgroundColor: "#fff", borderColor: THEME.border, borderWidth: 1, borderRadius: 10, padding: 12, color: THEME.textPrimary, fontSize: 12 },
  label: { color: THEME.textSecondary, fontSize: 12, fontWeight: "700" },
  statuses: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statusChip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#fff", borderWidth: 1, borderColor: THEME.border },
  statusChipSelected: { backgroundColor: THEME.brand, borderColor: THEME.brand },
  statusText: { color: THEME.textSecondary, fontSize: 11, fontWeight: "600" },
  statusTextSelected: { color: "#fff" },
  primaryButton: { backgroundColor: THEME.brand, borderRadius: 12, padding: 14, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  primaryText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  result: { flex: 1, backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: THEME.border, padding: 14 },
  resultHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  resultTitle: { color: THEME.textPrimary, fontSize: 14, fontWeight: "700" },
  shareButton: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: THEME.brand, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 },
  shareText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  preview: { flex: 1 },
  csv: { color: THEME.textSecondary, fontFamily: "monospace", fontSize: 10, lineHeight: 15 },
});