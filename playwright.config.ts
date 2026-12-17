import { defineConfig, devices } from "@playwright/test";

// Browser walkthroughs run against the production build in dist/.
// Build first (npm run build). Set CHROME_PATH to use an installed Chrome;
// otherwise run `npx playwright install chromium` once.
const executablePath = process.env.CHROME_PATH || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: { executablePath },
    acceptDownloads: true,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 }, hasTouch: true }, grep: /@responsive/ },
    { name: "mobile", use: { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true }, grep: /@responsive/ },
  ],
  webServer: {
    command: "node scripts/serve.mjs 4173",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: true,
  },
});
