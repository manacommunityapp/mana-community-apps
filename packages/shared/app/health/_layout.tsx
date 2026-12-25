import { Stack } from "expo-router";

export default function HealthLayout() {
  return (
    <Stack screenOptions={{ headerShown: true, headerBackTitle: "Back" }}>
      <Stack.Screen name="index" options={{ title: "🩺 Mana Health Hub", headerShown: false }} />
      <Stack.Screen name="doctors/index" options={{ title: "👨‍⚕️ Find Doctors" }} />
      <Stack.Screen name="doctors/[id]" options={{ title: "Doctor Profile" }} />
      <Stack.Screen name="appointments/book" options={{ title: "📅 Book Appointment" }} />
      <Stack.Screen name="appointments/[id]" options={{ title: "Appointment Details" }} />
      <Stack.Screen name="family/index" options={{ title: "👨‍👩‍👧 Family Health" }} />
      <Stack.Screen name="records/index" options={{ title: "🔒 Health Vault & Records" }} />
      <Stack.Screen name="labs/index" options={{ title: "🧪 Lab Tests & Packages" }} />
      <Stack.Screen name="camps/index" options={{ title: "⛺ Clubhouse Health Camps" }} />
      <Stack.Screen name="benefits/index" options={{ title: "💳 Health Allowance" }} />
      <Stack.Screen name="provider/index" options={{ title: "Appointments" }} />
      <Stack.Screen name="homecare/index" options={{ title: "🏡 Home Healthcare" }} />
      <Stack.Screen name="emergency" options={{ title: "🚨 Medical Emergency Network" }} />
      <Stack.Screen name="ai-assistant" options={{ title: "Symptom Guide" }} />
      <Stack.Screen name="care-journey/index" options={{ title: "Care Journey Tracker" }} />
      <Stack.Screen name="labs/book" options={{ title: "📅 Book Home Collection" }} />
      <Stack.Screen name="pharmacy/index" options={{ title: "💊 Medicines" }} />
      <Stack.Screen name="appointments/video-room" options={{ title: "Video Consultation", headerShown: false }} />
      <Stack.Screen name="radiology/index" options={{ title: "🩻 Radiology & Imaging" }} />
      <Stack.Screen name="ipd/index" options={{ title: "🏥 Hospital Admission" }} />
      <Stack.Screen name="hospitals/index" options={{ title: "Hospitals" }} />
      <Stack.Screen name="cancer/index" options={{ title: "Cancer Care", headerShown: false }} />
      <Stack.Screen name="surgery/index" options={{ title: "Surgery Care" }} />
      <Stack.Screen name="abha/index" options={{ title: "ABHA Health ID" }} />
      <Stack.Screen name="gold/index" options={{ title: "Mana Gold" }} />
      <Stack.Screen name="mental-health/index" options={{ title: "Mental Health" }} />
      <Stack.Screen name="checkout" options={{ title: "Consultation Payment" }} />
    </Stack>
  );
}