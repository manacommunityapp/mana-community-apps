import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface ComingSoonProps {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  /** What is not possible yet, and what the resident can do today. */
  text: string;
  planned: string[];
  actions?: { label: string; onPress: () => void }[];
}

/** A health service that is planned but not working. It takes no details and promises no date, price or benefit. */
export function ComingSoon({ icon, color, title, text, planned, actions = [] }: ComingSoonProps) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Ionicons name={icon} size={44} color={color} />
        <Text style={[styles.badge, { color, borderColor: color }]}>Coming soon</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.text}>{text}</Text>
      </View>
      <View style={styles.planned}>
        <Text style={styles.heading}>What is planned</Text>
        {planned.map(item => <Text key={item} style={styles.item}>• {item}</Text>)}
      </View>
      {actions.map(action => (
        <TouchableOpacity key={action.label} style={[styles.button, { backgroundColor: color }]} onPress={action.onPress} accessibilityRole="button">
          <Text style={styles.buttonText}>{action.label}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 24, alignItems: "center", gap: 10, borderWidth: 1, borderColor: "#E5E7EB" },
  badge: { fontSize: 12, fontWeight: "700", borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, overflow: "hidden" },
  title: { fontSize: 20, fontWeight: "800", color: "#111827", textAlign: "center" },
  text: { fontSize: 14, color: "#4B5563", textAlign: "center", lineHeight: 21 },
  planned: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, gap: 8, borderWidth: 1, borderColor: "#E5E7EB" },
  heading: { fontSize: 15, fontWeight: "700", color: "#111827" },
  item: { fontSize: 14, color: "#374151", lineHeight: 20 },
  button: { borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
});
