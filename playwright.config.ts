import { defineConfig, devices } from "@playwright/test";

// Needs PostgreSQL running (docker compose up -d) and seeded (npm run db:seed in backend/).
export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  workers: 1, // the tests share one database
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel: "chromium" } }],
  webServer: [
    { command: "npm start", cwd: "backend", url: "http://localhost:4000/api/v1/health", reuseExistingServer: true },
    { command: "npm run build && npm start", url: "http://localhost:3000/api/health", reuseExistingServer: true, timeout: 180_000 },
  ],
});
