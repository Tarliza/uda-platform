import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3449";

export default defineConfig({
  testDir: "./tests/learn",
  workers: 1,
  use: { baseURL, reducedMotion: "reduce" },
  projects: [
    { name: "small-screen-no-js", use: { viewport: { width: 320, height: 640 }, javaScriptEnabled: false } },
    { name: "small-screen-js", use: { viewport: { width: 320, height: 640 } } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3449",
    url: baseURL + "/learn",
    reuseExistingServer: false,
  },
});
