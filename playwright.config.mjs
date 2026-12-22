import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.mjs",
  workers: 1,
  webServer: {
    command: "npm run dev -- --port 5179 --strictPort",
    env: { TEST_DB: "1" },
    url: "http://127.0.0.1:5179",
  },
  use: {
    baseURL: "http://127.0.0.1:5179",
    launchOptions: { executablePath: process.env.CHROMIUM },
  },
});
