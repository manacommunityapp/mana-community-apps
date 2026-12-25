import React, { useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ProviderList } from "@/components/health/ProviderList";

const MAP_SEARCH = "https://www.google.com/maps/search/?api=1&query=hospitals+near+me";

export default function HospitalFinderScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");

  const openMap = async () => {
    try {
      await Linking.openURL(MAP_SEARCH);
    } catch {
      Alert.alert("Could not open the map", "Search for \"hospitals near me\" in your maps app.");
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#0D9488", "#0F766E"]} style={styles.header}>
        <Text style={styles.headerTitle}>Find a Hospital</Text>
        <Text style={styles.headerSub}>Hospitals and clinics your society has added</Text>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color="#6B7280" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name"
            placeholderTextColor="#6B7280"
            value={search}
            onChangeText={setSearch}
            accessibilityLabel="Search hospitals by name"
          />
        </View>
      </LinearGradient>
      <ScrollView contentContainerStyle={styles.content}>
        <ProviderList
          category="CLINIC"
          what="hospitals"
          search={search}
          emptyTitle="No hospitals added yet"
          emptyText="Your society has not added any hospitals or clinics. You can look for one near you on the map."
        />
        <TouchableOpacity style={styles.button} onPress={openMap} accessibilityRole="button">
          <Ionicons name="map" size={16} color="#FFFFFF" />
          <Text style={styles.buttonText}>Hospitals near me on the map</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.link} onPress={() => router.push("/health/ipd" as any)} accessibilityRole="button">
          <Text style={styles.linkText}>Ask for help with an admission</Text>
        </TouchableOpacity>
        <Text style={styles.note}>Ask the hospital whether your insurance is accepted there. We don&apos;t have that information.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: { padding: 16, gap: 4 },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#FFFFFF" },
  headerSub: { fontSize: 13, color: "#CCFBF1" },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#FFFFFF", borderRadius: 12, paddingHorizontal: 12, marginTop: 10 },
  searchInput: { flex: 1, minHeight: 44, fontSize: 14, color: "#111827" },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  button: { flexDirection: "row", gap: 8, backgroundColor: "#0D9488", borderRadius: 12, paddingVertical: 14, alignItems: "center", justifyContent: "center" },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  link: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  linkText: { color: "#0D9488", fontWeight: "700", fontSize: 14 },
  note: { fontSize: 12, color: "#4B5563", textAlign: "center" },
});
