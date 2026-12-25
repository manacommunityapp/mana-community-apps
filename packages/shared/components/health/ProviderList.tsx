import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LoadFailed } from "@/components/common/LoadFailed";
import { healthService } from "@/services/healthService";
import { callNumber } from "@/utils/callNumber";
import type { HealthProviderDto, ProviderCategory } from "@/types/health";

interface ProviderListProps {
  category: ProviderCategory;
  /** Used in "Could not load ..." */
  what: string;
  emptyTitle: string;
  emptyText: string;
  search?: string;
}

/** The pharmacies, clinics or centers the society has added. Nothing is listed that the server did not send. */
export function ProviderList({ category, what, emptyTitle, emptyText, search = "" }: ProviderListProps) {
  const [providers, setProviders] = useState<HealthProviderDto[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setProviders(await healthService.getProviders(category));
    } catch {
      setFailed(true);
    }
  }, [category]);

  useEffect(() => {
    load();
  }, [load]);

  if (failed) return <LoadFailed onRetry={load} message={`Could not load ${what}.`} />;
  if (!providers) return <ActivityIndicator size="large" color="#0D9488" style={styles.loading} />;

  const wanted = search.trim().toLowerCase();
  const shown = providers.filter(p => `${p.name} ${p.bioSummary ?? ""}`.toLowerCase().includes(wanted));
  if (shown.length === 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.name}>{providers.length ? "No match" : emptyTitle}</Text>
        <Text style={styles.detail}>{providers.length ? "Try another name." : emptyText}</Text>
      </View>
    );
  }
  return (
    <>
      {shown.map(p => {
        const phone = p.primaryPhone || p.emergencyPhone;
        return (
          <View key={p.providerUuid} style={styles.card}>
            <Text style={styles.name}>{p.name}</Text>
            {!!p.bioSummary && <Text style={styles.detail}>{p.bioSummary}</Text>}
            {phone ? (
              <TouchableOpacity style={styles.call} onPress={() => callNumber(phone)} accessibilityRole="button" accessibilityLabel={`Call ${p.name}, ${phone}`}>
                <Ionicons name="call" size={16} color="#0D9488" />
                <Text style={styles.callText}>{phone}</Text>
              </TouchableOpacity>
            ) : <Text style={styles.detail}>No phone number given.</Text>}
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 24 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#E5E7EB", gap: 6 },
  name: { fontSize: 15, fontWeight: "700", color: "#111827" },
  detail: { fontSize: 13, color: "#4B5563", lineHeight: 19 },
  call: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  callText: { fontSize: 14, fontWeight: "700", color: "#0D9488" },
});
