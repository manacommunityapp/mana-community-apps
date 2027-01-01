import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "../playwright-report/mobile", open: "never" }],
  ],
  use: {
    ...devices["Pixel 7"],
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "integrity", testMatch: /00-integrity\.spec\.ts/ },
    { name: "community", testMatch: /01-community\.spec\.ts/ },
    { name: "gate", testMatch: /02-gate\.spec\.ts/ },
    { name: "partner", testMatch: /03-partner\.spec\.ts/ },
    { name: "field", testMatch: /04-field\.spec\.ts/ },
    { name: "sports", testMatch: /05-sports\.spec\.ts/ },
    { name: "education", testMatch: /06-education\.spec\.ts/ },
    { name: "healthpro", testMatch: /07-healthpro\.spec\.ts/ },
    { name: "manage", testMatch: /08-manage\.spec\.ts/ },
    { name: "workforce", testMatch: /09-workforce\.spec\.ts/ },
    { name: "platform", testMatch: /10-platform\.spec\.ts/ },
    { name: "nod", testMatch: /11-nod-cross-app\.spec\.ts/ },
  ],
});
