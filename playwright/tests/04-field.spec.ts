import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const FIELD_USER = {
  id: 401,
  email: "driver@oakridge.local",
  fullName: "Vikram Driver",
  role: "DRIVER",
  roles: ["DRIVER"],
};

const MEMBER_USER = {
  id: 402,
  email: "member@oakridge.local",
  fullName: "Resident User",
  role: "MEMBER",
  roles: ["MEMBER"],
};

test.describe("Mana Field (apps/field)", () => {
  test("driver capability opens Field hub with Nod Agent tile", async ({ page }) => {
    const session = await launchMobileApp("field", page, FIELD_USER, {
      workforceAccess: { hasDriverProfile: true, derivedCapabilities: ["DRIVER"] },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, FIELD_USER.email, "Driver@123");
      await expect(page.getByText("Driver").first()).toBeVisible();
      await expect(page.getByText("Nod Agent")).toBeVisible();
      expect(session.pageErrors).toEqual([]);
    } finally {
      await session.cleanup();
    }
  });

  test("denies plain MEMBER without workforce capabilities", async ({ page }) => {
    const session = await launchMobileApp("field", page, MEMBER_USER, {
      workforceAccess: { hasDriverProfile: false, hasTechnicianProfile: false, derivedCapabilities: [] },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, MEMBER_USER.email, "Member@123");
      await expect(page.getByText(/not authorized|access|wrong app|sign out/i).first()).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });

  test("renders /nod screen cleanly for field crew", async ({ page }) => {
    const session = await launchMobileApp("field", page, FIELD_USER, {
      workforceAccess: { hasDriverProfile: true },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, FIELD_USER.email, "Driver@123");
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Field", "mana-commerce-vendor");
    } finally {
      await session.cleanup();
    }
  });
});
