import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const PLAYER_USER = {
  id: 501,
  email: "player@oakridge.local",
  fullName: "Arjun Nair",
  role: "MEMBER",
  roles: ["MEMBER"],
};

const SPORTS_ADMIN = {
  id: 502,
  email: "sportsadmin@oakridge.local",
  fullName: "Coach Priya",
  role: "SPORTS_ADMIN",
  roles: ["SPORTS_ADMIN"],
};

test.describe("Mana Sports (apps/sports)", () => {
  test("player sees Play & Tournaments but not Organiser tile", async ({ page }) => {
    const session = await launchMobileApp("sports", page, PLAYER_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, PLAYER_USER.email, "Player@123");
      await expect(page.getByText("Play", { exact: true })).toBeVisible();
      await expect(page.getByText("Tournaments")).toBeVisible();
      await expect(page.getByText("Organiser")).toHaveCount(0);
    } finally {
      await session.cleanup();
    }
  });

  test("SPORTS_ADMIN sees Organiser tile and /nod sports guardrails", async ({ page }) => {
    const session = await launchMobileApp("sports", page, SPORTS_ADMIN);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, SPORTS_ADMIN.email, "Admin@123");
      await expect(page.getByText("Organiser")).toBeVisible();
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Sports", "mana-sports-academy");
    } finally {
      await session.cleanup();
    }
  });
});
