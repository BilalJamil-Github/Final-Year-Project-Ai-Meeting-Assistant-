import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  timeout: 30000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true,
    launchOptions: {
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
        : {}),
      args: [
        "--no-sandbox",
        ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE === "/tmp/chromium"
          ? [
              "--single-process",
              "--no-zygote",
              "--in-process-gpu",
              "--use-gl=angle",
              "--use-angle=swiftshader",
            ]
          : []),
      ],
    },
  },
  webServer: {
    command: "npm run start -- --hostname 0.0.0.0",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
