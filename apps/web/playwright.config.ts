import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: resolve(process.cwd(), "../../.env") });

const rootDirectory = resolve(process.cwd(), "../..");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "list" : "html",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "pnpm --filter @saldo/api dev",
      cwd: rootDirectory,
      url: "http://127.0.0.1:4000/health/live",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: process.env,
    },
    {
      command: "pnpm --filter @saldo/web dev",
      cwd: rootDirectory,
      url: "http://127.0.0.1:3000/login",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: process.env,
    },
  ],
});
