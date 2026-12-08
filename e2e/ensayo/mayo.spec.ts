import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Ensayo de mayo de 2027 (8/12/2026, el dueño: «que esté todo preparado para cortar funcionalidades y que no se rompa
// nada»). Con la app y la base local en el 15/06/2027 (`bash scripts/ensayo-mayo.sh`): Viento Sur (demo) no ha pagado
// y está cortado; Cabo Mayor (ejemplo-norte) se pone al día aquí. Se mira que lo gratis sigue, lo de pago enseña su
// candado en vez de fallar y ninguna pantalla se rompe.

const CONTRASENA = "Jauria-local-2026";
const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const NORTE = "c0000000-0000-4000-8000-000000000002";

async function entrar(pagina: Page, email: string, club = "demo") {
  await pagina.addInitScript(() => {
    try {
      localStorage.setItem("jauria:sin-tutorial", "1");
    } catch {}
  });
  await pagina.goto(`/entrar?club=${club}`);
  await pagina.getByLabel("Email").fill(email);
  await pagina.getByLabel("Contraseña").fill(CONTRASENA);
  await pagina.getByRole("button", { name: "Entrar" }).click();
  await expect(pagina).toHaveURL(new RegExp(`/c/${club}/inicio$`));
}

/** Ninguna pantalla rota: ni el aviso de error de la app ni un 500. */
async function sinRomperse(pagina: Page, ruta: string) {
  const r = await pagina.goto(ruta);
  expect(r?.status(), `${ruta} responde`).toBeLessThan(500);
  await expect(pagina.getByText(/Algo ha fallado|Se ha pinchado/i)).toHaveCount(0);
}

test.beforeAll(async () => {
  expect(process.env.JAURIA_HOY, "lanza el ensayo con bash scripts/ensayo-mayo.sh").toBeTruthy();
  await servicio.from("suscripciones").update({ pagado_hasta: "2028-06-01" }).eq("club_id", NORTE);
});

test.afterAll(async () => {
  await servicio.from("suscripciones").update({ pagado_hasta: null }).eq("club_id", NORTE);
});

test("la portada y «Crea tu club» hablan del mes de prueba, no del año gratis", async ({ page }) => {
  await sinRomperse(page, "/");
  await expect(page.getByText(/30 de abril de 2027/)).toHaveCount(0);
  await sinRomperse(page, "/crear");
  await expect(page.getByText("El primer mes, con todo y sin pagar.")).toBeVisible();
});

test("sin plan, la web pública se queda en lo básico; con plan, entera", async ({ page }) => {
  await sinRomperse(page, "/c/demo");
  await expect(page.getByRole("heading", { name: "Próximas salidas abiertas" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Quiero unirme" })).toHaveCount(0);
  await sinRomperse(page, "/c/ejemplo-norte");
  await expect(page.getByRole("heading", { name: /Quiero unirme/ })).toBeVisible();
});

test("quien lleva un club sin pagar ve que está parado y cómo volver", async ({ page }) => {
  test.setTimeout(180_000);
  await entrar(page, "presidente@demo.test");
  await sinRomperse(page, "/c/demo/junta");
  await expect(page.getByText(/Lo del plan está parado/).first()).toBeVisible();
  await sinRomperse(page, "/c/demo/junta/plan");
  await expect(page.getByText(/Lo del plan está parado desde/)).toBeVisible();
  for (const [ruta, que] of [
    ["/c/demo/cuotas", "Crear cuotas"],
    ["/c/demo/encuestas", "Crear encuestas"],
    ["/c/demo/documentos", "Subir documentos"],
    ["/c/demo/comercios", "Añadir descuentos"],
  ] as const) {
    await sinRomperse(page, ruta);
    await expect(page.getByText(`${que} va con el plan de Jauría.`)).toBeVisible();
  }
  await sinRomperse(page, "/c/demo/resumen");
  await expect(page.getByRole("link", { name: "Ver el plan y pagar" })).toBeVisible();
});

test("lo gratis sigue igual para un socio de un club sin pagar", async ({ page }) => {
  test.setTimeout(240_000); // muchas pantallas: en local, la primera vez se construye cada una
  await entrar(page, "socio@demo.test");
  for (const ruta of ["/c/demo/inicio", "/c/demo/salidas", "/c/demo/chat", "/c/demo/ranking", "/c/demo/taller", "/c/demo/perfil", "/c/demo/socios"]) {
    await sinRomperse(page, ruta);
  }
  await sinRomperse(page, "/c/demo/salidas/30000000-0000-4000-8000-000000000001");
  await sinRomperse(page, "/c/demo/carne");
  await expect(page.getByText(/El carné va con el plan de Jauría/)).toBeVisible();
});

test("en un club al día, todo como siempre", async ({ page }) => {
  await entrar(page, "presidente@norte.test", "ejemplo-norte");
  await sinRomperse(page, "/c/ejemplo-norte/cuotas");
  await expect(page.getByText(/va con el plan de Jauría/)).toHaveCount(0);
  await sinRomperse(page, "/c/ejemplo-norte/junta/plan");
  await expect(page.getByText(/Pagado hasta el/)).toBeVisible();
});
