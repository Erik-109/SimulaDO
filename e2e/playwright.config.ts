import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración base de pruebas End-to-End (E2E) para SimulaDO.
 * Apunta por defecto al servidor de desarrollo local de Angular (http://localhost:4200)
 * o a la URL configurada mediante BASE_URL (p. ej. entorno QA en Firebase Hosting).
 */
export default defineConfig({
  testDir: './',
  testMatch: ['**/*.spec.ts'],
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [['html', { open: 'never' }], ['list']],
  timeout: 60_000,
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:4200',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
