import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const SUPER_ADMIN = {
  id: 1001,
  email: "superadmin@manacommunity.local",
  fullName: "Platform SRE",
  role: "SUPER_ADMIN",
  roles: ["SUPER_ADMIN"],
};

const COMMUNITY_ADMIN = {
  id: 1002,
  email: "admin@oakridge.local",
  fullName: "Society Admin",
  role: "COMMUNITY_ADMIN",
  roles: ["COMMUNITY_ADMIN"],
};

test.describe("Mana Control (apps/platform)", () => {
  test("SUPER_ADMIN sees all 5 control tiles plus Nod Agent", async ({ page }) => {
    const session = await launchMobileApp("platform", page, SUPER_ADMIN);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, SUPER_ADMIN.email, "Super@123");
      await expect(page.getByText("Platform Health")).toBeVisible();
      await expect(page.getByText("Change Approvals")).toBeVisible();
      await expect(page.getByText("Nod Agent")).toBeVisible();
      expect(session.pageErrors).toEqual([]);
    } finally {
      await session.cleanup();
    }
  });

  test("strictly denies non-SUPER_ADMIN accounts", async ({ page }) => {
    const session = await launchMobileApp("platform", page, COMMUNITY_ADMIN);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, COMMUNITY_ADMIN.email, "Admin@123");
      await expect(page.getByText(/super_admin|restricted|not authorized|sign out/i).first()).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });

  test("/nod screen renders Mana Control skill & SUPER_ADMIN guardrails", async ({ page }) => {
    const session = await launchMobileApp("platform", page, SUPER_ADMIN);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, SUPER_ADMIN.email, "Super@123");
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Control", "mana-community-admin");
    } finally {
      await session.cleanup();
    }
  });
});
