import { defineConfig, devices } from "@playwright/test";

// El banco de ataques de Toni Trampas: SOLO contra la copia local montada con `bash scripts/auditoria-preparar.sh`
// (base local con el club y el grupo de prueba de `scripts/auditoria.sql` y la app en el 3002). Nunca contra pruebas.
process.loadEnvFile(".env.local");

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(supabase)) {
  throw new Error(`El banco de ataques solo se lanza contra la base local; .env.local apunta a ${supabase}`);
}

export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  workers: 1, // comparten la base local
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["json", { outputFile: "../../test-results/ataques.json" }]],
  use: {
    baseURL: "http://localhost:3002",
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "off",
  },
  projects: [{ name: "movil", use: { ...devices["Pixel 7"] } }],
});
