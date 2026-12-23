import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, Linking, Modal } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { healthService } from "@/services/healthService";
import { LoadFailed } from "@/components/common/LoadFailed";
import { DoctorDto, ProviderCategory, ConsultationMode } from "@/types/health";

const CATEGORY_TABS: { id: ProviderCategory | "ALL"; label: string; icon: string }[] = [
  { id: "ALL", label: "All", icon: "grid-outline" },
  { id: "DOCTOR", label: "Doctors", icon: "medkit-outline" },
  { id: "CLINIC", label: "Clinics", icon: "business-outline" },
  { id: "DENTIST", label: "Dentists", icon: "happy-outline" },
  { id: "DIAGNOSTIC_CENTER", label: "Labs", icon: "flask-outline" },
  { id: "PHARMACY", label: "Pharmacy", icon: "bandage-outline" },
  { id: "PHYSIOTHERAPIST", label: "Physio", icon: "fitness-outline" },
  { id: "FITNESS_TRAINER", label: "Gym Trainers", icon: "barbell-outline" },
  { id: "HOME_CARE", label: "Home Care", icon: "home-outline" }
];

const DEPARTMENTS = [
  "All Depts",
  // Modern medicine
  "General Medicine", "Cardiology", "Orthopedics", "Pediatrics",
  "Gynecology", "Dermatology", "ENT", "Ophthalmology", "Neurology", "Psychiatry",
  "Gastroenterology", "Urology", "Nephrology", "Endocrinology", "Pulmonology",
  "Haematology", "Rheumatology", "Sexology", "Geriatric Medicine",
  "Diabetology", "Hepatology", "Pathology",
  // Paediatric sub-specialties
  "Paediatric Cardiology", "Paediatric Neurology", "Paediatric Orthopedics",
  "Paediatric ENT", "Paediatric Gastro", "Paediatric Oncology",
  // AYUSH
  "Ayurveda", "Homeopathy", "Unani", "Naturopathy",
];

const SORT_OPTIONS = [
  { id: "relevance", label: "Relevance" },
  { id: "rating", label: "Top Rated" },
  { id: "fee_asc", label: "Fee: Low→High" },
  { id: "experience", label: "Experience" },
] as const;

type SortOption = typeof SORT_OPTIONS[number]["id"];

const DISTANCE_OPTIONS = [
  { label: "All Distance", value: 999 },
  { label: "In-Campus", value: 0.1 },
  { label: "< 1 km", value: 1.0 },
  { label: "< 3 km", value: 3.0 },
  { label: "< 5 km", value: 5.0 }
];

const FEE_OPTIONS = [
  { label: "All Fees", min: 0, max: 99999 },
  { label: "Free (₹0)", min: 0, max: 0 },
  { label: "Under ₹500", min: 1, max: 500 },
  { label: "₹500 - ₹1000", min: 501, max: 1000 },
  { label: "₹1000+", min: 1001, max: 99999 }
];

const CONDITION_GROUPS = [
  { id: "cold-fever", label: "Cold & Fever", icon: "thermometer", color: "#DC2626", search: "General Medicine" },
  { id: "skin", label: "Skin & Hair", icon: "color-palette", color: "#DB2777", search: "Dermatology" },
  { id: "stomach", label: "Stomach Issues", icon: "nutrition", color: "#D97706", search: "Gastroenterology" },
  { id: "back-joint", label: "Back & Joints", icon: "body", color: "#7C3AED", search: "Orthopedics" },
  { id: "cardiac", label: "Heart Issues", icon: "heart", color: "#DC2626", search: "Cardiology" },
  { id: "sexual-health", label: "Sexual Health", icon: "person", color: "#059669", search: "Sexual Health" },
  { id: "pregnancy", label: "Pregnancy", icon: "woman", color: "#DB2777", search: "Gynecology" },
  { id: "conceiving", label: "Conceiving", icon: "people", color: "#2563EB", search: "Fertility" },
  { id: "child", label: "Child & Infant", icon: "happy", color: "#0D9488", search: "Pediatrics" },
  { id: "lab-report", label: "Report Analysis", icon: "document-text", color: "#4F46E5", search: "Lab Report" },
  { id: "weight", label: "Weight Loss", icon: "fitness", color: "#059669", search: "Nutrition" },
  { id: "not-sure", label: "I Don't Know", icon: "help-circle", color: "#6B7280", search: "" },
] as const;

