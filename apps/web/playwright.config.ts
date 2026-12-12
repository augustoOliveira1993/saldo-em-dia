import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: resolve(process.cwd(), "../../.env") });

const rootDirectory = resolve(process.cwd(), "../..");
const apiPort = Number(process.env.E2E_API_PORT ?? "4000");
const webPort = Number(process.env.E2E_WEB_PORT ?? "3000");
const apiOrigin = `http://127.0.0.1:${apiPort}`;
const webOrigin = `http://127.0.0.1:${webPort}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "list" : "html",
  use: {
    baseURL: webOrigin,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "pnpm --filter @saldo/api dev",
      cwd: rootDirectory,
      url: apiOrigin + "/health/live",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { ...process.env, API_PORT: String(apiPort), WEB_ORIGIN: webOrigin },
    },
    {
      command: `pnpm --filter @saldo/web exec next dev --hostname 127.0.0.1 --port ${webPort}`,
      cwd: rootDirectory,
      url: webOrigin + "/login",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        ...process.env,
        PORT: String(webPort),
        NEXT_DIST_DIR: `.next-e2e-${webPort}`,
        API_ORIGIN: apiOrigin,
        WEB_ORIGIN: webOrigin,
      },
    },
  ],
});
