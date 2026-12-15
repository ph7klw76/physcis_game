import { defineConfig } from "@playwright/test";
const live = process.env.LIVE_URL;
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  timeout: 90000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: live || "http://127.0.0.1:4279/physcis_game/",
    channel: "chrome",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  webServer: live
    ? undefined
    : {
        command: "pnpm preview --host 127.0.0.1 --port 4279 --strictPort",
        url: "http://127.0.0.1:4279/physcis_game/",
        reuseExistingServer: false,
      },
});
