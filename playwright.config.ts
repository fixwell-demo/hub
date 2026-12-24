import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "phone",
      use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } },
    },
  ],
  webServer: {
    command: "npm run start",
    env: {
      PORT: "3000",
      NEXT_DIST_DIR: ".next-e2e",
      // Paths that were not prerendered are rendered from the same test catalog.
      SHOWCASE_FIXTURES_DIR: "tests/fixtures/showcase/valid",
    },
    url: `${baseURL}/healthz`,
    // A server already on the port would be serving some other build.
    reuseExistingServer: false,
  },
});
