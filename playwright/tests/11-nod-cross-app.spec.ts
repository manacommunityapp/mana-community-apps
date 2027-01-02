import { expect, test } from "@playwright/test";
import { expectNodScreenBasics, launchMobileApp, submitMobileLogin } from "../helpers/auth.ts";

const ADMIN_USER = {
  id: 801,
  email: "admin@oakridge.local",
  fullName: "Society Secretary",
  role: "COMMUNITY_ADMIN",
  roles: ["COMMUNITY_ADMIN"],
};

test.describe("Nod by n8n Cross-App Mobile Behavior", () => {
  test("never fakes green status when Nod MCP bridge is offline", async ({ page }) => {
    const session = await launchMobileApp("manage", page, ADMIN_USER, {
      nodMock: { bridgeOnline: false },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, ADMIN_USER.email, "Admin@123");
      await page.goto(`${session.url}/nod`);
      await expectNodScreenBasics(page, "Mana Manage", "mana-community-admin");
      await expect(page.getByText("MCP Bridge Offline")).toBeVisible();
      await expect(page.getByText("n8n Offline")).toBeVisible();
      await expect(page.getByText("Nod UI Offline")).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });

  test("surfaces pending Trust Check approval queue when bridge is online", async ({ page }) => {
    const session = await launchMobileApp("manage", page, ADMIN_USER, {
      nodMock: {
        bridgeOnline: true,
        n8nReachable: true,
        nodReachable: true,
        workflowsCount: 178,
        initialApprovals: [
          {
            id: "nod-apr-demo-1",
            status: "pending",
            actionKey: "cpos-lease-escalation",
            summary: "Apply 10% rent escalation for Unit U-101",
            riskLevel: "HIGH",
            reasons: ["Financial impact exceeds INR 25,000 limit."],
            workflowSlug: "cpos-lease-rent-escalation-calculator",
            createdAt: new Date().toISOString(),
            appId: "manage",
            surface: "mobile",
          },
        ],
      },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, ADMIN_USER.email, "Admin@123");
      await page.goto(`${session.url}/nod`);
      await expect(page.getByText("MCP Bridge Online")).toBeVisible();
      await expect(page.getByText("n8n Live (178)")).toBeVisible();
      await expect(page.getByText("Apply 10% rent escalation for Unit U-101")).toBeVisible();
      await expect(page.getByText("Approve")).toBeVisible();
      await expect(page.getByText("Reject")).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });

  test("resolves query module context (/nod?module=cpos) for operator workflow dispatch", async ({ page }) => {
    const session = await launchMobileApp("manage", page, ADMIN_USER, {
      nodMock: { bridgeOnline: true, n8nReachable: true, nodReachable: true, workflowsCount: 178 },
    });
    try {
      await page.goto(`${session.url}/auth/login`);
      await submitMobileLogin(page, ADMIN_USER.email, "Admin@123");
      await page.goto(`${session.url}/nod?module=cpos`);
      await expect(page.getByText("CPOS Leasing & CRM (cpos-tenant-kyc-compliance-screener)")).toBeVisible();
    } finally {
      await session.cleanup();
    }
  });
});
