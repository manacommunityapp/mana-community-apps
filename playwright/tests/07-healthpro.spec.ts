import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const DOCTOR_USER = {
  id: 701,
  email: "doctor@oakridge.local",
  fullName: "Dr. Kavita Sharma",
  role: "DOCTOR",
  roles: ["DOCTOR"],
};

const MEMBER_USER = {
  id: 702,
  email: "member@oakridge.local",
  fullName: "Resident User",
  role: "MEMBER",
  roles: ["MEMBER"],
};

test.describe("Mana Health Pro (apps/healthpro)", () => {
  test("doctor opens clinical hub and /nod non-diagnostic guardrails", async ({ page }) => {
    const session = await launchMobileApp("healthpro", page, DOCTOR_USER, {
      workforceAccess: { hasDoctorProfile: true, derivedCapabilities: ["DOCTOR"] },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, DOCTOR_USER.email, "Doctor@123");
      await expect(page.getByText("Provider workspace")).toBeVisible();
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Health Pro", "mana-healthcare-safety");
      await expect(page.getByText(/non-diagnostic/i).first()).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });

  test("denies plain MEMBER account from Mana Health Pro", async ({ page }) => {
    const session = await launchMobileApp("healthpro", page, MEMBER_USER, {
      workforceAccess: { hasDoctorProfile: false, derivedCapabilities: [] },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, MEMBER_USER.email, "Member@123");
      await expect(page.getByText(/not authorized|access|wrong app|sign out/i).first()).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });
});
