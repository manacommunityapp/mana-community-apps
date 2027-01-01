import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const GUARD_USER = {
  id: 201,
  email: "guard@oakridge.local",
  fullName: "Ramesh Kumar",
  role: "GUARD",
  roles: ["GUARD"],
};

const MEMBER_USER = {
  id: 202,
  email: "resident@oakridge.local",
  fullName: "Plain Member",
  role: "MEMBER",
  roles: ["MEMBER"],
};

test.describe("Mana Gate (apps/gate)", () => {
  test("guard sign-in opens Guard dashboard with live stats", async ({ page }) => {
    const session = await launchMobileApp("gate", page, GUARD_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, GUARD_USER.email, "Guard@123");
      await expect(page.getByText(/14|visitors|gate/i).first()).toBeVisible();
      expect(session.pageErrors).toEqual([]);
    } finally {
      await session.cleanup();
    }
  });

  test("blocks plain MEMBER role from Mana Gate", async ({ page }) => {
    const session = await launchMobileApp("gate", page, MEMBER_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, MEMBER_USER.email, "Member@123");
      await expect(page.getByText(/not authorized|wrong app|access|sign out/i).first()).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });

  test("/nod screen renders gate skill & advisory guardrails", async ({ page }) => {
    const session = await launchMobileApp("gate", page, GUARD_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, GUARD_USER.email, "Guard@123");
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Gate", "mana-gate-operations");
    } finally {
      await session.cleanup();
    }
  });
});
