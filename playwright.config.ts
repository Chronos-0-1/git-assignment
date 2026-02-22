import { defineConfig, devices } from "@playwright/test";

const E2E_BASE_URL = process.env.E2E_BASE_URL?.trim() || "http://127.0.0.1:4173";
const E2E_BACKEND_URL =
  process.env.E2E_BACKEND_URL?.trim() || "http://127.0.0.1:3001";

const backendCommand =
  "npm --prefix backend run db:reset && npm --prefix backend run build && npm --prefix backend run start -- -p 3001";
const frontendCommand = [
  `VITE_API_BASE_URL=${E2E_BACKEND_URL}`,
  "VITE_ENABLE_ADMIN_UI=0",
  "npm run build",
  "&&",
  "npm run preview -- --host 127.0.0.1 --port 4173",
].join(" ");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [["list"], ["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: E2E_BASE_URL,
    trace: "off",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],
  webServer: [
    {
      command: backendCommand,
      url: `${E2E_BACKEND_URL}/api/health`,
      timeout: 240_000,
      reuseExistingServer: false,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      command: frontendCommand,
      url: E2E_BASE_URL,
      timeout: 240_000,
      reuseExistingServer: false,
      stdout: "pipe",
      stderr: "pipe",
    },
  ],
});
