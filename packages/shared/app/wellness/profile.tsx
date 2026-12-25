import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS, RADIUS, FONTS, THEMES } from "@/constants/config";
import { getSafeErrorMessage } from "@/security/errorHandler";
import { wellnessService } from "@/services/wellnessService";
import { ActivityLevel, GoalType, WellnessProfileDto, NutritionGoalDto } from "@/types/wellness";

const GOAL_LABELS: Record<string, string> = {
  WEIGHT_LOSS: "Weight Loss",
  WEIGHT_GAIN: "Weight Gain",
  MAINTAIN: "Maintain Weight",
  MUSCLE_GAIN: "Muscle Gain",
  GENERAL_WELLNESS: "General Wellness",
};

const ACTIVITY_LABELS: Record<string, string> = {
  SEDENTARY: "Sedentary",
  LIGHTLY_ACTIVE: "Lightly Active",
  MODERATELY_ACTIVE: "Moderately Active",
  VERY_ACTIVE: "Very Active",
  EXTRA_ACTIVE: "Extra Active",
};

const COACHING_LABELS: Record<string, string> = {
  GENTLE: "Gentle & Supportive",
  MOTIVATIONAL: "Motivational",
  STRICT: "Strict & Disciplined",
  DATA_FOCUSED: "Data-Focused",
};

const GENDER_LABELS: Record<string, string> = { FEMALE: "Female", MALE: "Male", OTHER: "Other" };

type NumberField = "heightCm" | "weightKg" | "targetWeightKg" | "age" | "dailyCalorieTarget" | "dailyProteinTarget"
  | "dailyCarbsTarget" | "dailyFatTarget" | "dailyWaterTargetMl";

/** `whole` fields are stored without decimals. */
const NUMBER_FIELDS: { key: NumberField; label: string; min: number; max: number; whole?: boolean }[] = [
  { key: "heightCm", label: "Height (cm)", min: 50, max: 250 },
  { key: "weightKg", label: "Weight (kg)", min: 2, max: 400 },
  { key: "targetWeightKg", label: "Target weight (kg)", min: 2, max: 400 },
  { key: "age", label: "Age", min: 1, max: 120, whole: true },
  { key: "dailyCalorieTarget", label: "Calories a day (kcal)", min: 800, max: 6000, whole: true },
  { key: "dailyProteinTarget", label: "Protein a day (g)", min: 1, max: 500, whole: true },
  { key: "dailyCarbsTarget", label: "Carbs a day (g)", min: 1, max: 1000, whole: true },
  { key: "dailyFatTarget", label: "Fat a day (g)", min: 1, max: 500, whole: true },
  { key: "dailyWaterTargetMl", label: "Water a day (ml)", min: 250, max: 8000, whole: true },
];

