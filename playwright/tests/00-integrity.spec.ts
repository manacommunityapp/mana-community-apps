import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { ALL_MOBILE_APP_IDS, MOBILE_APPS_META, NOD_ENABLED_APP_IDS } from "../fixtures/mobile-apps.ts";

const mobileRoot = path.resolve(__dirname, "..", "..");
const automationCandidates = [
  process.env.MANA_NOD_AUTOMATION_ROOT,
  path.resolve(mobileRoot, "..", "automation", "mana-community-automation"),
  path.resolve(mobileRoot, "..", "..", "mana-community-automation"),
].filter((dir): dir is string => Boolean(dir));
const automationRoot =
  automationCandidates.find((dir) => fs.existsSync(path.join(dir, "nod", "skills"))) ??
  automationCandidates[0];

test.describe("Mobile Monorepo & Nod Parity Integrity", () => {
  test("apps.json matches all 10 mobile app metadata entries and generated route folders", () => {
    const appsPath = path.join(mobileRoot, "packages", "shared", "platform", "apps.json");
    const apps = JSON.parse(fs.readFileSync(appsPath, "utf8")) as Record<
      string,
      { identifier: string; home: string; selfRegister: boolean; include: string[]; exclude: string[] }
    >;

    expect(Object.keys(apps).sort()).toEqual([...ALL_MOBILE_APP_IDS].sort());

    for (const id of ALL_MOBILE_APP_IDS) {
      const meta = MOBILE_APPS_META[id];
      expect(apps[id].identifier, `${id} identifier`).toBe(meta.identifier);
      expect(apps[id].home, `${id} home`).toBe(meta.home);
      expect(apps[id].selfRegister, `${id} selfRegister`).toBe(meta.selfRegister);
      expect(fs.existsSync(path.join(mobileRoot, "apps", id, "app"))).toBe(true);
    }
  });

  test("enables /nod route on the 9 operator/domain apps and excludes it from community", () => {
    const appsPath = path.join(mobileRoot, "packages", "shared", "platform", "apps.json");
    const apps = JSON.parse(fs.readFileSync(appsPath, "utf8")) as Record<
      string,
      { include: string[]; exclude: string[] }
    >;

    expect(apps.community.exclude).toContain("nod");
    expect(fs.existsSync(path.join(mobileRoot, "apps", "community", "app", "nod", "index.tsx"))).toBe(false);

    for (const id of NOD_ENABLED_APP_IDS) {
      expect(apps[id].include, `${id} should include nod`).toContain("nod");
      expect(fs.existsSync(path.join(mobileRoot, "apps", id, "app", "nod", "index.tsx"))).toBe(true);
      expect(fs.existsSync(path.join(mobileRoot, "apps", id, "app", "nod", "_layout.tsx"))).toBe(true);
    }
  });

  test("shared nodService and n8nWorkflowService expose Trust Check & honest offline handling", () => {
    const n8nSvc = fs.readFileSync(
      path.join(mobileRoot, "packages", "shared", "services", "n8nWorkflowService.ts"),
      "utf8",
    );
    const nodSvc = fs.readFileSync(
      path.join(mobileRoot, "packages", "shared", "services", "nodService.ts"),
      "utf8",
    );
    const configSrc = fs.readFileSync(
      path.join(mobileRoot, "packages", "shared", "constants", "config.ts"),
      "utf8",
    );

    expect(n8nSvc).toContain("evaluateMobileTrustCheck");
    expect(nodSvc).toContain("MOBILE_NOD_PROFILES");
    expect(nodSvc).toContain("X-Mana-Mobile-App");
    expect(nodSvc).toContain("status: 'unavailable'");
    expect(nodSvc).toContain("status === 202");
    expect(configSrc).toContain("EXPO_PUBLIC_NOD_BRIDGE_URL");
    expect(configSrc).toContain("EXPO_PUBLIC_NOD_PUBLIC_URL");
  });

  test("all Nod skill IDs referenced by mobile apps exist in mana-community-automation/nod/skills", () => {
    const skillsDir = path.join(automationRoot, "nod", "skills");
    test.skip(!fs.existsSync(skillsDir), `Skipping skill check: ${skillsDir} not present`);

    for (const id of ALL_MOBILE_APP_IDS) {
      const skillFile = path.join(skillsDir, MOBILE_APPS_META[id].skill, "SKILL.md");
      expect(fs.existsSync(skillFile), `Missing skill file for ${id}: ${skillFile}`).toBe(true);
    }
  });
});
