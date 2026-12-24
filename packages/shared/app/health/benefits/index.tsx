import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { healthService } from "@/services/healthService";
import { LoadFailed } from "@/components/common/LoadFailed";
import { HealthBenefitWalletDto } from "@/types/health";

const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** The health allowance the society gives this resident. Insurance policies and claims live in the Insurance section. */
export default function HealthBenefitsScreen() {
  const router = useRouter();
  const [wallet, setWallet] = useState<HealthBenefitWalletDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setWallet(await healthService.getBenefitWallet());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#0D9488" /></View>;
  }
  if (failed || !wallet) {
    return <LoadFailed onRetry={loadData} message="Could not load your health allowance." />;
  }

  const hasAllowance = wallet.communityAllowance > 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {hasAllowance ? (
        <>
          <LinearGradient colors={["#1E3A8A", "#2563EB", "#3B82F6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.allowanceCard}>
            <Text style={styles.cardTag}>HEALTH ALLOWANCE FROM YOUR SOCIETY</Text>
            <Text style={styles.balanceLabel}>Remaining</Text>
            <Text style={styles.balanceAmount}>{rupees(wallet.remainingAllowance)}</Text>
          </LinearGradient>
          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Total allowance</Text>
              <Text style={styles.metricVal}>{rupees(wallet.communityAllowance)}</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Used</Text>
              <Text style={styles.metricVal}>{rupees(wallet.usedAllowance)}</Text>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No health allowance</Text>
          <Text style={styles.cardText}>Your society has not set up a health allowance for you.</Text>
        </View>
      )}

      <TouchableOpacity style={[styles.card, styles.linkCard]} onPress={() => router.push("/insurance" as any)} activeOpacity={0.85} accessibilityRole="button">
        <Ionicons name="shield-checkmark" size={22} color="#2563EB" />
        <View style={styles.linkText}>
          <Text style={styles.cardTitle}>Insurance policies and claims</Text>
          <Text style={styles.cardText}>See the policies you have added, or ask for help with a claim.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  allowanceCard: { borderRadius: 22, padding: 20 },
  cardTag: { fontSize: 11, fontWeight: "800", color: "#BFDBFE", letterSpacing: 0.8 },
  balanceLabel: { fontSize: 12, color: "#E0E7FF", fontWeight: "600", marginTop: 20 },
  balanceAmount: { fontSize: 32, fontWeight: "900", color: "#FFFFFF", marginTop: 4 },
  metricsRow: { flexDirection: "row", gap: 12 },
  metricCard: { flex: 1, backgroundColor: "#FFFFFF", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#E2E8F0" },
  metricLabel: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  metricVal: { fontSize: 18, fontWeight: "800", color: "#0F172A", marginTop: 4 },
  card: { backgroundColor: "#FFFFFF", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#E2E8F0" },
  linkCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  linkText: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  cardText: { fontSize: 13, color: "#475569", marginTop: 4, lineHeight: 18 },
});
