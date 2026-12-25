import React from "react";
import { useRouter } from "expo-router";
import { ComingSoon } from "@/components/health/ComingSoon";

/** No surgeon, hospital or lender is connected, so this shows no costs or loan offers and takes no request. */
export default function SurgeryCareScreen() {
  const router = useRouter();
  return (
    <ComingSoon
      icon="cut"
      color="#0D9488"
      title="Surgery Care"
      text="We can't arrange surgery or give cost estimates yet. You can see a doctor first, or ask your society office for help with a hospital admission."
      planned={[
        "Cost estimates from hospitals",
        "A care coordinator from planning to recovery",
        "Insurance and payment help",
        "A recovery checklist after surgery",
      ]}
      actions={[
        { label: "Find a doctor", onPress: () => router.push("/health/doctors" as any) },
        { label: "Ask for admission help", onPress: () => router.push("/health/ipd" as any) },
      ]}
    />
  );
}
