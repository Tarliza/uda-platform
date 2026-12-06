import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "**/project-submission.spec.mjs",
  workers: 1,
  fullyParallel: false,
  use: { baseURL: "http://127.0.0.1:3449", reducedMotion: "reduce",
    trace: "retain-on-failure" },
  projects: [{ name: "project-mobile", use: { viewport: { width: 320, height: 700 } } }],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3449",
    url: "http://127.0.0.1:3449/sign-in",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
