import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const VENDOR_USER = {
  id: 301,
  email: "vendor@oakridge.local",
  fullName: "Meera Foods",
  role: "VENDOR",
  roles: ["VENDOR"],
};

test.describe("Mana Partner (apps/partner)", () => {
  test("vendor hub renders business tiles including Nod Agent", async ({ page }) => {
    const session = await launchMobileApp("partner", page, VENDOR_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, VENDOR_USER.email, "Vendor@123");
      await expect(page.getByText("Vendor portal").first()).toBeVisible();
      await page.goto(`${session.url}/home`);
      await expect(page.getByText("Nod Agent")).toBeVisible();
      expect(session.pageErrors).toEqual([]);
    } finally {
      await session.cleanup();
    }
  });

  test("navigates to /nod screen with commerce guardrails", async ({ page }) => {
    const session = await launchMobileApp("partner", page, VENDOR_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, VENDOR_USER.email, "Vendor@123");
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Partner", "mana-commerce-vendor");
    } finally {
      await session.cleanup();
    }
  });
});
