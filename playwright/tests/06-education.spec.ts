import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const PARENT_USER = {
  id: 601,
  email: "parent@oakridge.local",
  fullName: "Sneha Iyer",
  role: "MEMBER",
  roles: ["MEMBER"],
};

test.describe("Mana Education (apps/education)", () => {
  test("parent hub displays School, School bus, Academy & Nod Agent", async ({ page }) => {
    const session = await launchMobileApp("education", page, PARENT_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, PARENT_USER.email, "Parent@123");
      await expect(page.getByText("School", { exact: true })).toBeVisible();
      await expect(page.getByText("School bus")).toBeVisible();
      await expect(page.getByText("Academy")).toBeVisible();
      await expect(page.getByText("Nod Agent")).toBeVisible();
      expect(session.pageErrors).toEqual([]);
    } finally {
      await session.cleanup();
    }
  });

  test("/nod screen displays child-privacy & education skill", async ({ page }) => {
    const session = await launchMobileApp("education", page, PARENT_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, PARENT_USER.email, "Parent@123");
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Education", "mana-sports-academy");
    } finally {
      await session.cleanup();
    }
  });
});
