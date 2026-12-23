import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Modal, TextInput, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { healthService } from "@/services/healthService";
import { FamilyMemberDto, FamilyRelationship } from "@/types/health";

export default function FamilyHealthScreen() {
  const [family, setFamily] = useState<FamilyMemberDto[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState<FamilyRelationship>("CHILD");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");

  useEffect(() => {
    healthService.getFamilyMembers().then(setFamily);
  }, []);

  const handleAddMember = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Please enter full name");
      return;
    }
    if (dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      Alert.alert("Error", "Enter the date of birth as YYYY-MM-DD");
      return;
    }
    try {
      const created = await healthService.addFamilyMember({
        fullName: name.trim(),
        relationship,
        dateOfBirth: dateOfBirth || undefined,
        bloodGroup: bloodGroup.trim() || undefined,
      });
      setFamily(prev => [...prev, created]);
      setShowAddModal(false);
      setName("");
      setDateOfBirth("");
      setBloodGroup("");
    } catch (err) {
      Alert.alert("Not saved", (err as Error).message);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.privacyBanner}>
          <Ionicons name="lock-closed" size={18} color="#0F766E" />
          <Text style={styles.privacyText}>
            Privacy Rule: Family medical records are never shared automatically. Each family profile operates with strict isolated consent.
          </Text>
        </View>

        <View style={styles.headerRow}>
          <Text style={styles.sectionHeader}>Family Profiles ({family.length})</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add Member</Text>
          </TouchableOpacity>
        </View>

        {family.map(m => (
          <View key={m.id} style={styles.card}>
            <View style={styles.topRow}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={24} color="#0D9488" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{m.fullName}</Text>
                <Text style={styles.rel}>{[m.relationship, m.dateOfBirth && `born ${m.dateOfBirth}`, m.bloodGroup && `blood group ${m.bloodGroup}`].filter(Boolean).join(" • ")}</Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Add Member Modal */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Family Member</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Maya Varma"
              value={name}
              onChangeText={setName}
            />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Relationship</Text>
                <View style={styles.relWrap}>
                  {(["CHILD", "SPOUSE", "PARENT", "DEPENDENT"] as FamilyRelationship[]).map(r => (
                    <TouchableOpacity
                      key={r}
                      style={[styles.relOption, relationship === r && styles.relOptionActive]}
                      onPress={() => setRelationship(r)}
                    >
                      <Text style={[styles.relOptionText, relationship === r && { color: "#FFFFFF", fontWeight: "700" }]}>{r}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <Text style={styles.label}>Date of birth (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              value={dateOfBirth}
              onChangeText={setDateOfBirth}
              maxLength={10}
            />

            <Text style={styles.label}>Blood group (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. O+"
              value={bloodGroup}
              onChangeText={setBloodGroup}
              maxLength={10}
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleAddMember}>
              <Text style={styles.saveBtnText}>Save Family Profile</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14 },
  privacyBanner: { backgroundColor: "#F0FDFA", borderWidth: 1, borderColor: "#99F6E4", padding: 12, borderRadius: 12, flexDirection: "row", gap: 10, alignItems: "center" },
  privacyText: { fontSize: 12, color: "#115E59", flex: 1, lineHeight: 17 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  sectionHeader: { fontSize: 16, fontWeight: "bold", color: "#111827" },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#0D9488", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  card: { backgroundColor: "#FFFFFF", padding: 16, borderRadius: 14, borderWidth: 1, borderColor: "#E5E7EB", gap: 10 },
  topRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#CCFBF1", justifyContent: "center", alignItems: "center" },
  name: { fontSize: 16, fontWeight: "bold", color: "#111827" },
  rel: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  modalTitle: { fontSize: 17, fontWeight: "800", color: "#0F172A" },
  label: { fontSize: 12, fontWeight: "700", color: "#475569" },
  input: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, backgroundColor: "#F8FAFC" },
  relWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  relOption: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 6, backgroundColor: "#F1F5F9" },
  relOptionActive: { backgroundColor: "#0D9488" },
  relOptionText: { fontSize: 11, color: "#475569", fontWeight: "600" },
  saveBtn: { backgroundColor: "#0D9488", paddingVertical: 14, borderRadius: 12, alignItems: "center", marginTop: 8 },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" }
});
