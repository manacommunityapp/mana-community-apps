import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const ADMIN_USER = {
  id: 801,
  email: "admin@oakridge.local",
  fullName: "Society Secretary",
  role: "COMMUNITY_ADMIN",
  roles: ["COMMUNITY_ADMIN"],
};

const MEMBER_USER = {
  id: 802,
  email: "member@oakridge.local",
  fullName: "Resident User",
  role: "MEMBER",
  roles: ["MEMBER"],
};

test.describe("Mana Manage (apps/manage)", () => {
  test("admin hub displays Governance, Property & CRM, and Nod Agent", async ({ page }) => {
    const session = await launchMobileApp("manage", page, ADMIN_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, ADMIN_USER.email, "Admin@123");
      await expect(page.getByText("Governance")).toBeVisible();
      await expect(page.getByText("Property & CRM")).toBeVisible();
      await expect(page.getByText("Nod Agent")).toBeVisible();
      expect(session.pageErrors).toEqual([]);
    } finally {
      await session.cleanup();
    }
  });

  test("denies plain MEMBER account from Mana Manage", async ({ page }) => {
    const session = await launchMobileApp("manage", page, MEMBER_USER);
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, MEMBER_USER.email, "Member@123");
      await expect(page.getByText(/not authorized|access|wrong app|sign out/i).first()).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });

  test("/nod screen pauses high-impact tasks and supports Approve/Reject", async ({ page }) => {
    const session = await launchMobileApp("manage", page, ADMIN_USER, {
      nodMock: { taskMode: "approval_required" },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, ADMIN_USER.email, "Admin@123");
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Manage", "mana-community-admin");
    } finally {
      await session.cleanup();
    }
  });
});
