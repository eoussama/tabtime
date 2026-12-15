import process from "node:process";
import { defineConfig } from "@playwright/test";



export default defineConfig({
  testDir: "test/e2e",
  // Each test runs its own browser with the extension loaded; running them one at a time keeps them independent.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI ? "github" : "list",
  webServer: {
    command: "node test/e2e/server.mjs",
    port: 4179,
    reuseExistingServer: !process.env.CI,
  },
});
