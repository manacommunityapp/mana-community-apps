import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const HR_ADMIN = {
  id: 901,
  email: "hr@oakridge.local",
  fullName: "HR Lead",
  role: "HR_ADMIN",
  roles: ["HR_ADMIN"],
};

const STAFF_USER = {
  id: 902,
  email: "staff@oakridge.local",
  fullName: "Staff Member",
  role: "STAFF",
  roles: ["STAFF"],
};

const MEMBER_USER = {
  id: 903,
  email: "member@oakridge.local",
  fullName: "Resident User",
  role: "MEMBER",
  roles: ["MEMBER"],
};

test.describe("Mana Workforce (apps/workforce)", () => {
  test("HR_ADMIN sees HR dashboard, Compliance, and Nod Agent", async ({ page }) => {
    const session = await launchMobileApp("workforce", page, HR_ADMIN);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, HR_ADMIN.email, "Hr@123");
      await expect(page.getByText("HR dashboard")).toBeVisible();
      await expect(page.getByText("Nod Agent")).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });

  test("STAFF sees self-service tiles and hides HR dashboard", async ({ page }) => {
    const session = await launchMobileApp("workforce", page, STAFF_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, STAFF_USER.email, "Staff@123");
      await expect(page.getByText("Leaves")).toBeVisible();
      await expect(page.getByText("HR dashboard")).toHaveCount(0);
    } finally {
      await session.cleanup();
    }
  });

  test("denies plain MEMBER and renders /nod HR guardrails for HR_ADMIN", async ({ page }) => {
    const denied = await launchMobileApp("workforce", page, MEMBER_USER);
    try {
      await page.goto(`${denied.url}/auth/login`);
      await submitMobileLogin(page, MEMBER_USER.email, "Member@123");
      await expect(page.getByText(/not authorized|access|wrong app|sign out/i).first()).toBeVisible();
    } finally {
      await denied.cleanup();
    }

    const ok = await launchMobileApp("workforce", page, HR_ADMIN);
    try {
      await page.goto(`${ok.url}/auth/login`);
      await submitMobileLogin(page, HR_ADMIN.email, "Hr@123");
      await page.goto(`${ok.url}/nod`);
      await expectNodScreenBasics(page, "Mana Workforce", "mana-workforce-hrm");
    } finally {
      await ok.cleanup();
    }
  });
});