const LANGUAGES = ["Any Language", "Hindi", "English", "Telugu", "Tamil", "Kannada", "Marathi", "Bengali", "Malayalam", "Gujarati"];

export default function HealthcareDirectoryScreen() {
  const router = useRouter();
  const { specialty, category } = useLocalSearchParams<{ specialty?: string; category?: ProviderCategory | "ALL" }>();
  const [providers, setProviders] = useState<DoctorDto[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<ProviderCategory | "ALL">(category ?? "ALL");
  const [searchQuery, setSearchQuery] = useState(specialty ?? "");
  const [selectedDistance, setSelectedDistance] = useState<number>(999);
  const [selectedFeeIndex, setSelectedFeeIndex] = useState<number>(0);
  const [availableTodayOnly, setAvailableTodayOnly] = useState(false);
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const [selectedDept, setSelectedDept] = useState("All Depts");
  const [selectedCondition, setSelectedCondition] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState("Any Language");
  const [sortBy, setSortBy] = useState<SortOption>("relevance");
  const [walkInOnly, setWalkInOnly] = useState(false);
  const [instantOnly, setInstantOnly] = useState(false);

  useEffect(() => {
    if (category) {
      setSelectedCategory(category);
    }
  }, [category]);

  const loadDoctors = () => {
    setLoadFailed(false);
    healthService.getDoctors().then(setProviders, () => setLoadFailed(true));
  };

  useEffect(() => {
    loadDoctors();
  }, []);

  const isWalkIn = (p: DoctorDto) => p.openNow === true;
  const isInstant = (p: DoctorDto) => isWalkIn(p) && p.consultationFee <= 600;

  const filtered = useMemo(() => {
    let result = providers.filter(p => {
      // Category filter
      if (selectedCategory !== "ALL" && p.category !== selectedCategory) {
        return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesSpecialty = p.specialty.toLowerCase().includes(q);
        const matchesClinic = p.clinicName.toLowerCase().includes(q);
        const matchesAddress = p.clinicAddress.toLowerCase().includes(q);
        if (!matchesName && !matchesSpecialty && !matchesClinic && !matchesAddress) {
          return false;
        }
      }

      // Distance
      if (selectedDistance !== 999) {
        const d = p.distanceKm ?? 999;
        if (d > selectedDistance) return false;
      }

      // Fee
      const feeRange = FEE_OPTIONS[selectedFeeIndex];
      if (p.consultationFee < feeRange.min || p.consultationFee > feeRange.max) {
        return false;
      }

      // Today
      if (availableTodayOnly) {
        const next = p.nextAvailableSlot.toLowerCase();
        if (!next.includes("today") && !next.includes("available on") && !next.includes("24x7")) {
          return false;
        }
      }

      // Open now
      if (openNowOnly && !p.openNow) {
        return false;
      }

      // Department filter
      if (selectedDept && selectedDept !== "All Depts") {
        const deptMatch = p.specialty?.toLowerCase().includes(selectedDept.toLowerCase()) ||
          p.department?.toLowerCase().includes(selectedDept.toLowerCase());
        if (!deptMatch) return false;
      }

      // Walk-in filter
      if (walkInOnly && !isWalkIn(p)) return false;

      // Instant confirmation filter
      if (instantOnly && !isInstant(p)) return false;

      return true;
    });

    // Sort
    if (sortBy === "rating") result = [...result].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    else if (sortBy === "fee_asc") result = [...result].sort((a, b) => a.consultationFee - b.consultationFee);
    else if (sortBy === "experience") result = [...result].sort((a, b) => b.experienceYears - a.experienceYears);

    return result;
  }, [providers, selectedCategory, searchQuery, selectedDistance, selectedFeeIndex, availableTodayOnly, openNowOnly, selectedDept, walkInOnly, instantOnly, sortBy]);

  return (
    <View style={styles.container}>
      {/* ── 1. EMERGENCY TOP ALERT ── */}
      <View style={styles.emergencyBar}>
        <View style={styles.emergencyLeft}>
          <Ionicons name="warning" size={18} color="#EF4444" />
          <Text style={styles.emergencyTitle}>Community SOS (24x7)</Text>
        </View>
        <TouchableOpacity
          style={styles.emergencyCallBtn}
          onPress={() => Linking.openURL("tel:+919876543210")}
        >
          <Ionicons name="call" size={13} color="#FFFFFF" />
          <Text style={styles.emergencyCallText}>Ambulance Gate 1</Text>
        </TouchableOpacity>
      </View>

      {/* ── 0b. SORT ROW ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sortScroll} contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}>
        {SORT_OPTIONS.map(opt => (
          <TouchableOpacity
            key={opt.id}
            style={[styles.sortChip, sortBy === opt.id && styles.sortChipActive]}
            onPress={() => setSortBy(opt.id)}
          >
            <Text style={[styles.sortChipText, sortBy === opt.id && styles.sortChipTextActive]}>{opt.label}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.sortChip, walkInOnly && styles.walkInChipActive]}
          onPress={() => setWalkInOnly(!walkInOnly)}
        >
          <Ionicons name="walk" size={11} color={walkInOnly ? "#FFFFFF" : "#059669"} />
          <Text style={[styles.sortChipText, walkInOnly && styles.sortChipTextActive]}>Walk-in</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.sortChip, instantOnly && styles.instantChipActive]}
          onPress={() => setInstantOnly(!instantOnly)}
        >
          <Ionicons name="flash" size={11} color={instantOnly ? "#FFFFFF" : "#D97706"} />
          <Text style={[styles.sortChipText, instantOnly && styles.sortChipTextActive]}>Instant</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ── 0c. WALK-IN URGENCY BANNER ── */}
      {walkInOnly && (
        <View style={styles.walkInBanner}>
          <Ionicons name="walk" size={16} color="#059669" />
          <Text style={styles.walkInBannerText}>Showing doctors available for same-day walk-in visits</Text>
        </View>
      )}

      {/* ── 1b. CONDITION GROUPS ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.conditionScroll} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {CONDITION_GROUPS.map(cg => {
          const isActive = selectedCondition === cg.id;
          return (
            <TouchableOpacity
              key={cg.id}
              style={[styles.condChip, isActive && { backgroundColor: cg.color + "20", borderColor: cg.color }]}
              onPress={() => {
                if (isActive) { setSelectedCondition(null); setSearchQuery(""); }
                else {
                  setSelectedCondition(cg.id);
                  if (cg.id === "not-sure") { router.push("/health/ai-assistant" as any); }
                  else { setSearchQuery(cg.search); }
                }
              }}
            >
              <Ionicons name={cg.icon as any} size={12} color={isActive ? cg.color : "#6B7280"} />
              <Text style={[styles.condChipText, isActive && { color: cg.color, fontWeight: "700" }]}>{cg.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── 2. SEARCH & FILTER ROW ── */}
      <View style={styles.searchRow}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color="#9CA3AF" />
          <TextInput
            style={styles.input}
            placeholder="Search doctor, clinic, specialty..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={16} color="#9CA3AF" />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          style={[styles.filterBtn, (selectedDistance !== 999 || selectedFeeIndex !== 0 || availableTodayOnly || openNowOnly) && styles.filterBtnActive]}
          onPress={() => setShowFiltersModal(true)}
        >
          <Ionicons name="filter" size={18} color={selectedDistance !== 999 || selectedFeeIndex !== 0 || availableTodayOnly || openNowOnly ? "#0D9488" : "#4B5563"} />
        </TouchableOpacity>
      </View>

      {/* ── 3. CATEGORY TABS HORIZONTAL SCROLL ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll} contentContainerStyle={styles.tabsContent}>
        {CATEGORY_TABS.map(tab => {
          const isActive = selectedCategory === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabChip, isActive && styles.tabChipActive]}
              onPress={() => setSelectedCategory(tab.id)}
            >
              <Ionicons
                name={tab.icon as any}
                size={14}
                color={isActive ? "#FFFFFF" : "#4B5563"}
              />
              <Text style={[styles.tabChipText, isActive && styles.tabChipTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── 3b. DEPARTMENT FILTER ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.deptScroll} contentContainerStyle={styles.tabsContent}>
        {DEPARTMENTS.map(dept => {
          const isActive = selectedDept === dept;
          return (
            <TouchableOpacity
              key={dept}
              style={[styles.deptChip, isActive && styles.deptChipActive]}
              onPress={() => setSelectedDept(dept)}
            >
              <Text style={[styles.deptChipText, isActive && styles.deptChipTextActive]}>{dept}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── 4. ZERO-LEAK PRIVACY BADGE ── */}
      <View style={styles.privacyBanner}>
        <Ionicons name="shield-checkmark" size={14} color="#0D9488" />
        <Text style={styles.privacyText}>
          Mana Privacy Shield: Searches & medical history are never shared.
        </Text>
      </View>

      {/* ── 5. PROVIDERS LIST ── */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {loadFailed ? (
          <LoadFailed onRetry={loadDoctors} message="Could not load doctors." />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={44} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>No healthcare providers found</Text>
            <Text style={styles.emptySubtitle}>Try adjusting your filters or search keywords.</Text>
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => {
                setSelectedCategory("ALL");
                setSearchQuery("");
                setSelectedDistance(999);
                setSelectedFeeIndex(0);
                setAvailableTodayOnly(false);
                setOpenNowOnly(false);
              }}
            >
              <Text style={styles.resetBtnText}>Reset Filters</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map(doc => (
            <TouchableOpacity
              key={doc.id}
              style={styles.card}
              onPress={() => router.push(`/health/doctors/${doc.id}`)}
              activeOpacity={0.88}
            >
              <View style={styles.topRow}>
                <View style={styles.avatarWrap}>
                  <Ionicons name="person" size={22} color="#0D9488" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Text style={styles.name}>{doc.name}</Text>
                    {doc.verifiedBadge && (
                      <View style={styles.verifiedBadge}>
                        <Text style={styles.verifiedText}>✓ Verified</Text>
                      </View>
                    )}
                    {isInstant(doc) && (
                      <View style={styles.instantBadge}>
                        <Ionicons name="flash" size={9} color="#FFFFFF" />
                        <Text style={styles.instantBadgeText}>Instant</Text>
                      </View>
                    )}
                    {isWalkIn(doc) && !isInstant(doc) && (
                      <View style={styles.walkInBadge}>
                        <Ionicons name="walk" size={9} color="#059669" />
                        <Text style={styles.walkInBadgeText}>Walk-in</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.specialty}>{doc.specialty}</Text>
                  <Text style={styles.quals}>
                    {[doc.qualifications.join(", "), `${doc.experienceYears} yrs exp`].filter(Boolean).join(" • ")}
                  </Text>
                </View>
                {doc.rating != null && (
                  <View style={styles.ratingBadge}>
                    <Text style={styles.ratingText}>⭐ {doc.rating}</Text>
                    <Text style={styles.reviewCountText}>({doc.reviewCount})</Text>
                  </View>
                )}
              </View>

              {/* Council & Registration Tag */}
              <View style={styles.regRow}>
                <Text style={styles.regLabel}>Reg: {doc.registrationNumber}</Text>
                <Text style={styles.regCouncil} numberOfLines={1}>{doc.medicalCouncil}</Text>
              </View>

              {/* Clinic Location & Distance */}
              <View style={styles.clinicRow}>
                <Ionicons name="location-outline" size={14} color="#6B7280" />
                <Text style={styles.clinicText} numberOfLines={1}>
                  {doc.clinicName} ({doc.clinicAddress})
                </Text>
                {doc.distanceKm !== undefined && (
                  <View style={styles.distBadge}>
                    <Text style={styles.distText}>
                      {doc.distanceKm === 0 ? "On-Campus" : `${doc.distanceKm} km`}
                    </Text>
                  </View>
                )}
              </View>

              {/* Accreditation Badges */}
              {doc.accreditations && doc.accreditations.length > 0 && (
                <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                  {doc.accreditations.map((a, i) => (
                    <View key={i} style={styles.accredBadge}>
                      <Ionicons name="shield-checkmark" size={10} color="#0D9488" />
                      <Text style={styles.accredText}>{a}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Exclusive Society Offer */}
              {doc.communityOffer && (
                <View style={styles.offerBadge}>
                  <Ionicons name="pricetag" size={12} color="#B45309" />
                  <Text style={styles.offerText} numberOfLines={1}>
                    {doc.communityOffer.title} ({doc.communityOffer.badge})
                  </Text>
                </View>
              )}

              {/* Trust Metric & Status */}
              <View style={styles.trustBanner}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <Ionicons name="shield-checkmark" size={13} color="#065F46" />
                  <Text style={styles.trustText}>{doc.verifiedCommunityConsultations} visits completed</Text>
                </View>
                {doc.openNow && (
                  <View style={styles.openNowBadge}>
                    <Text style={styles.openNowText}>● Open Now</Text>
                  </View>
                )}
              </View>

              {/* Footer */}
              <View style={styles.footer}>
                <View>
                  <Text style={styles.feeText}>
                    {doc.consultationFee === 0 ? "Free Checkup" : `₹${doc.consultationFee}`}
                  </Text>
                  <Text style={styles.slotText}>Next: {doc.nextAvailableSlot}</Text>
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {doc.mapsUrl && (
                    <TouchableOpacity
                      style={styles.directionsBtn}
                      onPress={(e) => {
                        e.stopPropagation();
                        Linking.openURL(doc.mapsUrl!);
                      }}
                    >
                      <Ionicons name="navigate" size={14} color="#0D9488" />
                    </TouchableOpacity>
                  )}
                  {doc.phone && (
                    <TouchableOpacity
                      style={styles.callIconBtn}
                      onPress={(e) => {
                        e.stopPropagation();
                        Linking.openURL(`tel:${doc.phone?.replace(/[^0-9+]/g, "")}`);
                      }}
                    >
                      <Ionicons name="call" size={14} color="#0D9488" />
                    </TouchableOpacity>
                  )}
                  <View style={styles.bookBtn}>
                    <Text style={styles.bookBtnText}>View & Book</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* ── FILTER MODAL ── */}
      <Modal visible={showFiltersModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter Providers</Text>
              <TouchableOpacity onPress={() => setShowFiltersModal(false)}>
                <Ionicons name="close" size={22} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Distance Options */}
            <Text style={styles.sectionHeader}>Max Distance</Text>
            <View style={styles.chipsRow}>
              {DISTANCE_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.modalChip, selectedDistance === opt.value && styles.modalChipActive]}
                  onPress={() => setSelectedDistance(opt.value)}
                >
                  <Text style={[styles.modalChipText, selectedDistance === opt.value && styles.modalChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Fee Options */}
            <Text style={styles.sectionHeader}>Consultation Fee</Text>
            <View style={styles.chipsRow}>
              {FEE_OPTIONS.map((opt, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[styles.modalChip, selectedFeeIndex === idx && styles.modalChipActive]}
                  onPress={() => setSelectedFeeIndex(idx)}
                >
                  <Text style={[styles.modalChipText, selectedFeeIndex === idx && styles.modalChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Toggles */}
            <Text style={styles.sectionHeader}>Availability</Text>
            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setAvailableTodayOnly(!availableTodayOnly)}
            >
              <Ionicons
                name={availableTodayOnly ? "checkbox" : "square-outline"}
                size={20}
                color={availableTodayOnly ? "#0D9488" : "#9CA3AF"}
              />
              <Text style={styles.checkboxLabel}>Available Today</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setOpenNowOnly(!openNowOnly)}
            >
              <Ionicons
                name={openNowOnly ? "checkbox" : "square-outline"}
                size={20}
                color={openNowOnly ? "#0D9488" : "#9CA3AF"}
              />
              <Text style={styles.checkboxLabel}>Open Now</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setWalkInOnly(!walkInOnly)}
            >
              <Ionicons
                name={walkInOnly ? "checkbox" : "square-outline"}
                size={20}
                color={walkInOnly ? "#059669" : "#9CA3AF"}
              />
              <Text style={styles.checkboxLabel}>Walk-in Available</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setInstantOnly(!instantOnly)}
            >
              <Ionicons
                name={instantOnly ? "checkbox" : "square-outline"}
                size={20}
                color={instantOnly ? "#D97706" : "#9CA3AF"}
              />
              <Text style={styles.checkboxLabel}>Instant Confirmation</Text>
            </TouchableOpacity>

            {/* Language */}
            <Text style={styles.sectionHeader}>Consultation Language</Text>
            <View style={styles.chipsRow}>
              {LANGUAGES.map(lang => (
                <TouchableOpacity
                  key={lang}
                  style={[styles.modalChip, selectedLanguage === lang && styles.modalChipActive]}
                  onPress={() => setSelectedLanguage(lang)}
                >
                  <Text style={[styles.modalChipText, selectedLanguage === lang && styles.modalChipTextActive]}>{lang}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Apply & Reset */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalResetBtn}
                onPress={() => {
                  setSelectedDistance(999);
                  setSelectedFeeIndex(0);
                  setAvailableTodayOnly(false);
                  setOpenNowOnly(false);
                  setSelectedLanguage("Any Language");
                  setWalkInOnly(false);
                  setInstantOnly(false);
                }}
              >
                <Text style={styles.modalResetText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalApplyBtn}
                onPress={() => setShowFiltersModal(false)}
              >
                <Text style={styles.modalApplyText}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  sortScroll: { maxHeight: 36, marginTop: 6, marginBottom: 2 },
  sortChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E7EB" },
  sortChipActive: { backgroundColor: "#0D9488", borderColor: "#0D9488" },
  walkInChipActive: { backgroundColor: "#059669", borderColor: "#059669" },
  instantChipActive: { backgroundColor: "#D97706", borderColor: "#D97706" },
  sortChipText: { fontSize: 11, fontWeight: "600", color: "#374151" },
  sortChipTextActive: { color: "#FFFFFF" },
  walkInBanner: { marginHorizontal: 16, marginTop: 2, marginBottom: 4, backgroundColor: "#ECFDF5", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: "#A7F3D0" },
  walkInBannerText: { fontSize: 11, color: "#065F46", fontWeight: "600", flex: 1 },
  instantBadge: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#D97706", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  instantBadgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: "800" },
  walkInBadge: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#ECFDF5", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: "#A7F3D0" },
  walkInBadgeText: { color: "#059669", fontSize: 9, fontWeight: "700" },
  conditionScroll: { maxHeight: 40, marginTop: 8 },
  condChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, backgroundColor: "#F3F4F6", borderWidth: 1, borderColor: "#E5E7EB" },
  condChipText: { fontSize: 11, color: "#4B5563" },
  reviewCountText: { fontSize: 9, color: "#6B7280", marginTop: 1 },
  emergencyBar: {
    backgroundColor: "#FEF2F2",
    borderBottomWidth: 1,
    borderBottomColor: "#FEE2E2",
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  emergencyLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  emergencyTitle: { fontSize: 12, fontWeight: "bold", color: "#991B1B" },
  emergencyCallBtn: {
    backgroundColor: "#DC2626",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8
  },
  emergencyCallText: { color: "#FFFFFF", fontSize: 11, fontWeight: "bold" },
  searchRow: { flexDirection: "row", paddingHorizontal: 16, paddingTop: 10, gap: 10 },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 8
  },
  input: { flex: 1, fontSize: 13, color: "#111827" },
  filterBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center"
  },
  filterBtnActive: { borderColor: "#0D9488", backgroundColor: "#F0FDFA" },
  tabsScroll: { maxHeight: 42, marginVertical: 8 },
  tabsContent: { paddingHorizontal: 16, gap: 8 },
  tabChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB"
  },
  tabChipActive: { backgroundColor: "#0D9488", borderColor: "#0D9488" },
  tabChipText: { fontSize: 12, fontWeight: "600", color: "#374151" },
  tabChipTextActive: { color: "#FFFFFF" },
  privacyBanner: {
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#F0FDFA",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CCFBF1",
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  privacyText: { fontSize: 10, color: "#0F766E", flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 12 },
  emptyState: { padding: 32, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 15, fontWeight: "bold", color: "#374151", marginTop: 8 },
  emptySubtitle: { fontSize: 12, color: "#6B7280", marginTop: 4, textAlign: "center" },
  resetBtn: { marginTop: 12, backgroundColor: "#0D9488", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  resetBtnText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 12 },
  card: { backgroundColor: "#FFFFFF", padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "#E5E7EB", gap: 9 },
  topRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  avatarWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#CCFBF1", justifyContent: "center", alignItems: "center" },
  name: { fontSize: 15, fontWeight: "bold", color: "#111827" },
  specialty: { fontSize: 13, color: "#0D9488", fontWeight: "600", marginTop: 1 },
  quals: { fontSize: 11, color: "#6B7280", marginTop: 1 },
  verifiedBadge: { backgroundColor: "#DBEAFE", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  verifiedText: { color: "#1D4ED8", fontSize: 10, fontWeight: "bold" },
  ratingBadge: { backgroundColor: "#FEF3C7", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  ratingText: { fontSize: 11, fontWeight: "bold", color: "#92400E" },
  regRow: {
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#F1F5F9"
  },
  regLabel: { fontSize: 10, color: "#475569", fontWeight: "600" },
  regCouncil: { fontSize: 10, color: "#64748B", maxWidth: "55%" },
  clinicRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  clinicText: { fontSize: 11, color: "#6B7280", flex: 1 },
  distBadge: { backgroundColor: "#F0FDFA", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  distText: { fontSize: 10, color: "#0F766E", fontWeight: "bold" },
  offerBadge: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  offerText: { fontSize: 10, color: "#92400E", fontWeight: "bold", flex: 1 },
  trustBanner: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  trustText: { fontSize: 11, color: "#065F46", fontWeight: "600" },
  openNowBadge: { backgroundColor: "#059669", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  openNowText: { color: "#FFFFFF", fontSize: 9, fontWeight: "bold" },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: "#F3F4F6", paddingTop: 8 },
  feeText: { fontSize: 14, fontWeight: "bold", color: "#111827" },
  slotText: { fontSize: 10, color: "#059669", marginTop: 1 },
  callIconBtn: {
    borderWidth: 1,
    borderColor: "#CCFBF1",
    backgroundColor: "#F0FDFA",
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center"
  },
  bookBtn: { backgroundColor: "#0D9488", paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  bookBtnText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 12 },

  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalTitle: { fontSize: 16, fontWeight: "bold", color: "#111827" },
  sectionHeader: { fontSize: 12, fontWeight: "bold", color: "#374151", textTransform: "uppercase" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  modalChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: "#F3F4F6", borderWidth: 1, borderColor: "#E5E7EB" },
  modalChipActive: { backgroundColor: "#0D9488", borderColor: "#0D9488" },
  modalChipText: { fontSize: 11, color: "#374151", fontWeight: "600" },
  modalChipTextActive: { color: "#FFFFFF" },
  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  checkboxLabel: { fontSize: 13, color: "#1F2937", fontWeight: "500" },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 10 },
  modalResetBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", alignItems: "center" },
  modalResetText: { color: "#6B7280", fontWeight: "600", fontSize: 13 },
  modalApplyBtn: { flex: 2, paddingVertical: 10, borderRadius: 10, backgroundColor: "#0D9488", alignItems: "center" },
  modalApplyText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 13 },
  deptScroll: { maxHeight: 40, marginBottom: 4 },
  deptChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E7EB" },
  deptChipActive: { backgroundColor: "#EEF2FF", borderColor: "#4F46E5" },
  deptChipText: { fontSize: 11, fontWeight: "600", color: "#374151" },
  deptChipTextActive: { color: "#4F46E5", fontWeight: "700" },
  accredBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#F0FDFA", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: "#CCFBF1" },
  accredText: { fontSize: 9, color: "#0F766E", fontWeight: "700" },
  directionsBtn: { borderWidth: 1, borderColor: "#CCFBF1", backgroundColor: "#F0FDFA", width: 32, height: 32, borderRadius: 8, justifyContent: "center", alignItems: "center" },
});