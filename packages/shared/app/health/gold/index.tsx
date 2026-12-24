import React from "react";
import { useRouter } from "expo-router";
import { ComingSoon } from "@/components/health/ComingSoon";

/** Nothing can be bought here until the server can sell a membership and the benefits are agreed with real partners. */
export default function ManaGoldScreen() {
  const router = useRouter();
  return (
    <ComingSoon
      icon="star"
      color="#B45309"
      title="Mana Gold"
      text="Our family health membership is not on sale yet. Nothing has been charged and no membership is active."
      planned={[
        "Video consultations for the whole family",
        "Lower prices on lab tests and medicines",
        "Counselling sessions",
        "Help from a care manager",
      ]}
      actions={[{ label: "Find a doctor", onPress: () => router.push("/health/doctors" as any) }]}
    />
  );
}
