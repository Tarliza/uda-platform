import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".", testMatch: "staff-governance.spec.mjs", workers: 1,
  use: { baseURL: "http://127.0.0.1:3451", viewport: {width: 1280, height: 800}, trace: "off", screenshot: "off", video: "off" },
  webServer: { command: "npm run start -- --hostname 127.0.0.1 --port 3451", url: "http://127.0.0.1:3451/sign-in", reuseExistingServer: false, timeout: 90000 },
});
