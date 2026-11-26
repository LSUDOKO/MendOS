import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  use: { headless: true },
  projects: [
    { name: "dev", testIgnore: /pwa\.spec/, use: { baseURL: "http://localhost:5173" } },
    // Service workers only run in the production build.
    { name: "prod", testMatch: /pwa\.spec/, use: { baseURL: "http://localhost:4173" } },
  ],
  webServer: [
    { command: "npm run dev -w apps/web -- --port 5173 --strictPort", url: "http://localhost:5173", reuseExistingServer: true },
    { command: "npm run build -w apps/web && npm run preview -w apps/web -- --port 4173 --strictPort", url: "http://localhost:4173", reuseExistingServer: true, timeout: 120_000 },
  ],
});
