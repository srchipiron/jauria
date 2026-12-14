import { defineConfig, devices } from "@playwright/test";

// Ensayo de mayo de 2027: la app y la base local creen que es otro día (`bash scripts/ensayo-mayo.sh`). SOLO en local.
process.loadEnvFile(".env.local");

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(supabase)) {
  throw new Error(`El ensayo de mayo solo se lanza contra la base local; .env.local apunta a ${supabase}`);
}

export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3002",
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "off",
  },
  projects: [{ name: "movil", use: { ...devices["Pixel 7"] } }],
});
