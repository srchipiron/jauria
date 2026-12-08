import { defineConfig, devices } from "@playwright/test";

// Las claves locales (las mismas que usa la app), para que la prueba pueda recoger lo que escribe.
process.loadEnvFile(".env.local");

// Recorrido clave contra la app en local y el Supabase local con los datos de ejemplo (`npm run db:reset`).
export default defineConfig({
  testDir: "e2e",
  testIgnore: ["ataques/**", "ensayo/**"], // aparte: npm run test:ataques y bash scripts/ensayo-mayo.sh
  fullyParallel: false,
  workers: 1, // comparten la base de datos de ejemplo
  retries: 0,
  timeout: 60_000, // con `npm run dev` cada página se compila la primera vez que se abre
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3002",
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "retain-on-failure",
    // Un micrófono de mentira (pita) para la prueba de la radio de la ruta. No da permiso: cada prueba lo pide.
    launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  },
  // Pensada primero para móvil: la prueba se hace con tamaño de teléfono.
  projects: [{ name: "movil", use: { ...devices["Pixel 7"] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3002/entrar", reuseExistingServer: true, timeout: 120_000 },
});
