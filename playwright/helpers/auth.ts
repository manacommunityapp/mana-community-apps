import { expect, type Page } from "@playwright/test";
import type { MobileAppId } from "../fixtures/mobile-apps.ts";
import {
  attachMobileBackend,
  type MobileBackendOptions,
  type MobileMockUser,
} from "../fixtures/mobile-backend.ts";
import {
  attachNodBridgeMock,
  type MobileNodMockHandle,
  type MobileNodMockOptions,
} from "../fixtures/mobile-nod-mock.ts";
import { startMobileWebServer } from "../fixtures/mobile-web-server.ts";

export interface MobileSession {
  url: string;
  pageErrors: string[];
  nod: MobileNodMockHandle | null;
  cleanup: () => Promise<void>;
}

export async function launchMobileApp(
  appId: MobileAppId,
  page: Page,
  user: MobileMockUser,
  options: MobileBackendOptions & { nodMock?: MobileNodMockOptions | false } = {},
): Promise<MobileSession> {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await attachMobileBackend(page, user, options);
  const nod = options.nodMock === false ? null : await attachNodBridgeMock(page, appId, options.nodMock);
  const server = await startMobileWebServer(appId);

  return {
    url: server.url,
    pageErrors,
    nod,
    cleanup: () => server.stop(),
  };
}

export async function submitMobileLogin(page: Page, identifier: string, password: string): Promise<void> {
  const inputs = page.locator("input");
  await inputs.nth(0).fill(identifier);
  await inputs.nth(1).fill(password);
  await page.getByText("Sign In", { exact: true }).click();
}

export async function expectNodScreenBasics(page: Page, appName: string, skill: string): Promise<void> {
  await expect(page.getByText(appName, { exact: false }).first()).toBeVisible();
  await expect(page.getByText(`Skill: ${skill}`, { exact: false })).toBeVisible();
  await expect(page.getByText("Dispatch Task to Nod")).toBeVisible();
  await expect(page.getByText("Pending Trust Check Approvals", { exact: false })).toBeVisible();
  await expect(page.getByText("Safety Guardrails")).toBeVisible();
}
