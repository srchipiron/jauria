import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Usuarios y datos de supabase/seed.sql. `socio4` (Toni Ensayo) no está apuntado a nada en los datos de ejemplo.
const CONTRASENA = "Jauria-local-2026";
const SALIDA = "Ruta de los pueblos blancos";
const TITULO_DE_PRUEBA = "Prueba de recorrido";

// Las noticias que escribe la prueba se retiran al acabar (como junta, con sus permisos de siempre),
// para que los datos de ejemplo sigan limpios para enseñar.
const NOMBRE_INVITADO = "Invitado de Recorrido";
const DOMINIO_INVITADO = "@recorrido.test";

test.afterAll(async () => {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  await supabase.auth.signInWithPassword({ email: "junta@demo.test", password: CONTRASENA });
  await supabase.from("noticias").delete().like("titulo", `${TITULO_DE_PRUEBA} %`);
  await supabase.auth.signOut();

  // La cuenta y la invitación que crea la prueba del alta: solo se pueden retirar con la clave de servicio local.
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await servicio.auth.admin.listUsers({ perPage: 200 });
  for (const usuario of data?.users ?? []) {
    if (usuario.email?.endsWith(DOMINIO_INVITADO)) await servicio.auth.admin.deleteUser(usuario.id);
  }
  await servicio.from("invitaciones").delete().eq("nombre", NOMBRE_INVITADO);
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

test("la junta invita y la persona invitada se crea la cuenta y entra en el club", async ({ page }) => {
  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: "Junta", exact: true }).click();
  await page.getByLabel("Nombre de la persona").fill(NOMBRE_INVITADO);
  await page.getByRole("button", { name: "Crear invitación" }).click();

  // La pantalla de la invitación: enlace para pasarlo y código para enseñarlo.
  await expect(page.getByRole("heading", { level: 1, name: `Invitación para ${NOMBRE_INVITADO}` })).toBeVisible();
  await expect(page.getByRole("img", { name: "Código QR de la invitación" })).toBeVisible();
  const enlace = (await page.getByTestId("enlace-invitacion").innerText()).trim();
  expect(enlace).toContain("/c/demo/unirse/");
  const ruta = new URL(enlace).pathname;

  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/$/);

  // La persona invitada abre el enlace, sin cuenta.
  await page.goto(ruta);
  await expect(page.getByRole("heading", { level: 1, name: "Motoclub Demo" })).toBeVisible();
  await expect(page.getByLabel("Nombre y apellidos")).toHaveValue(NOMBRE_INVITADO);
  await page.getByLabel("Email").fill(`invitado-${Date.now()}${DOMINIO_INVITADO}`);
  await page.getByLabel("Contraseña").fill("Clave-de-recorrido-2026");
  await page.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();

  // Entra directamente en el club y ve lo de los socios.
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  await expect(page.getByRole("heading", { name: "Hola, Invitado" })).toBeVisible();
  await expect(page.getByText("Cuota de 2027")).toBeVisible();
  await expect(page.getByRole("link", { name: "Junta", exact: true })).toHaveCount(0);

  // El enlace era para una sola persona: ya no sirve.
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto(ruta);
  await expect(page.getByText("Esta invitación ya no sirve")).toBeVisible();
});