function Choices({ label, options, value, onChange }: {
  label: string;
  options: Record<string, string>;
  value?: string | null;
  onChange: (v: string) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.choices}>
        {Object.entries(options).map(([key, name]) => (
          <TouchableOpacity
            key={key}
            style={[styles.choice, value === key && styles.choiceOn]}
            onPress={() => onChange(key)}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === key }}
          >
            <Text style={[styles.choiceText, value === key && styles.choiceTextOn]}>{name}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function ProfileForm({ profile, onSaved, onCancel }: {
  profile: WellnessProfileDto;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<WellnessProfileDto>(profile);
  const [numbers, setNumbers] = useState<Record<string, string>>(() =>
    Object.fromEntries(NUMBER_FIELDS.map((f) => [f.key, profile[f.key] == null ? "" : String(profile[f.key])])));
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const body: WellnessProfileDto = { ...draft, dietaryRestrictions: draft.dietaryRestrictions?.trim() || null, allergies: draft.allergies?.trim() || null };
    for (const f of NUMBER_FIELDS) {
      const typed = (numbers[f.key] ?? "").trim();
      const n = Number(typed);
      if (typed && (!Number.isFinite(n) || n < f.min || n > f.max || (f.whole && !Number.isInteger(n)))) {
        Alert.alert("Check your details", `${f.label} must be ${f.whole ? "a whole number " : ""}between ${f.min} and ${f.max}.`);
        return;
      }
      body[f.key] = typed ? n : null;
    }
    setSaving(true);
    try {
      await wellnessService.updateProfile(body);
      onSaved();
    } catch (e) {
      Alert.alert("Could not save your profile", getSafeErrorMessage(e));
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>About you</Text>
        <Choices label="Goal" options={GOAL_LABELS} value={draft.goalType} onChange={(v) => setDraft({ ...draft, goalType: v as GoalType })} />
        <Choices label="Activity" options={ACTIVITY_LABELS} value={draft.activityLevel} onChange={(v) => setDraft({ ...draft, activityLevel: v as ActivityLevel })} />
        <Choices label="Gender" options={GENDER_LABELS} value={draft.gender} onChange={(v) => setDraft({ ...draft, gender: v })} />
        <View style={styles.statsGrid}>
          {NUMBER_FIELDS.map((f) => (
            <View key={f.key} style={{ width: "47%", gap: 4 }}>
              <Text style={styles.fieldLabel}>{f.label}</Text>
              <TextInput
                style={styles.input}
                value={numbers[f.key] ?? ""}
                onChangeText={(t) => setNumbers({ ...numbers, [f.key]: t })}
                keyboardType={f.whole ? "number-pad" : "decimal-pad"}
                accessibilityLabel={f.label}
                maxLength={6}
              />
            </View>
          ))}
        </View>
        <Text style={styles.fieldLabel}>Diet, e.g. vegetarian, Jain</Text>
        <TextInput style={styles.input} value={draft.dietaryRestrictions ?? ""} onChangeText={(t) => setDraft({ ...draft, dietaryRestrictions: t })} accessibilityLabel="Diet" maxLength={250} />
        <Text style={styles.fieldLabel}>Allergies</Text>
        <TextInput style={styles.input} value={draft.allergies ?? ""} onChangeText={(t) => setDraft({ ...draft, allergies: t })} accessibilityLabel="Allergies" maxLength={250} />
      </View>
      <TouchableOpacity style={[styles.primaryBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
        {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Save</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={styles.secondaryBtn} onPress={onCancel} disabled={saving}>
        <Text style={styles.secondaryBtnText}>Cancel</Text>
      </TouchableOpacity>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const shown = (value: number | null | undefined, unit: string) => (value == null ? "Not set" : `${value} ${unit}`);

export default function WellnessProfileScreen() {
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<WellnessProfileDto | null>(null);
  const [goals, setGoals] = useState<NutritionGoalDto | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [p, g] = await Promise.allSettled([wellnessService.getProfile(), wellnessService.getGoals()]);
    setProfile(p.status === "fulfilled" ? p.value : null);
    setGoals(g.status === "fulfilled" ? g.value : null);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={THEMES.wellness.primary} /></View>;
  }

  if (!profile) {
    return (
      <View style={styles.loading}>
        <Ionicons name="cloud-offline-outline" size={48} color="#CBD5E1" />
        <Text style={styles.cardTitle}>Your profile could not be loaded</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={load}>
          <Text style={styles.primaryBtnText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (editing) {
    return <ProfileForm profile={profile} onSaved={() => { setEditing(false); load(); }} onCancel={() => setEditing(false)} />;
  }

  const bmi = profile.heightCm && profile.weightKg
    ? (profile.weightKg / ((profile.heightCm / 100) ** 2)).toFixed(1)
    : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatarCircle}>
          <Ionicons name="person" size={32} color={THEMES.wellness.primary} />
        </View>
        <Text style={styles.profileTitle}>Your Wellness Profile</Text>
        <View style={styles.profilePills}>
          <View style={[styles.pill, { backgroundColor: THEMES.wellness.bg }]}>
            <Text style={[styles.pillText, { color: THEMES.wellness.primaryDark }]}>{profile.goalType ? GOAL_LABELS[profile.goalType] : "No goal set"}</Text>
          </View>
          <View style={[styles.pill, { backgroundColor: "#EFF6FF" }]}>
            <Text style={[styles.pillText, { color: "#3B82F6" }]}>{profile.activityLevel ? ACTIVITY_LABELS[profile.activityLevel] : "Activity not set"}</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.primaryBtn} onPress={() => setEditing(true)}>
        <Text style={styles.primaryBtnText}>Edit Profile & Goals</Text>
      </TouchableOpacity>

      {/* Body Stats */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Body Stats</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{shown(profile.weightKg, "kg")}</Text>
            <Text style={styles.statLabel}>Current Weight</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{shown(profile.targetWeightKg, "kg")}</Text>
            <Text style={styles.statLabel}>Target Weight</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{shown(profile.heightCm, "cm")}</Text>
            <Text style={styles.statLabel}>Height</Text>
          </View>
          {bmi && (
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{bmi}</Text>
              <Text style={styles.statLabel}>BMI</Text>
            </View>
          )}
        </View>
      </View>

      {/* Nutrition Goals */}
      {goals && <View style={styles.card}>
        <Text style={styles.cardTitle}>Daily Nutrition Goals</Text>
        <View style={styles.goalsList}>
          {[
            { label: "Calories", value: `${goals.calorieTarget} kcal`, color: THEMES.wellness.primary },
            { label: "Protein", value: `${goals.proteinTarget}g`, color: "#3B82F6" },
            { label: "Carbs", value: `${goals.carbsTarget}g`, color: "#F97316" },
            { label: "Fat", value: `${goals.fatTarget}g`, color: "#8B5CF6" },
            { label: "Water", value: `${(goals.waterTarget / 1000).toFixed(1)}L`, color: "#06B6D4" },
          ].map((g) => (
            <View key={g.label} style={styles.goalRow}>
              <View style={[styles.goalDot, { backgroundColor: g.color }]} />
              <Text style={styles.goalLabel}>{g.label}</Text>
              <Text style={[styles.goalValue, { color: g.color }]}>{g.value}</Text>
            </View>
          ))}
        </View>
      </View>}

      {/* Preferences */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Preferences</Text>
        <View style={styles.prefRow}>
          <Ionicons name="leaf-outline" size={18} color={COLORS.textSecondary} />
          <Text style={styles.prefLabel}>Diet</Text>
          <Text style={styles.prefValue}>{profile.dietaryRestrictions || "Not set"}</Text>
        </View>
        <View style={styles.prefRow}>
          <Ionicons name="warning-outline" size={18} color={COLORS.textSecondary} />
          <Text style={styles.prefLabel}>Allergies</Text>
          <Text style={styles.prefValue}>{profile.allergies || "Not set"}</Text>
        </View>
        {profile.coachingStyle && (
          <View style={styles.prefRow}>
            <Ionicons name="chatbubbles-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.prefLabel}>Coaching Style</Text>
            <Text style={styles.prefValue}>{COACHING_LABELS[profile.coachingStyle]}</Text>
          </View>
        )}
        {profile.sharingPreference && (
          <View style={styles.prefRow}>
            <Ionicons name="eye-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.prefLabel}>Visibility</Text>
            <Text style={styles.prefValue}>{profile.sharingPreference.replace(/_/g, " ")}</Text>
          </View>
        )}
      </View>

      {/* Privacy Notice */}
      <View style={styles.privacyCard}>
        <Ionicons name="shield-checkmark" size={18} color="#059669" />
        <Text style={styles.privacyText}>
          Your nutrition data is private. Only you control who can see your meals, weight, and health goals.
        </Text>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 16, gap: 14 },
  loading: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12, backgroundColor: "#F8FAFC" },

  profileCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 24, alignItems: "center", gap: 10, borderWidth: 1, borderColor: "#E2E8F0", ...SHADOWS.card },
  avatarCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: THEMES.wellness.accentLight, justifyContent: "center", alignItems: "center" },
  profileTitle: { fontSize: 18, fontFamily: FONTS.displayBold, color: COLORS.text },
  profilePills: { flexDirection: "row", gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full },
  pillText: { fontSize: 12, fontFamily: FONTS.semiBold },

  card: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, gap: 12, borderWidth: 1, borderColor: "#E2E8F0", ...SHADOWS.card },
  cardTitle: { fontSize: 15, fontFamily: FONTS.displayBold, color: COLORS.text },

  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statItem: { width: "47%", backgroundColor: "#F8FAFC", borderRadius: RADIUS.md, padding: 12, alignItems: "center", gap: 2 },
  statValue: { fontSize: 20, fontFamily: FONTS.displayBold, color: THEMES.wellness.primaryDark },
  statLabel: { fontSize: 11, fontFamily: FONTS.regular, color: COLORS.textMuted },

  goalsList: { gap: 8 },
  goalRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  goalDot: { width: 8, height: 8, borderRadius: 4 },
  goalLabel: { flex: 1, fontSize: 14, fontFamily: FONTS.medium, color: COLORS.text },
  goalValue: { fontSize: 15, fontFamily: FONTS.displayBold },

  prefRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
  prefLabel: { flex: 1, fontSize: 13, fontFamily: FONTS.medium, color: COLORS.text },
  prefValue: { fontSize: 13, fontFamily: FONTS.semiBold, color: COLORS.textSecondary },

  fieldLabel: { fontSize: 12, fontFamily: FONTS.medium, color: COLORS.textSecondary },
  input: { backgroundColor: "#F8FAFC", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: FONTS.regular, color: COLORS.text, borderWidth: 1, borderColor: "#E2E8F0" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: "#E2E8F0", backgroundColor: "#FFFFFF" },
  choiceOn: { backgroundColor: THEMES.wellness.primary, borderColor: THEMES.wellness.primary },
  choiceText: { fontSize: 12, fontFamily: FONTS.medium, color: COLORS.textSecondary },
  choiceTextOn: { color: "#FFFFFF" },
  primaryBtn: { backgroundColor: THEMES.wellness.primary, borderRadius: RADIUS.md, paddingVertical: 14, paddingHorizontal: 24, alignItems: "center" },
  primaryBtnText: { fontSize: 14, fontFamily: FONTS.bold, color: "#FFFFFF" },
  secondaryBtn: { paddingVertical: 12, alignItems: "center" },
  secondaryBtnText: { fontSize: 14, fontFamily: FONTS.semiBold, color: COLORS.textSecondary },

  privacyCard: { flexDirection: "row", gap: 8, backgroundColor: "#ECFDF5", borderRadius: RADIUS.md, padding: 12, alignItems: "flex-start" },
  privacyText: { flex: 1, fontSize: 12, fontFamily: FONTS.regular, color: "#065F46", lineHeight: 18 },
});
