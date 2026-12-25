import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Quien va a la salida de otro club se entera también en la campana de su club si cambia o se cancela (migración 180).

const sin = { auth: { persistSession: false, autoRefreshToken: false } };
const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, sin);
const sesionDe = async (email: string) => {
  const s = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, sin);
  expect((await s.auth.signInWithPassword({ email, password: "Jauria-local-2026" })).error).toBeNull();
  return s;
};

test("a quien va de visita le sale en su campana si la salida cambia o se cancela, y se va al verla", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("jauria:sin-tutorial", "1");
    } catch {}
  });
  const titulo = `Visita ${Date.now()}`;
  const { data: salida, error } = await servicio.from("salidas").insert({
    club_id: "c0000000-0000-4000-8000-000000000001", titulo, fecha: new Date(Date.now() + 5 * 86_400_000).toISOString(), punto_encuentro: "Venta de la prueba",
    creado_por: "10000000-0000-4000-8000-000000000004", oficial: true, abierta: true,
  }).select("id").single();
  expect(error, error?.message).toBeNull();
  try {
    const { data: norte } = await servicio.from("clubes").select("id").eq("slug", "ejemplo-norte").single();
    const suya = await sesionDe("socio@norte.test");
    // La cambia quien la organiza: si lo hace el sistema, no se avisa.
    const organiza = await sesionDe("presidente@demo.test");
    const va = await suya.rpc("ir_de_visita", { p_club: norte!.id, p_salida: salida!.id, p_voy: true });
    expect(va.error, va.error?.message).toBeNull();

    await page.goto("/entrar?club=ejemplo-norte");
    await page.getByLabel("Email").fill("socio@norte.test");
    await page.getByLabel("Contraseña", { exact: true }).fill("Jauria-local-2026");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio/);

    const aviso = page.getByRole("main").getByRole("link", { name: new RegExp(titulo) });
    const cambia = async (cambio: object) => expect((await organiza.from("salidas").update(cambio).eq("id", salida!.id)).error).toBeNull();
    await page.goto("/c/ejemplo-norte/avisos");
    await expect(aviso).toHaveCount(0);

    await cambia({ punto_encuentro: "Otra venta" });
    await page.reload();
    await expect(aviso).toContainText("Salida de otro club: ha cambiado");
    // Lo que enseña el móvil con la app cerrada.
    const movil = await page.request.get("/c/ejemplo-norte/avisos/lista?para=movil");
    expect(movil.ok()).toBe(true);
    await aviso.click();
    const suSalida = page.locator(`#s-${salida!.id}`);
    await expect(suSalida).toBeInViewport();
    await expect(suSalida).toContainText("Otra venta");
    await page.goto("/c/ejemplo-norte/avisos");
    await expect(aviso).toHaveCount(0);

    await cambia({ estado: "cancelada" });
    await page.reload();
    await expect(aviso).toContainText("se ha cancelado");
    await aviso.click();
    await expect(suSalida).toContainText("Cancelada: no se hace.");
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
  }
});
