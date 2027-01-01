import { expect, test } from "@playwright/test";
import { launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const RESIDENT_USER = {
  id: 101,
  email: "resident@oakridge.local",
  fullName: "Ananya Rao",
  role: "MEMBER",
  roles: ["MEMBER"],
  flatNo: "A-304",
  tower: "Tower A",
};

test.describe("Mana Community (apps/community)", () => {
  test("valid login lands on Resident Feed and shows community announcement", async ({ page }) => {
    const session = await launchMobileApp("community", page, RESIDENT_USER, { nodMock: false });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, RESIDENT_USER.email, "ValidPass@123");
      await expect(page.getByText("Solar Microgrid Commissioned")).toBeVisible();
      expect(session.pageErrors).toEqual([]);
    } finally {
      await session.cleanup();
    }
  });

  test("handles 401 invalid credentials and 429 rate-limiting cleanly", async ({ page }) => {
    const s401 = await launchMobileApp("community", page, RESIDENT_USER, {
      loginSimulation: { mode: "invalid_credentials" },
      nodMock: false,
    });
    try {
      await page.goto(`${s401.url}/auth/login`);
      await submitMobileLogin(page, RESIDENT_USER.email, "WrongPass");
      await expect(page.getByText(/invalid|incorrect/i)).toBeVisible();
    } finally {
      await s401.cleanup();
    }

    const s429 = await launchMobileApp("community", page, RESIDENT_USER, {
      loginSimulation: { mode: "rate_limited", retryAfterSeconds: 42 },
      nodMock: false,
    });
    try {
      await page.goto(`${s429.url}/auth/login`);
      await submitMobileLogin(page, RESIDENT_USER.email, "ValidPass@123");
      await expect(page.getByText(/too many|42|wait/i)).toBeVisible();
    } finally {
      await s429.cleanup();
    }
  });
});
