import React, { useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS, RADIUS, FONTS, THEMES, SPACING } from "@/constants/config";
import { getSafeErrorMessage } from "@/security/errorHandler";
import { ownItem, wellnessService, withQuantity } from "@/services/wellnessService";
import { MealItemDto, MealType, UnknownFood } from "@/types/wellness";

const MEAL_TYPES: { key: MealType; label: string; icon: any; color: string; bg: string }[] = [
  { key: "BREAKFAST", label: "Breakfast", icon: "sunny", color: "#F97316", bg: "#FFF7ED" },
  { key: "LUNCH", label: "Lunch", icon: "restaurant", color: "#10B981", bg: "#ECFDF5" },
  { key: "DINNER", label: "Dinner", icon: "moon", color: "#3B82F6", bg: "#EFF6FF" },
  { key: "SNACK", label: "Snack", icon: "cafe", color: "#8B5CF6", bg: "#F5F3FF" },
];

/** A food that was not found: the member can pick a close match or type the calories. */
function UnknownFoodRow({ food, onPick, onAdd, onSkip }: {
  food: UnknownFood;
  onPick: (name: string) => void;
  onAdd: (calories: number) => void;
  onSkip: () => void;
}) {
  const [calories, setCalories] = useState("");
  const kcal = Number(calories);
  const ok = calories.trim() !== "" && Number.isInteger(kcal) && kcal >= 0 && kcal <= 10000;
  return (
    <View style={styles.unknownRow}>
      <View style={styles.unknownHeader}>
        <Text style={styles.unknownName}>{food.text}</Text>
        <TouchableOpacity onPress={onSkip} accessibilityLabel={`Leave out ${food.text}`} hitSlop={8}>
          <Ionicons name="close" size={16} color="#92400E" />
        </TouchableOpacity>
      </View>
      {food.similar.length > 0 && (
        <View style={styles.suggestionChips}>
          <Text style={styles.unknownHint}>Did you mean</Text>
          {food.similar.map((name) => (
            <TouchableOpacity key={name} style={styles.chip} onPress={() => onPick(name)}>
              <Text style={styles.chipText}>{name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      <View style={styles.unknownAdd}>
        <TextInput
          style={styles.kcalInput}
          value={calories}
          onChangeText={setCalories}
          keyboardType="number-pad"
          placeholder="Calories, if you know"
          placeholderTextColor="#94A3B8"
          accessibilityLabel={`Calories in ${food.text}`}
          maxLength={5}
        />
        <TouchableOpacity style={[styles.addBtn, !ok && styles.analyzeBtnDisabled]} disabled={!ok} onPress={() => onAdd(kcal)}>
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function LogMealScreen() {
  const router = useRouter();
  const [selectedMeal, setSelectedMeal] = useState<MealType>("LUNCH");
  const [inputText, setInputText] = useState("");
  const [reading, setReading] = useState(false);
  const [items, setItems] = useState<MealItemDto[]>([]);
  const [notFound, setNotFound] = useState<UnknownFood[]>([]);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<MealItemDto[] | null>(null);
  const [searching, setSearching] = useState(false);
  // What was typed for the foods now on screen, kept with the saved meal.
  const [typed, setTyped] = useState<string[]>([]);

  const read = async (text: string): Promise<boolean> => {
    setReading(true);
    try {
      const result = await wellnessService.readMeal(text, selectedMeal);
      setItems((prev) => [...prev, ...result.items]);
      setNotFound((prev) => [...prev, ...result.notFound]);
      return true;
    } catch (e) {
      Alert.alert("Could not look up your meal", getSafeErrorMessage(e));
      return false;
    } finally {
      setReading(false);
    }
  };

  const handleRead = async () => {
    const text = inputText.trim();
    if (text && await read(text)) {
      setTyped((prev) => [...prev, text]);
      setInputText("");
    }
  };

  const handleSearch = async () => {
    if (!search.trim()) return;
    setSearching(true);
    try {
      setFound(await wellnessService.searchFood(search.trim()));
    } catch (e) {
      Alert.alert("Could not search", getSafeErrorMessage(e));
    } finally {
      setSearching(false);
    }
  };

  const handleSave = async () => {
    if (items.length === 0) return;
    setSaving(true);
    try {
      await wellnessService.logMeal({ mealType: selectedMeal, items, typed: typed.join(", ").slice(0, 1000) || undefined });
      Alert.alert("Saved!", "Your meal has been logged successfully.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Could not save your meal", getSafeErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const dropUnknown = (food: UnknownFood) => setNotFound((prev) => prev.filter((f) => f !== food));

  const removeItem = (id: string) => setItems((prev) => prev.filter((i) => i.id !== id));

  const changeQuantity = (id: string, delta: number) => setItems((prev) => prev.map((item) =>
    item.id !== id || item.quantity + delta < 0.5 ? item : withQuantity(item, item.quantity + delta)));

  const totals = items.reduce((acc, item) => ({
    calories: acc.calories + item.calories,
    protein: acc.protein + item.protein,
    carbs: acc.carbs + item.carbs,
    fat: acc.fat + item.fat,
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 });

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Log Meal</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Meal Type Selector */}
        <View style={styles.mealSelector}>
          {MEAL_TYPES.map((mt) => (
            <TouchableOpacity
              key={mt.key}
              style={[styles.mealTab, selectedMeal === mt.key && { backgroundColor: mt.bg, borderColor: mt.color }]}
              onPress={() => setSelectedMeal(mt.key)}
            >
              <Ionicons name={mt.icon} size={18} color={selectedMeal === mt.key ? mt.color : "#94A3B8"} />
              <Text style={[styles.mealTabText, selectedMeal === mt.key && { color: mt.color }]}>{mt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Typed meal */}
        <View style={styles.aiSection}>
          <View style={styles.aiHeader}>
            <Ionicons name="create-outline" size={18} color={THEMES.wellness.primary} />
            <Text style={styles.aiTitle}>Describe your meal</Text>
          </View>
          <Text style={styles.aiHint}>
            Type each food and how much, e.g. "2 idlis, sambar and tea" or "1 cup rice, dal and 2 rotis"
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={inputText}
              onChangeText={setInputText}
              placeholder="What did you eat?"
              placeholderTextColor="#94A3B8"
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              style={[styles.analyzeBtn, (!inputText.trim() || reading) && styles.analyzeBtnDisabled]}
              onPress={handleRead}
              disabled={!inputText.trim() || reading}
              accessibilityLabel="Look up these foods"
            >
              {reading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Foods that are not in the list: never guessed */}
        {notFound.length > 0 && (
          <View style={styles.unknownCard}>
            <Text style={styles.unknownTitle}>Not found in the food list</Text>
            <Text style={styles.unknownHint}>These are not counted unless you add them.</Text>
            {notFound.map((food, i) => (
              <UnknownFoodRow
                key={`${food.text}-${i}`}
                food={food}
                onPick={async (name) => { if (await read(name)) dropUnknown(food); }}
                onAdd={(calories) => { setItems((prev) => [...prev, ownItem(food.text, calories)]); dropUnknown(food); }}
                onSkip={() => dropUnknown(food)}
              />
            ))}
          </View>
        )}

        {/* Foods in this meal */}
        {items.length > 0 && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Your meal</Text>

            {/* Items */}
            {items.map((item) => (
              <View key={item.id} style={styles.resultItem}>
                <View style={styles.resultItemInfo}>
                  <Text style={styles.resultItemName}>{item.name}</Text>
                  <Text style={styles.resultItemMeta}>
                    {item.calories} kcal | {item.addedByMember ? "calories entered by you" : `P: ${item.protein}g  C: ${item.carbs}g  F: ${item.fat}g`}
                  </Text>
                </View>
                <View style={styles.qtyControl}>
                  <TouchableOpacity style={styles.qtyBtn} onPress={() => changeQuantity(item.id, -0.5)} accessibilityLabel={`Less ${item.name}`}>
                    <Ionicons name="remove" size={14} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  <Text style={styles.qtyValue}>{item.quantity} {item.servingUnit}</Text>
                  <TouchableOpacity style={styles.qtyBtn} onPress={() => changeQuantity(item.id, 0.5)} accessibilityLabel={`More ${item.name}`}>
                    <Ionicons name="add" size={14} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.removeBtn} onPress={() => removeItem(item.id)} accessibilityLabel={`Remove ${item.name}`}>
                    <Ionicons name="close" size={14} color={COLORS.error} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            {/* Totals */}
            <View style={styles.totalsRow}>
              <View style={styles.totalItem}>
                <Text style={styles.totalValue}>{Math.round(totals.calories)}</Text>
                <Text style={styles.totalLabel}>kcal</Text>
              </View>
              <View style={styles.totalItem}>
                <Text style={[styles.totalValue, { color: "#3B82F6" }]}>{Math.round(totals.protein)}g</Text>
                <Text style={styles.totalLabel}>Protein</Text>
              </View>
              <View style={styles.totalItem}>
                <Text style={[styles.totalValue, { color: "#F97316" }]}>{Math.round(totals.carbs)}g</Text>
                <Text style={styles.totalLabel}>Carbs</Text>
              </View>
              <View style={styles.totalItem}>
                <Text style={[styles.totalValue, { color: "#8B5CF6" }]}>{Math.round(totals.fat)}g</Text>
                <Text style={styles.totalLabel}>Fat</Text>
              </View>
            </View>

            {/* Save Button */}
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.8}>
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Save to Food Journal</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Look up one food */}
        <View style={styles.suggestionsCard}>
          <Text style={styles.suggestionsTitle}>Find a food</Text>
          <View style={styles.unknownAdd}>
            <TextInput
              style={styles.kcalInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Search the food list"
              placeholderTextColor="#94A3B8"
              returnKeyType="search"
              onSubmitEditing={handleSearch}
              maxLength={50}
            />
            <TouchableOpacity style={[styles.addBtn, (!search.trim() || searching) && styles.analyzeBtnDisabled]} disabled={!search.trim() || searching} onPress={handleSearch}>
              <Text style={styles.addBtnText}>{searching ? "..." : "Search"}</Text>
            </TouchableOpacity>
          </View>
          {found?.length === 0 && <Text style={styles.resultItemMeta}>No food with that name in the list yet.</Text>}
          {found?.map((food) => (
            <TouchableOpacity key={food.id} style={styles.resultItem} onPress={() => { setItems((prev) => [...prev, food]); setFound(null); setSearch(""); }}>
              <View style={styles.resultItemInfo}>
                <Text style={styles.resultItemName}>{food.name}</Text>
                <Text style={styles.resultItemMeta}>{food.quantity} {food.servingUnit} | {food.calories} kcal</Text>
              </View>
              <Ionicons name="add-circle" size={22} color={THEMES.wellness.primary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Suggestions */}
        {items.length === 0 && notFound.length === 0 && (
          <View style={styles.suggestionsCard}>
            <Text style={styles.suggestionsTitle}>Quick suggestions</Text>
            <View style={styles.suggestionChips}>
              {[
                "2 idlis, sambar and tea",
                "1 cup rice, dal, 2 rotis and curd",
                "poha and tea",
                "2 dosas and sambar",
                "chicken biryani",
                "2 boiled eggs and a banana",
              ].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={styles.chip}
                  onPress={() => { setInputText(s); }}
                >
                  <Text style={styles.chipText}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 52, paddingBottom: 12, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E2E8F0" },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#F1F5F9", justifyContent: "center", alignItems: "center" },
  headerTitle: { fontSize: 18, fontFamily: FONTS.displayBold, color: COLORS.text },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14 },

  mealSelector: { flexDirection: "row", gap: 8 },
  mealTab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 10, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: "#E2E8F0", backgroundColor: "#FFFFFF" },
  mealTabText: { fontSize: 11, fontFamily: FONTS.semiBold, color: "#94A3B8" },

  aiSection: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, gap: 8, borderWidth: 1, borderColor: THEMES.wellness.accentBorder, ...SHADOWS.card },
  aiHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  aiTitle: { fontSize: 15, fontFamily: FONTS.displayBold, color: COLORS.text },
  aiHint: { fontSize: 12, fontFamily: FONTS.regular, color: COLORS.textMuted },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  input: { flex: 1, backgroundColor: "#F8FAFC", borderRadius: RADIUS.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: FONTS.regular, color: COLORS.text, borderWidth: 1, borderColor: "#E2E8F0", minHeight: 48, maxHeight: 100, textAlignVertical: "top" },
  analyzeBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: THEMES.wellness.primary, justifyContent: "center", alignItems: "center", ...SHADOWS.glowEmerald },
  analyzeBtnDisabled: { backgroundColor: "#CBD5E1" },

  unknownCard: { backgroundColor: "#FFFBEB", borderRadius: RADIUS.squircle, padding: 16, gap: 10, borderWidth: 1, borderColor: "#FDE68A" },
  unknownTitle: { fontSize: 15, fontFamily: FONTS.displayBold, color: "#92400E" },
  unknownHint: { fontSize: 12, fontFamily: FONTS.regular, color: "#78350F" },
  unknownRow: { gap: 8, borderTopWidth: 1, borderTopColor: "#FDE68A", paddingTop: 10 },
  unknownHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  unknownName: { flex: 1, fontSize: 14, fontFamily: FONTS.semiBold, color: COLORS.text },
  unknownAdd: { flexDirection: "row", gap: 8 },
  kcalInput: { flex: 1, minWidth: 0, backgroundColor: "#FFFFFF", borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, fontFamily: FONTS.regular, color: COLORS.text, borderWidth: 1, borderColor: "#E2E8F0" },
  addBtn: { justifyContent: "center", paddingHorizontal: 16, borderRadius: RADIUS.md, backgroundColor: THEMES.wellness.primary },
  addBtnText: { fontSize: 13, fontFamily: FONTS.bold, color: "#FFFFFF" },

  resultCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, gap: 12, borderWidth: 1, borderColor: "#E2E8F0", ...SHADOWS.card },
  resultTitle: { fontSize: 15, fontFamily: FONTS.displayBold, color: COLORS.text },

  resultItem: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
  resultItemInfo: { flex: 1 },
  resultItemName: { fontSize: 14, fontFamily: FONTS.semiBold, color: COLORS.text },
  resultItemMeta: { fontSize: 11, fontFamily: FONTS.regular, color: COLORS.textMuted, marginTop: 2 },
  qtyControl: { flexDirection: "row", alignItems: "center", gap: 4 },
  qtyBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: "#F1F5F9", justifyContent: "center", alignItems: "center" },
  qtyValue: { fontSize: 12, fontFamily: FONTS.medium, color: COLORS.text, minWidth: 60, textAlign: "center" },
  removeBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: "#FEE2E2", justifyContent: "center", alignItems: "center", marginLeft: 4 },


  totalsRow: { flexDirection: "row", justifyContent: "space-around", backgroundColor: "#F8FAFC", borderRadius: RADIUS.md, paddingVertical: 12 },
  totalItem: { alignItems: "center" },
  totalValue: { fontSize: 18, fontFamily: FONTS.displayBold, color: THEMES.wellness.primaryDark },
  totalLabel: { fontSize: 10, fontFamily: FONTS.regular, color: COLORS.textMuted },


  saveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: THEMES.wellness.primary, paddingVertical: 14, borderRadius: RADIUS.md, ...SHADOWS.glowEmerald },
  saveBtnText: { color: "#FFFFFF", fontSize: 15, fontFamily: FONTS.bold },

  suggestionsCard: { backgroundColor: "#FFFFFF", borderRadius: RADIUS.squircle, padding: 16, gap: 10, borderWidth: 1, borderColor: "#E2E8F0", ...SHADOWS.card },
  suggestionsTitle: { fontSize: 14, fontFamily: FONTS.semiBold, color: COLORS.text },
  suggestionChips: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  chip: { backgroundColor: THEMES.wellness.bg, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: THEMES.wellness.accentBorder },
  chipText: { fontSize: 12, fontFamily: FONTS.medium, color: THEMES.wellness.primaryDark },
});
