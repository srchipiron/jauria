import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Avisos con la app cerrada (v0.65.0, migración 115). Aparte del recorrido porque el navegador de las pruebas sin
// pantalla («headless shell») no deja enseñar avisos: este va con el Chromium entero (en el ordenador, con PW_CHROMIUM
// si el instalado no es el que pide Playwright).
test.use(process.env.PW_CHROMIUM ? { launchOptions: { executablePath: process.env.PW_CHROMIUM } } : { channel: "chromium" });

const CONTRASENA = "Jauria-local-2026";

async function entrar(pagina: Page, email: string) {
  await pagina.context().addInitScript(() => {
    try {
      localStorage.setItem("jauria:sin-tutorial", "1");
    } catch {}
  });
  await pagina.goto("/entrar?club=demo");
  await pagina.getByLabel("Email").fill(email);
  await pagina.getByLabel("Contraseña").fill(CONTRASENA);
  await pagina.getByRole("button", { name: "Entrar" }).click();
  await expect(pagina).toHaveURL(/\/c\/demo\/inicio$/);
}

test("con la app cerrada, un aviso dice qué hay nuevo en el club", async ({ page, context }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const MARTA = "10000000-0000-4000-8000-000000000004";
  await context.grantPermissions(["notifications"]);
  await servicio.from("preferencias_avisos").upsert({ usuario_id: MARTA, en_pantalla: true });
  const { data: mensaje } = await servicio
    .from("chat_mensajes")
    .insert({ club_id: CLUB, canal: "general", autor_id: "10000000-0000-4000-8000-000000000001", texto: "Mañana salimos a las nueve (recorrido)" })
    .select("id")
    .single();
  try {
    await entrar(page, "ruta@demo.test");
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    });
    // El aviso del servicio de avisos (en el ordenador no hay: se le entrega a mano al ayudante del navegador), con
    // Jauría cerrada: solo queda abierta una página en blanco, que no es de Jauría.
    const otra = await context.newPage();
    const cdp = await context.newCDPSession(otra);
    const registros = new Promise<string>((resolver) =>
      cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
        const r = registrations.find((x: { scopeURL: string; isDeleted: boolean }) => x.scopeURL.endsWith("/") && !x.isDeleted);
        if (r) resolver(r.registrationId);
      }),
    );
    await cdp.send("ServiceWorker.enable");
    const registrationId = await registros;
    const origen = new URL(page.url()).origin;
    await page.close();
    await cdp.send("ServiceWorker.deliverPushMessage", { origin: origen, registrationId, data: JSON.stringify({ club: "demo" }) });
    // Se vuelve a abrir Jauría y el aviso está en la bandeja del móvil.
    const vuelta = await context.newPage();
    await vuelta.goto("/c/demo/avisos");
    await expect
      .poll(async () => vuelta.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => `${n.title} | ${n.body}`)), { timeout: 15_000 })
      .toContainEqual(expect.stringMatching(/^Motoclub Viento Sur \| Chat del club: \d+ mensajes? nuevos?/));
  } finally {
    await servicio.from("preferencias_avisos").update({ en_pantalla: false }).eq("usuario_id", MARTA);
    if (mensaje) await servicio.from("chat_mensajes").delete().eq("id", mensaje.id);
  }
});
