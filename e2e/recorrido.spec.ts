import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Usuarios y datos de supabase/seed.sql. `socio4` (Toni Ensayo) no está apuntado a nada en los datos de ejemplo.
const CONTRASENA = "Jauria-local-2026";
const SALIDA = "Ruta de los pueblos blancos";
const TITULO_DE_PRUEBA = "Prueba de recorrido";

// Las noticias que escribe la prueba se retiran al acabar (como junta, con sus permisos de siempre),
// para que los datos de ejemplo sigan limpios para enseñar.
test.afterAll(async () => {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  await supabase.auth.signInWithPassword({ email: "junta@demo.test", password: CONTRASENA });
  await supabase.from("noticias").delete().like("titulo", `${TITULO_DE_PRUEBA} %`);
  await supabase.auth.signOut();
});

async function entrar(pagina: Page, email: string) {
  await pagina.goto("/entrar?club=demo");
  await pagina.getByLabel("Email").fill(email);
  await pagina.getByLabel("Contraseña").fill(CONTRASENA);
  await pagina.getByRole("button", { name: "Entrar" }).click();
  await expect(pagina).toHaveURL(/\/c\/demo\/inicio$/);
}

test("la web pública del club se ve sin entrar y no enseña lo de los socios", async ({ page }) => {
  await page.goto("/c/demo");
  await expect(page.getByRole("heading", { level: 1, name: "Motoclub Demo" })).toBeVisible();
  await expect(page.getByText("Ya hay fecha para la concentración de primavera")).toBeVisible();
  await expect(page.getByText(SALIDA)).toBeVisible();
  // Solo para socios: ni la noticia de la cuota ni la cena del local.
  await expect(page.getByText("Cuota de 2027")).toHaveCount(0);
  await expect(page.getByText("Cena de socios en el local")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Quiero unirme" })).toBeVisible();
});

test("sin sesión, las pantallas del socio mandan a entrar", async ({ page }) => {
  await page.goto("/c/demo/inicio");
  await expect(page).toHaveURL(/\/entrar\?club=demo$/);
});

test("entrar → ver salida → apuntarse", async ({ page }) => {
  await entrar(page, "socio4@demo.test");
  await expect(page.getByRole("heading", { name: "Hola, Toni" })).toBeVisible();
  // El socio sí ve las noticias internas.
  await expect(page.getByText("Cuota de 2027")).toBeVisible();

  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Salidas" })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(SALIDA) }).click();
  await expect(page.getByRole("heading", { level: 1, name: SALIDA })).toBeVisible();

  // Si una pasada anterior se quedó a medias, se deja como al principio.
  const yaNoVoy = page.getByRole("button", { name: "Ya no voy" });
  const meApunto = page.getByRole("button", { name: "Me apunto" });
  await expect(yaNoVoy.or(meApunto)).toBeVisible();
  if (await yaNoVoy.isVisible()) {
    await yaNoVoy.click();
    await expect(meApunto).toBeVisible();
  }
  const quienVa = page.getByRole("list").filter({ hasText: "Marta Inventada" });
  await expect(quienVa.getByText("Toni Ensayo")).toHaveCount(0);

  await meApunto.click();
  await expect(page.getByText("Vas a esta salida")).toBeVisible();
  await expect(quienVa.getByText("Toni Ensayo")).toBeVisible();

  // Y se deja como estaba, para poder repetir la prueba.
  await yaNoVoy.click();
  await expect(meApunto).toBeVisible();
  await expect(quienVa.getByText("Toni Ensayo")).toHaveCount(0);
});

test("la junta publica una noticia y el socio raso no tiene panel", async ({ page }) => {
  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: "Junta", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Panel de la junta" })).toBeVisible();

  const titulo = `${TITULO_DE_PRUEBA} ${Date.now()}`;
  await page.getByLabel("Título").fill(titulo);
  await page.getByLabel("Texto").fill("Noticia escrita por la prueba automática.");
  await page.getByRole("button", { name: "Publicar noticia" }).click();
  await expect(page.getByText("Noticia publicada para los socios.")).toBeVisible();

  await page.getByRole("link", { name: "Inicio", exact: true }).click();
  await expect(page.getByText(titulo)).toBeVisible();

  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/$/);

  await entrar(page, "socio@demo.test");
  await expect(page.getByRole("link", { name: "Junta", exact: true })).toHaveCount(0);
  await page.goto("/c/demo/junta");
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
});
