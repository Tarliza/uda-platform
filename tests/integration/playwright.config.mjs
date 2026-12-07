import {defineConfig} from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "**/member-progress.spec.mjs",
  workers: 1,
  fullyParallel: false,
  projects: [{name:"authenticated-desktop",use:{viewport:{width:1280,height:800}}}],
  use:{
    baseURL:"http://127.0.0.1:3449",
    reducedMotion:"reduce",
    trace:"retain-on-failure",
  },
  webServer:{
    command:"npm run start -- --hostname 127.0.0.1 --port 3449",
    url:"http://127.0.0.1:3449/sign-in",
    reuseExistingServer:false,
    timeout:90000,
  },
});