test("un socio rellena su perfil y cada cual ve en su ficha lo que le toca", async ({ page }) => {
  await entrar(page, "socio3@demo.test");
  await page.getByRole("link", { name: "Perfil", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mi perfil" })).toBeVisible();
  await page.getByLabel("Tu teléfono", { exact: true }).fill("600 000 008");
  await page.getByLabel("Que lo vean también los demás socios").uncheck();
  await page.getByLabel("Persona de contacto").fill("Contacto de Nuria");
  await page.getByLabel("Su teléfono", { exact: true }).fill("600 000 018");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("Perfil guardado.")).toBeVisible();
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/$/);

  // Un compañero ve la ficha, pero no el teléfono (no lo enseña) ni el contacto de emergencia.
  await entrar(page, "socio@demo.test");
  await page.getByRole("link", { name: "Socios", exact: true }).click();
  await page.getByRole("link", { name: /Nuria Simulada/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nuria Simulada" })).toBeVisible();
  await expect(page.getByText("Scrambler 800")).toBeVisible();
  await expect(page.getByText("600 000 008")).toHaveCount(0);
  await expect(page.getByText("Contacto de Nuria")).toHaveCount(0);
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/$/);

  // El jefe de ruta sí ve las dos cosas: las necesita si pasa algo en una salida.
  await entrar(page, "ruta@demo.test");
  await page.getByRole("link", { name: "Socios", exact: true }).click();
  await page.getByRole("link", { name: /Nuria Simulada/ }).click();
  await expect(page.getByText("600 000 008")).toBeVisible();
  await expect(page.getByText("Contacto de Nuria")).toBeVisible();
});

test("el jefe de ruta edita una salida, la cancela y la vuelve a poner en pie", async ({ page }) => {
  const SALIDA_EDITADA = "Vuelta al cabo con paella";
  const PUNTO_ORIGINAL = "Aparcamiento del polideportivo de Villaejemplo";
  const PUNTO_NUEVO = "Puerta principal del polideportivo";
  const irAEditar = () => page.getByRole("link", { name: "Editar o cancelar la salida" }).click();

  await entrar(page, "ruta@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await page.getByRole("link", { name: new RegExp(SALIDA_EDITADA) }).click();
  await expect(page.getByRole("heading", { level: 1, name: SALIDA_EDITADA })).toBeVisible();

  await irAEditar();
  await expect(page.getByLabel("Nombre de la salida")).toHaveValue(SALIDA_EDITADA);
  await expect(page.getByLabel("Día y hora")).toHaveValue(/T08:30$/); // la hora se enseña tal como se puso
  await page.getByLabel("Punto de encuentro", { exact: true }).fill(PUNTO_NUEVO);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText(PUNTO_NUEVO)).toBeVisible();
  await expect(page.getByText("A las 08:30 h")).toBeVisible();

  await irAEditar();
  await page.getByRole("button", { name: "Cancelar la salida" }).click();
  await expect(page.getByText("La salida está cancelada.")).toBeVisible();

  // Se deja como estaba, para poder repetir la prueba.
  await irAEditar();
  await page.getByRole("button", { name: "Volver a ponerla en pie" }).click();
  await expect(page.getByText("La salida está cancelada.")).toHaveCount(0);
  await irAEditar();
  await page.getByLabel("Punto de encuentro", { exact: true }).fill(PUNTO_ORIGINAL);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText(PUNTO_ORIGINAL)).toBeVisible();
});

test("el jefe de ruta sube la ruta en GPX y se ve en el mapa con sus enlaces", async ({ page }) => {
  const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Prueba</name><trkseg>
    <trkpt lat="36.7" lon="-2.1"><ele>10</ele></trkpt>
    <trkpt lat="36.75" lon="-2.05"></trkpt>
    <trkpt lat="36.8" lon="-2.0"></trkpt>
  </trkseg></trk></gpx>`;
  const irAEditar = () => page.getByRole("link", { name: "Editar o cancelar la salida" }).click();

  await entrar(page, "ruta@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await page.getByRole("link", { name: /Vuelta al cabo con paella/ }).click();
  await expect(page.getByRole("heading", { name: "Punto de encuentro y ruta" })).toHaveCount(0);

  // Importa el GPX: se lee en el propio móvil y propone quedar donde empieza la ruta.
  await irAEditar();
  await page.getByLabel("Fichero GPX de la ruta").setInputFiles({ name: "ruta-de-prueba.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) });
  await expect(page.getByTestId("estado-ruta")).toContainText("ruta-de-prueba.gpx");
  await expect(page.getByTestId("estado-ruta")).toContainText("km");
  await expect(page.getByTestId("estado-punto")).toContainText("Marcado en 36.7, -2.1");
  await page.getByLabel("Enlace a la ruta en otra app (opcional)").fill("https://rutas.test/vuelta-al-cabo");
  await page.getByRole("button", { name: "Guardar cambios" }).click();

  // En la salida: mapa, enlaces para llegar, descarga del GPX y enlace a la otra app.
  await expect(page.getByRole("heading", { name: "Punto de encuentro y ruta" })).toBeVisible();
  await expect(page.getByRole("application", { name: "Mapa de la salida" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Google Maps" })).toHaveAttribute("href", /destination=36\.7,-2\.1$/);
  await expect(page.getByRole("link", { name: "Waze" })).toHaveAttribute("href", /ll=36\.7,-2\.1/);
  await expect(page.getByText(/Ruta de \d+([.,]\d)? km/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir la ruta en rutas.test" })).toBeVisible();
  const descarga = await page.request.get(`${new URL(page.url()).pathname}/ruta.gpx`);
  expect(descarga.status()).toBe(200);
  expect(await descarga.text()).toContain('<trkpt lat="36.8" lon="-2"');

  // Se deja como estaba, para poder repetir la prueba.
  await irAEditar();
  await page.getByRole("button", { name: "Quitar", exact: true }).click();
  await page.getByRole("button", { name: "Quitar punto" }).click();
  await page.getByLabel("Enlace a la ruta en otra app (opcional)").fill("");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Vuelta al cabo con paella" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Punto de encuentro y ruta" })).toHaveCount(0);
});
