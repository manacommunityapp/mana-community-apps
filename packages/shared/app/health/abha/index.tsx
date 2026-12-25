import React from "react";
import { useRouter } from "expo-router";
import { ComingSoon } from "@/components/health/ComingSoon";

/** Linking ABHA needs the government ABDM connection. Until then this must not ask for an Aadhaar number or OTP. */
export default function AbhaScreen() {
  const router = useRouter();
  return (
    <ComingSoon
      icon="card"
      color="#2563EB"
      title="ABHA Health ID"
      text="You can't link your ABHA Health ID here yet. You can still use it through the government's ABHA app or your hospital."
      planned={[
        "Create or link your ABHA number",
        "See records from hospitals you have visited",
        "Choose which doctors can see your records",
      ]}
      actions={[{ label: "Open Health Vault", onPress: () => router.push("/health/records" as any) }]}
    />
  );
}
