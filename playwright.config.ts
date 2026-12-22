import { defineConfig, devices } from "@playwright/test";

// Порт можно переопределить, если 3100 занят другим приложением: E2E_PORT=3200 pnpm test:e2e
const PORT = Number(process.env.E2E_PORT) || 3100;

/**
 * E2E-тесты перехватывают POST /api/summarize в браузере (page.route),
 * поэтому не тратят деньги на OpenAI и не зависят от его доступности.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile/ },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Ключ не нужен: настоящий /api/summarize в E2E не вызывается.
    env: { OPENAI_API_KEY: "", OPENAI_MODEL: "" },
  },
});
